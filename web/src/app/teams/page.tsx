'use client';

import Link from 'next/link';
import { useCallback } from 'react';
import RequireAuth from '@/components/RequireAuth';
import StateView from '@/components/StateView';
import StatusBadge from '@/components/StatusBadge';
import { api } from '@/lib/api';
import { useResource } from '@/lib/use-resource';
import { type MyTeam } from '@/lib/types';

function MyTeams() {
  const load = useCallback(() => api<MyTeam[]>('/teams/mine'), []);
  const teams = useResource(load);
  return (
    <div className="stack">
      <h1>Мои команды</h1>
      <StateView
        status={teams.status}
        error={teams.error}
        empty={teams.data?.length === 0}
        emptyText="Вас ещё не назначили капитаном команды. Организатор допускает команду по вашему email."
        onRetry={teams.reload}
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Команда</th>
                <th>Турнир</th>
                <th>Статус турнира</th>
              </tr>
            </thead>
            <tbody>
              {teams.data?.map((t) => (
                <tr key={t._id}>
                  <td>
                    <Link href={`/teams/${t._id}`}>{t.name}</Link>
                  </td>
                  <td>
                    <Link href={`/tournaments/${t.tournamentId._id}`}>{t.tournamentId.name}</Link>
                  </td>
                  <td>
                    <StatusBadge status={t.tournamentId.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </StateView>
    </div>
  );
}

export default function TeamsPage() {
  return (
    <RequireAuth roles={['captain']}>
      <MyTeams />
    </RequireAuth>
  );
}
