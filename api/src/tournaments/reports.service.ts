import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Readable } from 'node:stream';
import { csvRow } from '../common/csv';
import { User, UserDocument } from '../users/user.schema';
import { Match, MatchDocument } from './schemas/match.schema';
import { Team, TeamDocument } from './schemas/team.schema';
import { TournamentsService } from './tournaments.service';

export const CSV_HEADER = [
  'round',
  'home_team',
  'away_team',
  'status',
  'home_score',
  'away_score',
  'referee',
  'scheduled_at_utc',
];

@Injectable()
export class ReportsService {
  constructor(
    @InjectModel(Match.name) private matchModel: Model<MatchDocument>,
    @InjectModel(Team.name) private teamModel: Model<TeamDocument>,
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private tournaments: TournamentsService,
  ) {}

  async exportMatchesCsv(tournamentId: string, organizerId: string) {
    const tournament = await this.tournaments.getOwned(tournamentId, organizerId);
    const teams = await this.teamModel.find({ tournamentId: tournament._id }).lean();
    const teamNames = new Map(teams.map((t) => [t._id.toString(), t.name]));
    const refereeIds = await this.matchModel.distinct('refereeId', {
      tournamentId: tournament._id,
    });
    const referees = await this.userModel
      .find({ _id: { $in: refereeIds } })
      .select('displayName')
      .lean();
    const refereeNames = new Map(referees.map((r) => [r._id.toString(), r.displayName]));

    const cursor = this.matchModel
      .find({ tournamentId: tournament._id })
      .sort({ round: 1, _id: 1 })
      .lean()
      .cursor();

    async function* rows() {
      try {
        yield '﻿' + csvRow(CSV_HEADER);
        for await (const m of cursor) {
          yield csvRow([
            m.round,
            teamNames.get(m.homeTeamId.toString()) ?? '',
            teamNames.get(m.awayTeamId.toString()) ?? '',
            m.status,
            m.homeScore,
            m.awayScore,
            m.refereeId ? (refereeNames.get(m.refereeId.toString()) ?? '') : '',
            m.scheduledAt ? m.scheduledAt.toISOString() : '',
          ]);
        }
      } finally {
        await cursor.close();
      }
    }

    return Readable.from(rows(), { objectMode: false });
  }
}
