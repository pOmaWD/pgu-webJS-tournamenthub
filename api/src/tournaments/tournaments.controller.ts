import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthUser } from '../auth/auth-user';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { Role } from '../users/user.schema';
import { AddTeamDto } from './dto/add-team.dto';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { ListTournamentsQueryDto } from './dto/list-tournaments-query.dto';
import { ScheduleDto } from './dto/schedule.dto';
import { UpdateTournamentDto } from './dto/update-tournament.dto';
import { TournamentsService } from './tournaments.service';

type Req_ = { user: AuthUser };

@Controller('tournaments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TournamentsController {
  constructor(private readonly service: TournamentsService) {}

  @Get()
  list(@Req() req: Req_, @Query() query: ListTournamentsQueryDto) {
    return this.service.list(req.user, query);
  }

  @Post()
  @Roles(Role.ORGANIZER)
  create(@Req() req: Req_, @Body() dto: CreateTournamentDto) {
    return this.service.create(req.user.id, dto);
  }

  @Get(':id')
  getOne(@Req() req: Req_, @Param('id', ParseObjectIdPipe) id: string) {
    return this.service.getOne(id, req.user);
  }

  @Patch(':id')
  @Roles(Role.ORGANIZER)
  update(
    @Req() req: Req_,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateTournamentDto,
  ) {
    return this.service.update(id, req.user.id, dto);
  }

  @Post(':id/teams')
  @Roles(Role.ORGANIZER)
  addTeam(
    @Req() req: Req_,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: AddTeamDto,
  ) {
    return this.service.addTeam(id, req.user.id, dto);
  }

  @Delete(':id/teams/:teamId')
  @HttpCode(204)
  @Roles(Role.ORGANIZER)
  removeTeam(
    @Req() req: Req_,
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('teamId', ParseObjectIdPipe) teamId: string,
  ) {
    return this.service.removeTeam(id, teamId, req.user.id);
  }

  @Post(':id/schedule')
  @Roles(Role.ORGANIZER)
  schedule(
    @Req() req: Req_,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ScheduleDto,
  ) {
    return this.service.schedule(id, req.user.id, dto);
  }

  @Post(':id/finish')
  @HttpCode(200)
  @Roles(Role.ORGANIZER)
  finish(@Req() req: Req_, @Param('id', ParseObjectIdPipe) id: string) {
    return this.service.finish(id, req.user.id);
  }

  @Get(':id/matches')
  matches(@Req() req: Req_, @Param('id', ParseObjectIdPipe) id: string) {
    return this.service.getMatches(id, req.user);
  }

  @Get(':id/standings')
  standings(@Req() req: Req_, @Param('id', ParseObjectIdPipe) id: string) {
    return this.service.getStandings(id, req.user);
  }

  @Get(':id/teams')
  teams(@Req() req: Req_, @Param('id', ParseObjectIdPipe) id: string) {
    return this.service.getTeams(id, req.user);
  }

  @Get(':id/report')
  report(@Req() req: Req_, @Param('id', ParseObjectIdPipe) id: string) {
    return this.service.getReport(id, req.user);
  }

  @Get(':id/report/summary')
  reportSummary(@Req() req: Req_, @Param('id', ParseObjectIdPipe) id: string) {
    return this.service.getReportSummary(id, req.user);
  }
}
