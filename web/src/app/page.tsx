'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import StateView from '@/components/StateView';
import StatusBadge from '@/components/StatusBadge';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { formatDateTime } from '@/lib/format';
import { useResource } from '@/lib/use-resource';
import { Page, Sport, statusLabels, Tournament, TournamentStatus } from '@/lib/types';

const LIMIT = 10;

export default function CatalogPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<TournamentStatus | ''>('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [sportId, setSportId] = useState('');
  const [sports, setSports] = useState<Sport[]>([]);

  const load = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
    if (status) params.set('status', status);
    if (query) params.set('q', query);
    if (sportId) params.set('sportId', sportId);
    return api<Page<Tournament>>(`/tournaments?${params.toString()}`);
  }, [page, status, query, sportId]);

  const list = useResource(load, Boolean(user));

  useEffect(() => {
    if (!user) return;
    api<Page<Sport>>('/sports?limit=100')
      .then((result) => setSports(result.items))
      .catch(() => setSports([]));
  }, [user]);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setQuery(search.trim());
  }

  if (!user) {
    return (
      <div className="card">
        <h1>Каталог турниров</h1>
        <p>
          Чтобы увидеть турниры, <Link href="/login">войдите в систему</Link>.
        </p>
      </div>
    );
  }

  const data = list.data;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div>
      <h1>Каталог турниров</h1>

      <form className="filters" onSubmit={handleSearch}>
        <div className="field">
          <label htmlFor="search">Поиск по названию</label>
          <input
            id="search"
            value={search}
            maxLength={100}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="status">Статус</label>
          <select
            id="status"
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value as TournamentStatus | '');
            }}
          >
            <option value="">Все</option>
            <option value="draft">{statusLabels.draft}</option>
            <option value="scheduled">{statusLabels.scheduled}</option>
            <option value="finished">{statusLabels.finished}</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="sport">Вид спорта</label>
          <select
            id="sport"
            value={sportId}
            onChange={(e) => {
              setPage(1);
              setSportId(e.target.value);
            }}
          >
            <option value="">Все</option>
            {sports.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit">Найти</button>
      </form>

      <StateView
        status={list.status}
        error={list.error}
        empty={data?.items.length === 0}
        emptyText="Турниров по этим условиям нет."
        onRetry={list.reload}
      >
        {data && (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Название</th>
                    <th>Вид спорта</th>
                    <th>Место</th>
                    <th>Команд (максимум)</th>
                    <th>Статус</th>
                    <th>Создан (Asia/Almaty)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((t) => (
                    <tr key={t._id}>
                      <td>
                        <Link href={`/tournaments/${t._id}`}>{t.name}</Link>
                      </td>
                      <td>{t.sportId?.name ?? 'не указан'}</td>
                      <td>{t.settings.location || 'не указано'}</td>
                      <td>{t.settings.maxTeams}</td>
                      <td>
                        <StatusBadge status={t.status} />
                      </td>
                      <td>{formatDateTime(t.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pager">
              <button type="button" className="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Назад
              </button>
              <span>
                Страница {data.page} из {totalPages} (всего: {data.total})
              </span>
              <button
                type="button"
                className="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Вперёд
              </button>
            </div>
          </>
        )}
      </StateView>
    </div>
  );
}
