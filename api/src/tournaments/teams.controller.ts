import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthUser } from '../auth/auth-user';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { Role } from '../users/user.schema';
import { AddPlayerDto } from './dto/add-player.dto';
import { PlayersService } from './players.service';

type Req_ = { user: AuthUser };

@Controller('teams')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TeamsController {
  constructor(private readonly service: PlayersService) {}

  @Get('mine')
  @Roles(Role.CAPTAIN)
  mine(@Req() req: Req_) {
    return this.service.listMine(req.user.id);
  }

  @Get(':id')
  getTeam(@Req() req: Req_, @Param('id', ParseObjectIdPipe) id: string) {
    return this.service.getTeam(id, req.user);
  }

  @Get(':id/players')
  players(@Req() req: Req_, @Param('id', ParseObjectIdPipe) id: string) {
    return this.service.listPlayers(id, req.user);
  }

  @Post(':id/players')
  @Roles(Role.CAPTAIN)
  addPlayer(
    @Req() req: Req_,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: AddPlayerDto,
  ) {
    return this.service.addPlayer(id, req.user.id, dto);
  }

  @Delete(':id/players/:playerId')
  @HttpCode(204)
  @Roles(Role.CAPTAIN)
  removePlayer(
    @Req() req: Req_,
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('playerId', ParseObjectIdPipe) playerId: string,
  ) {
    return this.service.removePlayer(id, playerId, req.user.id);
  }
}
