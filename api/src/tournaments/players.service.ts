import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { AuthUser } from '../auth/auth-user';
import { AddPlayerDto } from './dto/add-player.dto';
import { Player, PlayerDocument } from './schemas/player.schema';
import { Team, TeamDocument } from './schemas/team.schema';
import {
  Tournament,
  TournamentDocument,
  TournamentStatus,
} from './schemas/tournament.schema';
import { TournamentsService } from './tournaments.service';

export const MAX_ROSTER = 30;

@Injectable()
export class PlayersService {
  constructor(
    @InjectModel(Player.name) private playerModel: Model<PlayerDocument>,
    @InjectModel(Team.name) private teamModel: Model<TeamDocument>,
    @InjectModel(Tournament.name) private tournamentModel: Model<TournamentDocument>,
    @InjectConnection() private connection: Connection,
    private tournaments: TournamentsService,
  ) {}

  listMine(captainId: string) {
    return this.teamModel
      .find({ captainId })
      .sort({ name: 1, _id: 1 })
      .populate('tournamentId', 'name status')
      .lean();
  }

  async getTeam(teamId: string, user: AuthUser) {
    const team = await this.teamModel
      .findById(teamId)
      .populate('captainId', 'displayName')
      .lean();
    if (!team) throw new NotFoundException('Команда не найдена');
    const tournament = await this.tournaments.getReadable(
      team.tournamentId.toString(),
      user,
    );
    return {
      ...team,
      tournament: {
        _id: tournament._id,
        name: tournament.name,
        status: tournament.status,
      },
    };
  }

  async listPlayers(teamId: string, user: AuthUser) {
    const team = await this.teamModel.findById(teamId).lean();
    if (!team) throw new NotFoundException('Команда не найдена');
    await this.tournaments.getReadable(team.tournamentId.toString(), user);
    return this.playerModel.find({ teamId }).sort({ number: 1 }).lean();
  }

  private async getOwnTeam(teamId: string, captainId: string) {
    const team = await this.teamModel.findById(teamId);
    if (!team || team.captainId.toString() !== captainId) {
      throw new NotFoundException('Команда не найдена');
    }
    return team;
  }

  async addPlayer(teamId: string, captainId: string, dto: AddPlayerDto) {
    const team = await this.getOwnTeam(teamId, captainId);
    const session = await this.connection.startSession();
    try {
      let player: PlayerDocument | undefined;
      await session.withTransaction(async () => {
        const open = await this.tournamentModel.exists({
          _id: team.tournamentId,
          status: { $ne: TournamentStatus.FINISHED },
        });
        if (!open) throw new ConflictException('Турнир завершён, состав закрыт');
        const guarded = await this.teamModel.updateOne(
          { _id: team._id },
          { $inc: { version: 1 } },
          { session },
        );
        if (guarded.matchedCount === 0) throw new NotFoundException('Команда не найдена');
        const count = await this.playerModel
          .countDocuments({ teamId: team._id })
          .session(session);
        if (count >= MAX_ROSTER) {
          throw new ConflictException(`В составе не может быть больше ${MAX_ROSTER} игроков`);
        }
        const [created] = await this.playerModel.create(
          [
            {
              teamId: team._id,
              tournamentId: team.tournamentId,
              name: dto.name,
              number: dto.number,
            },
          ],
          { session },
        );
        player = created;
      });
      return player;
    } catch (e: any) {
      if (e?.code === 11000) {
        throw new ConflictException('Игрок с таким номером уже есть в составе');
      }
      throw e;
    } finally {
      await session.endSession();
    }
  }

  async removePlayer(teamId: string, playerId: string, captainId: string) {
    const team = await this.getOwnTeam(teamId, captainId);
    const open = await this.tournamentModel.exists({
      _id: team.tournamentId,
      status: { $ne: TournamentStatus.FINISHED },
    });
    if (!open) throw new ConflictException('Турнир завершён, состав закрыт');
    const deleted = await this.playerModel.deleteOne({ _id: playerId, teamId: team._id });
    if (deleted.deletedCount === 0) throw new NotFoundException('Игрок не найден');
  }
}
