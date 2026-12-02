'use client';

import { useCallback, useState } from 'react';
import ActionError from '@/components/ActionError';
import RequireAuth from '@/components/RequireAuth';
import StateView from '@/components/StateView';
import StatusBadge from '@/components/StatusBadge';
import { graphql } from '@/lib/api';
import { useAction } from '@/lib/use-action';
import { useResource } from '@/lib/use-resource';
import { type StandingRow, type TournamentStatus } from '@/lib/types';

interface GqlTournament {
  id: string;
  name: string;
  status: TournamentStatus;
  maxTeams: number;
  sport: string | null;
}

interface GqlPage {
  tournaments: { items: GqlTournament[]; page: number; limit: number; total: number };
}

const LIST_QUERY = `
  query Tournaments($page: Int!) {
    tournaments(page: $page, limit: 5) {
      page
      limit
      total
      items { id name status maxTeams sport }
    }
  }
`;

const STANDINGS_QUERY = `
  query Standings($id: ID!) {
    tournamentStandings(id: $id) {
      place teamName played points goalsFor goalsAgainst goalDiff
    }
  }
`;

function GraphqlContent() {
  const [page, setPage] = useState(1);
  const load = useCallback(() => graphql<GqlPage>(LIST_QUERY, { page }), [page]);
  const list = useResource(load);
  const [rows, setRows] = useState<Pick<
    StandingRow,
    'place' | 'teamName' | 'played' | 'points' | 'goalsFor' | 'goalsAgainst' | 'goalDiff'
  >[] | null>(null);
  const [selected, setSelected] = useState('');
  const standings = useAction();

  async function show(tournament: GqlTournament) {
    setSelected(tournament.name);
    setRows(null);
    await standings.run(async () => {
      const data = await graphql<{ tournamentStandings: NonNullable<typeof rows> }>(
        STANDINGS_QUERY,
        { id: tournament.id },
      );
      setRows(data.tournamentStandings);
    });
  }

  const data = list.data?.tournaments;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className="stack">
      <h1>GraphQL: каталог и таблица</h1>
      <p className="muted">
        Страница использует Query tournaments(page) и tournamentStandings(id). Запрашиваются только
        нужные поля, а доступ проверяется теми же сервисами, что и в REST.
      </p>
      <StateView
        status={list.status}
        error={list.error}
        empty={data?.items.length === 0}
        emptyText="Турниров нет."
        onRetry={list.reload}
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Название</th>
                <th>Вид спорта</th>
                <th>Команд (максимум)</th>
                <th>Статус</th>
                <th>Таблица</th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((t) => (
                <tr key={t.id}>
                  <td>{t.name}</td>
                  <td>{t.sport ?? 'не указан'}</td>
                  <td>{t.maxTeams}</td>
                  <td>
                    <StatusBadge status={t.status} />
                  </td>
                  <td>
                    <button type="button" className="secondary" onClick={() => show(t)}>
                      Показать
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pager">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Назад
          </button>
          <span>
            Страница {data?.page} из {totalPages} (всего: {data?.total})
          </span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            Вперёд
          </button>
        </div>
      </StateView>

      <ActionError error={standings.error} />
      {rows && (
        <div className="table-wrap">
          <table>
            <caption>Таблица турнира «{selected}»</caption>
            <thead>
              <tr>
                <th>Место</th>
                <th>Команда</th>
                <th>Игр</th>
                <th>Очки</th>
                <th>Забито</th>
                <th>Пропущено</th>
                <th>Разность</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.teamName}>
                  <td>{r.place}</td>
                  <td>{r.teamName}</td>
                  <td>{r.played}</td>
                  <td>{r.points}</td>
                  <td>{r.goalsFor}</td>
                  <td>{r.goalsAgainst}</td>
                  <td>{r.goalDiff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function GraphqlPage() {
  return (
    <RequireAuth>
      <GraphqlContent />
    </RequireAuth>
  );
}
