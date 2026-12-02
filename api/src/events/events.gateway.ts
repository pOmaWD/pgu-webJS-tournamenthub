import { Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Model, Types } from 'mongoose';
import type { Server, Socket } from 'socket.io';
import { Role } from '../users/user.schema';
import { UsersService } from '../users/users.service';
import { Team, TeamDocument } from '../tournaments/schemas/team.schema';
import {
  Tournament,
  TournamentDocument,
  TournamentStatus,
} from '../tournaments/schemas/tournament.schema';

export const MATCH_RESULT_CHANGED = 'match.result.changed';
export const STANDINGS_CHANGED = 'standings.changed';
export const REVALIDATE_INTERVAL_MS = 60_000;

interface SocketIdentity {
  id: string;
  role: Role;
}

interface Timers {
  expiry?: NodeJS.Timeout;
  revalidate?: NodeJS.Timeout;
}

export const roomOf = (tournamentId: string) => `tournament:${tournamentId}`;

@WebSocketGateway()
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server?: Server;
  private readonly logger = new Logger(EventsGateway.name);
  private readonly timers = new Map<string, Timers>();

  constructor(
    private jwt: JwtService,
    private users: UsersService,
    @InjectModel(Tournament.name) private tournamentModel: Model<TournamentDocument>,
    @InjectModel(Team.name) private teamModel: Model<TeamDocument>,
  ) {}

  async handleConnection(client: Socket) {
    const ready = this.authenticate(client);
    client.data.ready = ready;
    await ready;
  }

  private async authenticate(client: Socket) {
    const token = (client.handshake.auth as { token?: unknown })?.token;
    if (typeof token !== 'string') {
      client.disconnect(true);
      return;
    }
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; exp: number }>(token);
      const user = await this.users.findById(payload.sub);
      if (!user || !user.active) throw new Error('inactive');
      client.data.user = { id: user.id, role: user.role } satisfies SocketIdentity;
      const timers: Timers = {};
      timers.expiry = setTimeout(
        () => client.disconnect(true),
        Math.max(0, payload.exp * 1000 - Date.now()),
      );
      timers.revalidate = setInterval(() => {
        void this.users
          .findById(payload.sub)
          .then((fresh) => {
            if (!fresh || !fresh.active) client.disconnect(true);
          })
          .catch((e) => this.logger.warn(String(e)));
      }, REVALIDATE_INTERVAL_MS);
      this.timers.set(client.id, timers);
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    const timers = this.timers.get(client.id);
    if (timers) {
      clearTimeout(timers.expiry);
      clearInterval(timers.revalidate);
      this.timers.delete(client.id);
    }
  }

  @SubscribeMessage('tournament.join')
  async join(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { tournamentId?: unknown },
  ) {
    await (client.data.ready as Promise<void> | undefined);
    const user = client.data.user as SocketIdentity | undefined;
    const id = body?.tournamentId;
    if (!user || typeof id !== 'string' || !/^[0-9a-fA-F]{24}$/.test(id)) {
      return { ok: false, code: 'NOT_FOUND' };
    }
    const tournament = await this.tournamentModel.findById(id).lean();
    if (!tournament || !(await this.canRead(tournament, user))) {
      return { ok: false, code: 'NOT_FOUND' };
    }
    await client.join(roomOf(id));
    return { ok: true };
  }

  @SubscribeMessage('tournament.leave')
  async leave(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { tournamentId?: unknown },
  ) {
    if (typeof body?.tournamentId === 'string') {
      await client.leave(roomOf(body.tournamentId));
    }
    return { ok: true };
  }

  publish(tournamentId: string, event: string, payload: unknown) {
    this.server?.to(roomOf(tournamentId)).emit(event, payload);
  }

  private async canRead(
    tournament: {
      _id: Types.ObjectId;
      status: TournamentStatus;
      organizerId: Types.ObjectId;
    },
    user: SocketIdentity,
  ) {
    if (tournament.status !== TournamentStatus.DRAFT) return true;
    if (String(tournament.organizerId) === user.id) return true;
    if (user.role !== Role.CAPTAIN) return false;
    const team = await this.teamModel.exists({
      tournamentId: tournament._id,
      captainId: user.id,
    });
    return Boolean(team);
  }
}
