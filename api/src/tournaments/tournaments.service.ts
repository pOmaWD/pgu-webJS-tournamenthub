import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { AuthUser } from '../auth/auth-user';
import { CacheService } from '../common/cache.service';
import { Role } from '../users/user.schema';
import { UsersService } from '../users/users.service';
import { Sport, SportDocument } from '../sports/sport.schema';
import { AddTeamDto } from './dto/add-team.dto';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { ListTournamentsQueryDto } from './dto/list-tournaments-query.dto';
import { ScheduleDto } from './dto/schedule.dto';
import { UpdateTournamentDto } from './dto/update-tournament.dto';
import { calculateRoundReport } from './report';
import {
  Fact,
  MAX_FACTS,
  ReportClient,
  ReportUnavailableError,
} from './report-client';
import { buildRoundRobin } from './round-robin';
import { Match, MatchDocument, MatchStatus } from './schemas/match.schema';
import { Player, PlayerDocument } from './schemas/player.schema';
import { Team, TeamDocument } from './schemas/team.schema';
import {
  Tournament,
  TournamentDocument,
  TournamentStatus,
} from './schemas/tournament.schema';
import { calculateStandings, StandingRow } from './standings';

export const REPORT_CLIENT = 'REPORT_CLIENT';
const DAY_MS = 24 * 60 * 60 * 1000;

export const standingsKey = (tournamentId: string) => `standings:${tournamentId}`;

@Injectable()
export class TournamentsService {
  constructor(
    @InjectModel(Tournament.name) private tournamentModel: Model<TournamentDocument>,
    @InjectModel(Team.name) private teamModel: Model<TeamDocument>,
    @InjectModel(Match.name) private matchModel: Model<MatchDocument>,
    @InjectModel(Player.name) private playerModel: Model<PlayerDocument>,
    @InjectModel(Sport.name) private sportModel: Model<SportDocument>,
    @InjectConnection() private connection: Connection,
    private users: UsersService,
    private cache: CacheService,
    @Inject(REPORT_CLIENT) private reportClient: ReportClient,
  ) {}

