'use client';

import Link from 'next/link';
import { useCallback } from 'react';
import RequireAuth from '@/components/RequireAuth';
import StateView from '@/components/StateView';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useResource } from '@/lib/use-resource';
import {
  roleLabels,
  statusLabels,
  type Match,
  type MyTeam,
  type Page,
  type Tournament,
} from '@/lib/types';

function OrganizerPart({ userId }: { userId: string }) {
  const load = useCallback(() => api<Page<Tournament>>('/tournaments?limit=100'), []);
  const tournaments = useResource(load);
  const mine = (tournaments.data?.items ?? []).filter((t) => t.organizerId === userId);
  return (
    <section className="card stack" aria-labelledby="mine-title">
      <h2 id="mine-title">Мои турниры</h2>
      <StateView
        status={tournaments.status}
        error={tournaments.error}
        empty={mine.length === 0}
        emptyText="Вы ещё не создали ни одного турнира."
        onRetry={tournaments.reload}
      >
        <ul>
          {mine.map((t) => (
            <li key={t._id}>
              <Link href={`/tournaments/${t._id}`}>{t.name}</Link> ({statusLabels[t.status]})
            </li>
          ))}
        </ul>
      </StateView>
      <p>
        <Link href="/tournaments/new">Создать турнир</Link> · <Link href="/sports">Виды спорта</Link>
      </p>
    </section>
  );
}

function CaptainPart() {
  const load = useCallback(() => api<MyTeam[]>('/teams/mine'), []);
  const teams = useResource(load);
  return (
    <section className="card stack" aria-labelledby="teams-title">
      <h2 id="teams-title">Мои команды</h2>
      <StateView
        status={teams.status}
        error={teams.error}
        empty={teams.data?.length === 0}
        emptyText="Вас ещё не назначили капитаном команды."
        onRetry={teams.reload}
      >
        <ul>
          {teams.data?.map((t) => (
            <li key={t._id}>
              <Link href={`/teams/${t._id}`}>{t.name}</Link> в турнире «{t.tournamentId.name}»
            </li>
          ))}
        </ul>
      </StateView>
    </section>
  );
}

function RefereePart() {
  const load = useCallback(() => api<Match[]>('/matches/mine'), []);
  const matches = useResource(load);
  const waiting = (matches.data ?? []).filter((m) => m.status === 'scheduled').length;
  return (
    <section className="card stack" aria-labelledby="matches-title">
      <h2 id="matches-title">Мои матчи</h2>
      <StateView status={matches.status} error={matches.error} onRetry={matches.reload}>
        <p>
          Назначено матчей: {matches.data?.length ?? 0}, ожидают результата: {waiting}.
        </p>
      </StateView>
      <p>
        <Link href="/referee">Открыть кабинет судьи</Link>
      </p>
    </section>
  );
}

function Profile() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <div className="stack">
      <h1>Личный раздел</h1>
      <section className="card">
        <dl className="facts">
          <dt>Имя</dt>
          <dd>{user.displayName}</dd>
          <dt>Email</dt>
          <dd>{user.email}</dd>
          <dt>Роль</dt>
          <dd>{roleLabels[user.role]}</dd>
        </dl>
      </section>
      {user.role === 'organizer' && <OrganizerPart userId={user.id} />}
      {user.role === 'captain' && <CaptainPart />}
      {user.role === 'referee' && <RefereePart />}
    </div>
  );
}

export default function MePage() {
  return (
    <RequireAuth>
      <Profile />
    </RequireAuth>
  );
}
