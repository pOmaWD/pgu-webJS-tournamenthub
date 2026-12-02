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
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { PaginationQueryDto } from '../common/pagination-query.dto';
import { Role } from '../users/user.schema';
import { CreateSportDto, UpdateSportDto } from './dto';
import { SportsService } from './sports.service';

@Controller('sports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SportsController {
  constructor(private readonly service: SportsService) {}

  @Get()
  list(@Query() query: PaginationQueryDto) {
    return this.service.list(query);
  }

  @Post()
  @Roles(Role.ORGANIZER)
  create(@Body() dto: CreateSportDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  @Roles(Role.ORGANIZER)
  update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateSportDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles(Role.ORGANIZER)
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.remove(id);
  }
}
