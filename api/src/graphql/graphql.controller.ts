import {
  All,
  BadRequestException,
  Controller,
  Next,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { createHandler } from 'graphql-http/lib/use/express';
import { AuthUser } from '../auth/auth-user';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { depthLimit } from './depth-limit';
import { GraphqlService } from './graphql.service';
import { schema } from './schema';

export const MAX_QUERY_LENGTH = 2000;
export const MAX_DEPTH = 4;

@Controller('graphql')
@UseGuards(JwtAuthGuard)
export class GraphqlController {
  private readonly handler;

  constructor(service: GraphqlService) {
    this.handler = createHandler({
      schema,
      rootValue: service.rootValue(),
      validationRules: [depthLimit(MAX_DEPTH)],
      context: (req) => ({ user: (req.raw as unknown as { user: AuthUser }).user }),
    });
  }

  @All()
  handle(@Req() req: Request, @Res() res: Response, @Next() next: NextFunction) {
    const query: unknown = req.body?.query ?? req.query?.query;
    if (typeof query === 'string' && query.length > MAX_QUERY_LENGTH) {
      throw new BadRequestException(
        `Запрос длиннее ${MAX_QUERY_LENGTH} символов`,
      );
    }
    return this.handler(req, res, next);
  }
}
