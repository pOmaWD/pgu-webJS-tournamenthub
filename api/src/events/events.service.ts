import { Injectable, Logger } from '@nestjs/common';
import {
  EventsGateway,
  MATCH_RESULT_CHANGED,
  STANDINGS_CHANGED,
} from './events.gateway';

export interface MatchResultChangedPayload {
  tournamentId: string;
  matchId: string;
  type: 'entered' | 'corrected';
  homeScore: number;
  awayScore: number;
  version: number;
}

@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(private gateway: EventsGateway) {}

  matchResultChanged(payload: MatchResultChangedPayload) {
    this.safely(() =>
      this.gateway.publish(payload.tournamentId, MATCH_RESULT_CHANGED, payload),
    );
  }

  standingsChanged(tournamentId: string, standings: unknown[]) {
    this.safely(() =>
      this.gateway.publish(tournamentId, STANDINGS_CHANGED, {
        tournamentId,
        standings,
      }),
    );
  }

  private safely(action: () => void) {
    try {
      action();
    } catch (e) {
      this.logger.warn(`Событие не отправлено: ${String(e)}`);
    }
  }
}