  async create(organizerId: string, dto: CreateTournamentDto) {
    if (dto.sportId && !(await this.sportModel.exists({ _id: dto.sportId }))) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Проверьте поля формы',
        fields: { sportId: 'Вид спорта не найден' },
      });
    }
    return this.tournamentModel.create({
      name: dto.name,
      description: dto.description ?? '',
      settings: { maxTeams: dto.maxTeams, location: dto.location ?? '' },
      sportId: dto.sportId ?? null,
      organizerId,
    });
  }

  async update(id: string, organizerId: string, dto: UpdateTournamentDto) {
    await this.getOwned(id, organizerId);
    const set: Record<string, unknown> = {};
    if (dto.name !== undefined) set.name = dto.name;
    if (dto.description !== undefined) set.description = dto.description;
    if (dto.location !== undefined) set['settings.location'] = dto.location;
    const updated = await this.tournamentModel
      .findOneAndUpdate(
        { _id: id, version: dto.version },
        { $set: set, $inc: { version: 1 } },
        { returnDocument: 'after' },
      )
      .lean();
    if (!updated) throw new ConflictException('Данные устарели, обновите страницу');
    return updated;
  }

  async list(user: AuthUser, query: ListTournamentsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const visible: Record<string, unknown>[] = [
      { status: { $ne: TournamentStatus.DRAFT } },
    ];
    if (user.role === Role.ORGANIZER) visible.push({ organizerId: user.id });
    if (user.role === Role.CAPTAIN) {
      const ids = await this.teamModel.distinct('tournamentId', { captainId: user.id });
      if (ids.length > 0) visible.push({ _id: { $in: ids } });
    }
    const conditions: Record<string, unknown>[] = [{ $or: visible }];
    if (query.status) conditions.push({ status: query.status });
    if (query.sportId) conditions.push({ sportId: query.sportId });
    if (query.q) {
      const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      conditions.push({ name: { $regex: escaped, $options: 'i' } });
    }
    const filter = { $and: conditions };
    const [items, total] = await Promise.all([
      this.tournamentModel
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('sportId', 'name')
        .lean(),
      this.tournamentModel.countDocuments(filter),
    ]);
    return { items, page, limit, total };
  }

  async getReadable(id: string, user: AuthUser) {
    const tournament = await this.tournamentModel.findById(id);
    if (!tournament) throw new NotFoundException('Турнир не найден');
    if (tournament.status === TournamentStatus.DRAFT) {
      const isOwner = tournament.organizerId.toString() === user.id;
      const isCaptain =
        user.role === Role.CAPTAIN &&
        (await this.teamModel.exists({ tournamentId: tournament._id, captainId: user.id }));
      if (!isOwner && !isCaptain) throw new NotFoundException('Турнир не найден');
    }
    return tournament;
  }

  async getOne(id: string, user: AuthUser) {
    const tournament = await this.getReadable(id, user);
    return this.tournamentModel
      .findById(tournament._id)
      .populate('sportId', 'name')
      .lean();
  }

  async getOwned(id: string, organizerId: string) {
    const tournament = await this.tournamentModel.findById(id);
    if (!tournament || tournament.organizerId.toString() !== organizerId) {
      throw new NotFoundException('Турнир не найден');
    }
    return tournament;
  }

  async addTeam(id: string, organizerId: string, dto: AddTeamDto) {
    const tournament = await this.getOwned(id, organizerId);
    if (tournament.status !== TournamentStatus.DRAFT) {
      throw new ConflictException('Состав турнира уже закрыт');
    }
    const captain = await this.users.findByEmail(dto.captainEmail);
    if (!captain || !captain.active || captain.role !== Role.CAPTAIN) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Проверьте поля формы',
        fields: { captainEmail: 'Капитан с таким email не найден' },
      });
    }
    const session = await this.connection.startSession();
    try {
      let team: TeamDocument | undefined;
      await session.withTransaction(async () => {
        const guarded = await this.tournamentModel.updateOne(
          { _id: tournament._id, status: TournamentStatus.DRAFT },
          { $inc: { guardVersion: 1 } },
          { session },
        );
        if (guarded.matchedCount === 0) {
          throw new ConflictException('Состав турнира уже закрыт');
        }
        const count = await this.teamModel
          .countDocuments({ tournamentId: tournament._id })
          .session(session);
        if (count >= tournament.settings.maxTeams) {
          throw new ConflictException('Достигнут лимит команд турнира');
        }
        const [created] = await this.teamModel.create(
          [{ tournamentId: tournament._id, name: dto.name, captainId: captain._id }],
          { session },
        );
        team = created;
      });
      return team;
    } catch (e: any) {
      if (e?.code === 11000) {
        throw new ConflictException('Команда с таким названием уже есть в турнире');
      }
      throw e;
    } finally {
      await session.endSession();
    }
  }

  async removeTeam(id: string, teamId: string, organizerId: string) {
    const tournament = await this.getOwned(id, organizerId);
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const guarded = await this.tournamentModel.updateOne(
          { _id: tournament._id, status: TournamentStatus.DRAFT },
          { $inc: { guardVersion: 1 } },
          { session },
        );
        if (guarded.matchedCount === 0) {
          throw new ConflictException('Состав турнира уже закрыт');
        }
        const deleted = await this.teamModel.deleteOne(
          { _id: teamId, tournamentId: tournament._id },
          { session },
        );
        if (deleted.deletedCount === 0) throw new NotFoundException('Команда не найдена');
        await this.playerModel.deleteMany({ teamId }, { session });
      });
    } finally {
      await session.endSession();
    }
  }

  async schedule(id: string, organizerId: string, dto: ScheduleDto, now = new Date()) {
    const tournament = await this.getOwned(id, organizerId);
    if (tournament.status !== TournamentStatus.DRAFT) {
      throw new ConflictException('Расписание уже создано');
    }
    const uniqueRefereeIds = [...new Set(dto.refereeIds)];
    const referees = await this.users.findActiveByIdsAndRole(
      uniqueRefereeIds,
      Role.REFEREE,
    );
    if (referees.length !== uniqueRefereeIds.length) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Проверьте поля формы',
        fields: { refereeIds: 'Некоторые судьи не найдены' },
      });
    }
    const start = dto.startDate
      ? new Date(dto.startDate)
      : new Date(now.getTime() + DAY_MS);

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const guarded = await this.tournamentModel.findOneAndUpdate(
          { _id: tournament._id, status: TournamentStatus.DRAFT },
          {
            $set: { status: TournamentStatus.SCHEDULED },
            $inc: { version: 1, guardVersion: 1 },
          },
          { session },
        );
        if (!guarded) throw new ConflictException('Расписание уже создано');
        const teams = await this.teamModel
          .find({ tournamentId: tournament._id })
          .sort({ _id: 1 })
          .session(session);
        if (teams.length < 4) {
          throw new ConflictException('Для расписания нужно минимум 4 команды');
        }
        const pairs = buildRoundRobin(teams.map((t) => t._id));
        const matches = pairs.map((p, index) => ({
          tournamentId: tournament._id,
          round: p.round,
          homeTeamId: p.home,
          awayTeamId: p.away,
          pairKey: [p.home.toString(), p.away.toString()].sort().join('-'),
          refereeId: referees[index % referees.length]._id,
          scheduledAt: new Date(start.getTime() + (p.round - 1) * DAY_MS),
        }));
        await this.matchModel.insertMany(matches, { session });
      });
    } finally {
      await session.endSession();
    }
    this.cache.invalidate(standingsKey(id));
    return this.matchesOf(tournament._id);
  }

  async finish(id: string, organizerId: string) {
    const tournament = await this.getOwned(id, organizerId);
    if (tournament.status !== TournamentStatus.SCHEDULED) {
      throw new ConflictException('Завершить можно только турнир с расписанием');
    }
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const guarded = await this.tournamentModel.findOneAndUpdate(
          { _id: tournament._id, status: TournamentStatus.SCHEDULED },
          {
            $set: { status: TournamentStatus.FINISHED },
            $inc: { version: 1, guardVersion: 1 },
          },
          { session },
        );
        if (!guarded) throw new ConflictException('Турнир уже завершён');
        const pending = await this.matchModel
          .countDocuments({
            tournamentId: tournament._id,
            status: MatchStatus.SCHEDULED,
          })
          .session(session);
        if (pending > 0) throw new ConflictException('Сыграны не все матчи');
      });
    } finally {
      await session.endSession();
    }
    return this.tournamentModel.findById(tournament._id).lean();
  }

  async getMatches(id: string, user: AuthUser) {
    const tournament = await this.getReadable(id, user);
    return this.matchesOf(tournament._id);
  }

  private matchesOf(tournamentId: Types.ObjectId) {
    return this.matchModel
      .find({ tournamentId })
      .sort({ round: 1, _id: 1 })
      .populate('homeTeamId', 'name')
      .populate('awayTeamId', 'name')
      .populate('refereeId', 'displayName')
      .lean();
  }

  async getStandings(id: string, user: AuthUser) {
    const tournament = await this.getReadable(id, user);
    return this.computeStandings(tournament._id.toString());
  }

  async computeStandings(id: string): Promise<StandingRow[]> {
    const key = standingsKey(id);
    const cached = this.cache.get<StandingRow[]>(key);
    if (cached) return cached;
    const epoch = this.cache.epoch(key);
    const [teams, matches] = await Promise.all([
      this.teamModel.find({ tournamentId: id }).lean(),
      this.matchModel.find({ tournamentId: id, status: MatchStatus.FINISHED }).lean(),
    ]);
    const rows = calculateStandings(
      teams.map((t) => ({ id: t._id.toString(), name: t.name })),
      matches.map((m) => ({
        homeTeamId: m.homeTeamId.toString(),
        awayTeamId: m.awayTeamId.toString(),
        homeScore: m.homeScore as number,
        awayScore: m.awayScore as number,
      })),
    );
    this.cache.setIfEpoch(key, rows, epoch);
    return rows;
  }

  async getTeams(id: string, user: AuthUser) {
    const tournament = await this.getReadable(id, user);
    return this.teamModel
      .find({ tournamentId: tournament._id })
      .sort({ name: 1 })
      .populate('captainId', 'displayName')
      .lean();
  }

  async getReport(id: string, user: AuthUser) {
    const tournament = await this.getReadable(id, user);
    const matches = await this.matchModel
      .find({ tournamentId: tournament._id, status: MatchStatus.FINISHED })
      .lean();
    return calculateRoundReport(
      matches.map((m) => ({
        round: m.round,
        homeScore: m.homeScore as number,
        awayScore: m.awayScore as number,
      })),
    );
  }

  async getReportSummary(id: string, user: AuthUser) {
    const tournament = await this.getReadable(id, user);
    const matches = await this.matchModel
      .find({ tournamentId: tournament._id, status: MatchStatus.FINISHED })
      .sort({ round: 1, _id: 1 })
      .limit(MAX_FACTS)
      .lean();
    const facts: Fact[] = matches.map((m) => ({
      group: `Тур ${m.round}`,
      value: (m.homeScore as number) + (m.awayScore as number),
    }));
    try {
      return { items: await this.reportClient.summarize(facts) };
    } catch (e) {
      if (e instanceof ReportUnavailableError) {
        throw new ServiceUnavailableException({
          code: 'REPORT_SERVICE_UNAVAILABLE',
          message: e.message,
        });
      }
      throw e;
    }
  }
}
