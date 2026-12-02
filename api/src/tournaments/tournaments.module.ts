import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { CacheService } from '../common/cache.service';
import { EventsModule } from '../events/events.module';
import { Sport, SportSchema } from '../sports/sport.schema';
import { User, UserSchema } from '../users/user.schema';
import { UsersModule } from '../users/users.module';
import { MatchesController } from './matches.controller';
import { MatchesService } from './matches.service';
import { PlayersService } from './players.service';
import { ReportClient } from './report-client';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { MatchHistory, MatchHistorySchema } from './schemas/match-history.schema';
import { Match, MatchSchema } from './schemas/match.schema';
import { Player, PlayerSchema } from './schemas/player.schema';
import { Team, TeamSchema } from './schemas/team.schema';
import { Tournament, TournamentSchema } from './schemas/tournament.schema';
import { TeamsController } from './teams.controller';
import { TournamentsController } from './tournaments.controller';
import { REPORT_CLIENT, TournamentsService } from './tournaments.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Tournament.name, schema: TournamentSchema },
      { name: Team.name, schema: TeamSchema },
      { name: Match.name, schema: MatchSchema },
      { name: MatchHistory.name, schema: MatchHistorySchema },
      { name: Player.name, schema: PlayerSchema },
      { name: Sport.name, schema: SportSchema },
      { name: User.name, schema: UserSchema },
    ]),
    UsersModule,
    EventsModule,
  ],
  controllers: [
    TournamentsController,
    MatchesController,
    TeamsController,
    ReportsController,
  ],
  providers: [
    TournamentsService,
    MatchesService,
    PlayersService,
    ReportsService,
    CacheService,
    {
      provide: REPORT_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        new ReportClient(
          config.get<string>('REPORT_SERVICE_URL') ?? 'http://localhost:4100',
          config.get<string>('REPORT_SERVICE_KEY') ?? '',
          3000,
        ),
    },
  ],
  exports: [TournamentsService, MatchesService, PlayersService, CacheService],
})
export class TournamentsModule {}
