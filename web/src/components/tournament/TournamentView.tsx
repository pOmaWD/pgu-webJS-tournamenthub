'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import ActionError from '@/components/ActionError';
import RequireAuth from '@/components/RequireAuth';
import StateView from '@/components/StateView';
import StatusBadge from '@/components/StatusBadge';
import { api, getToken, SOCKET_URL } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDateTime } from '@/lib/format';
import { useAction } from '@/lib/use-action';
import { useResource } from '@/lib/use-resource';
import {
  type Match,
  type ReportRow,
  type StandingRow,
  type Team,
  type Tournament,
} from '@/lib/types';
import ReportPanel from './ReportPanel';
import SchedulePanel from './SchedulePanel';
import StandingsPanel from './StandingsPanel';
import TeamsPanel from './TeamsPanel';

interface Snapshot {
  tournament: Tournament;
  teams: Team[];
  matches: Match[];
  standings: StandingRow[];
  report: ReportRow[];
}

type Connection = 'connecting' | 'online' | 'offline';

const connectionLabels: Record<Connection, string> = {
  connecting: 'Подключение к обновлениям...',
  online: 'Обновления в реальном времени включены',
  offline: 'Нет соединения: данные могут устареть, после восстановления они обновятся',
};

function TournamentContent({ id }: { id: string }) {
  const { user } = useAuth();
  const [connection, setConnection] = useState<Connection>('connecting');
  const finish = useAction();

  const load = useCallback(async (): Promise<Snapshot> => {
    const [tournament, teams, matches, standings, report] = await Promise.all([
      api<Tournament>(`/tournaments/${id}`),
      api<Team[]>(`/tournaments/${id}/teams`),
      api<Match[]>(`/tournaments/${id}/matches`),
      api<StandingRow[]>(`/tournaments/${id}/standings`),
      api<ReportRow[]>(`/tournaments/${id}/report`),
    ]);
    return { tournament, teams, matches, standings, report };
  }, [id]);

  const snapshot = useResource(load);
  const { refresh } = snapshot;
  const userId = user?.id;

  useEffect(() => {
    const token = getToken();
    if (!userId || !token) return;
    const socket = io(SOCKET_URL, { auth: { token }, transports: ['websocket'] });
    socket.on('connect', () => {
      socket
        .timeout(5000)
        .emitWithAck('tournament.join', { tournamentId: id })
        .then((answer: { ok: boolean }) => {
          setConnection(answer.ok ? 'online' : 'offline');
          refresh();
        })
        .catch(() => setConnection('offline'));
    });
    socket.on('disconnect', () => setConnection('offline'));
    socket.on('connect_error', () => setConnection('offline'));
    socket.on('match.result.changed', () => refresh());
    socket.on('standings.changed', () => refresh());
    return () => {
      socket.close();
    };
  }, [id, userId, refresh]);

  async function handleFinish() {
    if (
      !window.confirm(
        'Завершить турнир? После этого результаты и составы изменить нельзя.',
      )
    ) {
      return;
    }
    const ok = await finish.run(async () => {
      await api(`/tournaments/${id}/finish`, { method: 'POST' });
    });
    if (ok) refresh();
  }

  const data = snapshot.data;
  const isOwner = Boolean(data && user?.role === 'organizer' && user.id === data.tournament.organizerId);

  return (
    <StateView status={snapshot.status} error={snapshot.error} onRetry={snapshot.reload}>
      {data && (
        <div className="stack">
          <section className="card stack" aria-labelledby="tournament-title">
            <h1 id="tournament-title">{data.tournament.name}</h1>
            <dl className="facts">
              <dt>Статус</dt>
              <dd>
                <StatusBadge status={data.tournament.status} />
              </dd>
              <dt>Вид спорта</dt>
              <dd>{data.tournament.sportId?.name ?? 'не указан'}</dd>
              <dt>Место</dt>
              <dd>{data.tournament.settings.location || 'не указано'}</dd>
              <dt>Команд (максимум)</dt>
              <dd>{data.tournament.settings.maxTeams}</dd>
              <dt>Создан (Asia/Almaty)</dt>
              <dd>{formatDateTime(data.tournament.createdAt)}</dd>
            </dl>
            {data.tournament.description && <p>{data.tournament.description}</p>}
            <p className={connection === 'online' ? 'status-ok' : 'muted'} role="status">
              {connectionLabels[connection]}
            </p>
            {isOwner && data.tournament.status === 'scheduled' && (
              <div className="stack">
                <ActionError error={finish.error} conflict={finish.conflict} onRefresh={refresh} />
                <div>
                  <button type="button" onClick={handleFinish} disabled={finish.submitting}>
                    {finish.submitting ? 'Завершаем...' : 'Завершить турнир'}
                  </button>
                </div>
              </div>
            )}
            <p>
              <Link href="/">К каталогу турниров</Link>
            </p>
          </section>

          <StandingsPanel rows={data.standings} />
          <SchedulePanel
            tournament={data.tournament}
            teams={data.teams}
            matches={data.matches}
            isOwner={isOwner}
            onChanged={refresh}
          />
          <TeamsPanel
            tournament={data.tournament}
            teams={data.teams}
            isOwner={isOwner}
            onChanged={refresh}
          />
          <ReportPanel tournament={data.tournament} report={data.report} isOwner={isOwner} />
        </div>
      )}
    </StateView>
  );
}

export default function TournamentView({ id }: { id: string }) {
  return (
    <RequireAuth>
      <TournamentContent id={id} />
    </RequireAuth>
  );
}
