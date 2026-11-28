import { HttpException, Injectable } from '@nestjs/common';
import { GraphQLError } from 'graphql';
import { AuthUser } from '../auth/auth-user';
import { TournamentsService } from '../tournaments/tournaments.service';
import { MAX_PAGE_SIZE } from './schema';

const CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  503: 'SERVICE_UNAVAILABLE',
};

interface Context {
  user: AuthUser;
}

function toGraphQLError(e: unknown): unknown {
  if (e instanceof HttpException) {
    const status = e.getStatus();
    return new GraphQLError(e.message, {
      extensions: { code: CODES[status] ?? 'ERROR', status },
    });
  }
  return e;
}

@Injectable()
export class GraphqlService {
  constructor(private tournaments: TournamentsService) {}

  rootValue() {
    return {
      tournaments: (args: { page: number; limit: number }, ctx: Context) =>
        this.guarded(() => this.listTournaments(args, ctx.user)),
      tournamentStandings: (args: { id: string }, ctx: Context) =>
        this.guarded(() => this.standings(args.id, ctx.user)),
    };
  }

  private async guarded<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (e) {
      throw toGraphQLError(e);
    }
  }

  private async listTournaments(
    args: { page: number; limit: number },
    user: AuthUser,
  ) {
    if (args.page < 1) {
      throw new GraphQLError('page должен быть не меньше 1', {
        extensions: { code: 'BAD_REQUEST' },
      });
    }
    if (args.limit < 1 || args.limit > MAX_PAGE_SIZE) {
      throw new GraphQLError(`limit должен быть от 1 до ${MAX_PAGE_SIZE}`, {
        extensions: { code: 'BAD_REQUEST' },
      });
    }
    const result = await this.tournaments.list(user, {
      page: args.page,
      limit: args.limit,
    });
    return {
      page: result.page,
      limit: result.limit,
      total: result.total,
      items: result.items.map((t) => {
        const sport = t.sportId as unknown as { name: string } | null;
        return {
          id: t._id.toString(),
          name: t.name,
          description: t.description,
          status: t.status,
          location: t.settings.location,
          maxTeams: t.settings.maxTeams,
          sport: sport?.name ?? null,
          createdAt: (t as unknown as { createdAt: Date }).createdAt.toISOString(),
        };
      }),
    };
  }

  private async standings(id: string, user: AuthUser) {
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      throw new GraphQLError('Турнир не найден', {
        extensions: { code: 'NOT_FOUND' },
      });
    }
    return this.tournaments.getStandings(id, user);
  }
}
