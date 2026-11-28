import {
  Controller,
  Get,
  Logger,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { pipeline } from 'node:stream/promises';
import { AuthUser } from '../auth/auth-user';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { Role } from '../users/user.schema';
import { ExportQueryDto } from './dto/export-query.dto';
import { ReportsService } from './reports.service';

@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportsController {
  private readonly logger = new Logger(ReportsController.name);

  constructor(private readonly service: ReportsService) {}

  @Get('export.csv')
  @Roles(Role.ORGANIZER)
  async exportCsv(
    @Req() req: { user: AuthUser },
    @Query() query: ExportQueryDto,
    @Res() res: Response,
  ) {
    const stream = await this.service.exportMatchesCsv(query.tournamentId, req.user.id);
    res.status(200);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="tournament-${query.tournamentId}.csv"`,
    );
    try {
      await pipeline(stream, res);
    } catch (e) {
      if (!res.headersSent) throw e;
      this.logger.warn(`Выгрузка прервана: ${String(e)}`);
      res.destroy();
    }
  }
}
