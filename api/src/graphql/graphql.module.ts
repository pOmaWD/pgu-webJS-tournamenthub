import { Module } from '@nestjs/common';
import { TournamentsModule } from '../tournaments/tournaments.module';
import { GraphqlController } from './graphql.controller';
import { GraphqlService } from './graphql.service';

@Module({
  imports: [TournamentsModule],
  controllers: [GraphqlController],
  providers: [GraphqlService],
})
export class GraphqlModule {}
