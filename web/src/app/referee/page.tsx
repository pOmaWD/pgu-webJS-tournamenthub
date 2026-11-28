'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useState } from 'react';
import ActionError from '@/components/ActionError';
import RequireAuth from '@/components/RequireAuth';
import StateView from '@/components/StateView';
import { api } from '@/lib/api';
import { formatDateTime, scoreLabel } from '@/lib/format';
import { useAction } from '@/lib/use-action';
import { useResource } from '@/lib/use-resource';
import type { HistoryEntry, Match } from '@/lib/types';

function tournamentOf(match: Match) {
  return typeof match.tournamentId === 'string'
    ? { _id: match.tournamentId, name: 'Турнир', status: 'scheduled' as const }
    : match.tournamentId;
}

function History({ matchId }: { matchId: string }) {
  const load = useCallback(() => api<HistoryEntry[]>(`/matches/${matchId}/history`), [matchId]);
  const history = useResource(load);
  return (
    <StateView
      status={history.status}
      error={history.error}
      empty={history.data?.length === 0}
      emptyText="Изменений нет."
      onRetry={history.reload}
    >
      <div className="table-wrap">
        <table>
          <caption>История результата</caption>
          <thead>
            <tr>
              <th>Время (Asia/Almaty)</th>
              <th>Действие</th>
              <th>Было</th>
              <th>Стало</th>
              <th>Причина</th>
              <th>Судья</th>
            </tr>
          </thead>
          <tbody>
            {history.data?.map((h) => (
              <tr key={h._id}>
                <td>{formatDateTime(h.createdAt)}</td>
                <td>{h.type === 'entered' ? 'внесён' : 'исправлен'}</td>
                <td>{scoreLabel(h.oldHomeScore, h.oldAwayScore)}</td>
                <td>{scoreLabel(h.newHomeScore, h.newAwayScore)}</td>
                <td>{h.reason || 'нет'}</td>
                <td>{h.changedBy.displayName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </StateView>
  );
}

function MatchCard({ match, onChanged }: { match: Match; onChanged: () => void }) {
  const finished = match.status === 'finished';
  const [home, setHome] = useState(match.homeScore === null ? '' : String(match.homeScore));
  const [away, setAway] = useState(match.awayScore === null ? '' : String(match.awayScore));
  const [reason, setReason] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const action = useAction();
  const open = tournamentOf(match).status === 'scheduled';

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const homeScore = Number(home);
    const awayScore = Number(away);
    if (finished) {
      const message = `Исправить счёт ${scoreLabel(match.homeScore, match.awayScore)} на ${homeScore} : ${awayScore}? Таблица пересчитается.`;
      if (!window.confirm(message)) return;
    }
    const ok = await action.run(async () => {
      if (finished) {
        await api(`/matches/${match._id}/result`, {
          method: 'PATCH',
          body: { homeScore, awayScore, reason, version: match.version },
        });
      } else {
        await api(`/matches/${match._id}/result`, {
          method: 'POST',
          body: { homeScore, awayScore },
        });
      }
    });
    if (ok) {
      setReason('');
      onChanged();
    }
  }

  return (
    <article className="card stack" aria-label={`${match.homeTeamId.name} против ${match.awayTeamId.name}`}>
      <h3>
        {match.homeTeamId.name} : {match.awayTeamId.name}
      </h3>
      <p className="muted">
        Тур {match.round}, {formatDateTime(match.scheduledAt)} (Asia/Almaty). Счёт:{' '}
        {scoreLabel(match.homeScore, match.awayScore)}
      </p>
      {open ? (
        <form className="form" onSubmit={handleSubmit} noValidate>
          <ActionError error={action.error} conflict={action.conflict} onRefresh={onChanged} />
          <div className="inline-form">
            <label htmlFor={`home-${match._id}`}>Голы: {match.homeTeamId.name}</label>
            <input
              id={`home-${match._id}`}
              type="number"
              min={0}
              max={99}
              step={1}
              value={home}
              onChange={(e) => setHome(e.target.value)}
              aria-invalid={Boolean(action.fields.homeScore)}
              required
            />
            <label htmlFor={`away-${match._id}`}>Голы: {match.awayTeamId.name}</label>
            <input
              id={`away-${match._id}`}
              type="number"
              min={0}
              max={99}
              step={1}
              value={away}
              onChange={(e) => setAway(e.target.value)}
              aria-invalid={Boolean(action.fields.awayScore)}
              required
            />
          </div>
          {(action.fields.homeScore || action.fields.awayScore) && (
            <span className="field-error">{action.fields.homeScore ?? action.fields.awayScore}</span>
          )}
          {finished && (
            <>
              <label htmlFor={`reason-${match._id}`}>Причина исправления (от 3 символов)</label>
              <input
                id={`reason-${match._id}`}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                aria-invalid={Boolean(action.fields.reason)}
                required
              />
              {action.fields.reason && <span className="field-error">{action.fields.reason}</span>}
            </>
          )}
          <div>
            <button type="submit" disabled={action.submitting || home === '' || away === ''}>
              {action.submitting ? 'Сохраняем...' : finished ? 'Исправить счёт' : 'Внести результат'}
            </button>
          </div>
        </form>
      ) : (
        <p className="muted">Турнир завершён, результаты закрыты.</p>
      )}
      {finished && (
        <div className="stack">
          <button type="button" className="secondary" onClick={() => setShowHistory((v) => !v)}>
            {showHistory ? 'Скрыть историю' : 'Показать историю'}
          </button>
          {showHistory && <History matchId={match._id} />}
        </div>
      )}
    </article>
  );
}

function RefereeContent() {
  const load = useCallback(() => api<Match[]>('/matches/mine'), []);
  const matches = useResource(load);

  const groups = new Map<string, { name: string; items: Match[] }>();
  for (const m of matches.data ?? []) {
    const t = tournamentOf(m);
    const group = groups.get(t._id) ?? { name: t.name, items: [] };
    group.items.push(m);
    groups.set(t._id, group);
  }

  return (
    <div className="stack">
      <h1>Кабинет судьи</h1>
      <StateView
        status={matches.status}
        error={matches.error}
        empty={matches.data?.length === 0}
        emptyText="Вам пока не назначены матчи."
        onRetry={matches.reload}
      >
        {[...groups.entries()].map(([id, group]) => (
          <section key={id} className="stack" aria-label={group.name}>
            <h2>
              <Link href={`/tournaments/${id}`}>{group.name}</Link>
            </h2>
            {group.items.map((m) => (
              <MatchCard key={`${m._id}-${m.version}`} match={m} onChanged={matches.refresh} />
            ))}
          </section>
        ))}
      </StateView>
    </div>
  );
}

export default function RefereePage() {
  return (
    <RequireAuth roles={['referee']}>
      <RefereeContent />
    </RequireAuth>
  );
}
