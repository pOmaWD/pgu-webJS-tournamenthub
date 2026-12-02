import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { ClientSession, Connection, Model } from 'mongoose';
import { AuthUser } from '../auth/auth-user';
import { CacheService } from '../common/cache.service';
import { EventsService } from '../events/events.service';
import { CorrectResultDto } from './dto/correct-result.dto';
import { EnterResultDto } from './dto/enter-result.dto';
import { Match, MatchDocument, MatchStatus } from './schemas/match.schema';
import {
  HistoryType,
  MatchHistory,
  MatchHistoryDocument,
} from './schemas/match-history.schema';
import { Team, TeamDocument } from './schemas/team.schema';
import {
  Tournament,
  TournamentDocument,
  TournamentStatus,
} from './schemas/tournament.schema';
import { standingsKey, TournamentsService } from './tournaments.service';

@Injectable()
export class MatchesService {
  private readonly logger = new Logger(MatchesService.name);

  constructor(
    @InjectModel(Match.name) private matchModel: Model<MatchDocument>,
    @InjectModel(MatchHistory.name) private historyModel: Model<MatchHistoryDocument>,
    @InjectModel(Tournament.name) private tournamentModel: Model<TournamentDocument>,
    @InjectModel(Team.name) private teamModel: Model<TeamDocument>,
    @InjectConnection() private connection: Connection,
    private tournaments: TournamentsService,
    private cache: CacheService,
    private events: EventsService,
  ) {}

  listMine(refereeId: string) {
    return this.matchModel
      .find({ refereeId })
      .sort({ tournamentId: 1, round: 1, _id: 1 })
      .populate('homeTeamId', 'name')
      .populate('awayTeamId', 'name')
      .populate('tournamentId', 'name status')
      .lean();
  }

  async history(matchId: string, user: AuthUser) {
    const match = await this.matchModel.findById(matchId).lean();
    if (!match) throw new NotFoundException('Матч не найден');
    await this.tournaments.getReadable(match.tournamentId.toString(), user);
    return this.historyModel
      .find({ matchId })
      .sort({ createdAt: 1, _id: 1 })
      .populate('changedBy', 'displayName')
      .lean();
  }

  private async getAssignedMatch(matchId: string, refereeId: string) {
    const match = await this.matchModel.findById(matchId);
    if (!match || match.refereeId?.toString() !== refereeId) {
      throw new NotFoundException('Матч не найден');
    }
    return match;
  }

  private async guardTournament(match: MatchDocument, session: ClientSession) {
    const guarded = await this.tournamentModel.updateOne(
      { _id: match.tournamentId, status: TournamentStatus.SCHEDULED },
      { $inc: { guardVersion: 1 } },
      { session },
    );
    if (guarded.matchedCount === 0) {
      throw new ConflictException('Турнир не принимает изменения результатов');
    }
    const members = await this.teamModel
      .countDocuments({
        _id: { $in: [match.homeTeamId, match.awayTeamId] },
        tournamentId: match.tournamentId,
      })
      .session(session);
    if (members !== 2) {
      throw new ConflictException('Команды матча не входят в состав турнира');
    }
  }

  async enterResult(matchId: string, refereeId: string, dto: EnterResultDto) {
    const match = await this.getAssignedMatch(matchId, refereeId);
    if (match.status !== MatchStatus.SCHEDULED) {
      throw new ConflictException('Результат уже внесён');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.guardTournament(match, session);
        const updated = await this.matchModel.findOneAndUpdate(
          { _id: match._id, status: MatchStatus.SCHEDULED },
          {
            $set: {
              homeScore: dto.homeScore,
              awayScore: dto.awayScore,
              status: MatchStatus.FINISHED,
            },
            $inc: { version: 1 },
          },
          { session },
        );
        if (!updated) throw new ConflictException('Результат уже внесён');
        await this.historyModel.create(
          [
            {
              matchId: match._id,
              tournamentId: match.tournamentId,
              type: HistoryType.ENTERED,
              newHomeScore: dto.homeScore,
              newAwayScore: dto.awayScore,
              changedBy: refereeId,
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return this.afterChange(match, 'entered');
  }

  async correctResult(matchId: string, refereeId: string, dto: CorrectResultDto) {
    const match = await this.getAssignedMatch(matchId, refereeId);
    if (match.status !== MatchStatus.FINISHED) {
      throw new ConflictException('Результат ещё не внесён');
    }

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        await this.guardTournament(match, session);
        const previous = await this.matchModel.findOneAndUpdate(
          { _id: match._id, status: MatchStatus.FINISHED, version: dto.version },
          {
            $set: { homeScore: dto.homeScore, awayScore: dto.awayScore },
            $inc: { version: 1 },
          },
          { session },
        );
        if (!previous) {
          throw new ConflictException('Данные устарели, обновите страницу');
        }
        await this.historyModel.create(
          [
            {
              matchId: match._id,
              tournamentId: match.tournamentId,
              type: HistoryType.CORRECTED,
              oldHomeScore: previous.homeScore,
              oldAwayScore: previous.awayScore,
              newHomeScore: dto.homeScore,
              newAwayScore: dto.awayScore,
              reason: dto.reason,
              changedBy: refereeId,
            },
          ],
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return this.afterChange(match, 'corrected');
  }

  private async afterChange(match: MatchDocument, type: 'entered' | 'corrected') {
    const tournamentId = match.tournamentId.toString();
    this.cache.invalidate(standingsKey(tournamentId));
    const fresh = await this.matchModel.findById(match._id).lean();
    if (fresh) {
      this.events.matchResultChanged({
        tournamentId,
        matchId: match._id.toString(),
        type,
        homeScore: fresh.homeScore as number,
        awayScore: fresh.awayScore as number,
        version: fresh.version,
      });
      try {
        const standings = await this.tournaments.computeStandings(tournamentId);
        this.events.standingsChanged(tournamentId, standings);
      } catch (e) {
        this.logger.warn(`Таблица не отправлена: ${String(e)}`);
      }
    }
    return fresh;
  }
}
