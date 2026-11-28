import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Tournament,
  TournamentSchema,
} from '../tournaments/schemas/tournament.schema';
import { Sport, SportSchema } from './sport.schema';
import { SportsController } from './sports.controller';
import { SportsService } from './sports.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Sport.name, schema: SportSchema },
      { name: Tournament.name, schema: TournamentSchema },
    ]),
  ],
  controllers: [SportsController],
  providers: [SportsService],
})
export class SportsModule {}
