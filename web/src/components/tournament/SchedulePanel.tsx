'use client';

import { FormEvent, useCallback, useState } from 'react';
import ActionError from '@/components/ActionError';
import { api } from '@/lib/api';
import { almatyInputToIso, formatDateTime, scoreLabel } from '@/lib/format';
import { useAction } from '@/lib/use-action';
import { useResource } from '@/lib/use-resource';
import type { Match, Referee, Team, Tournament } from '@/lib/types';

interface Props {
  tournament: Tournament;
  teams: Team[];
  matches: Match[];
  isOwner: boolean;
  onChanged: () => void;
}

function ScheduleForm({
  tournament,
  onChanged,
}: {
  tournament: Tournament;
  onChanged: () => void;
}) {
  const loadReferees = useCallback(() => api<Referee[]>('/users/referees'), []);
  const referees = useResource(loadReferees);
  const [selected, setSelected] = useState<string[]>([]);
  const [startDate, setStartDate] = useState('');
  const action = useAction();

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (
      !window.confirm(
        'Создать расписание? После этого состав команд закрывается, изменить его нельзя.',
      )
    ) {
      return;
    }
    const ok = await action.run(async () => {
      await api(`/tournaments/${tournament._id}/schedule`, {
        method: 'POST',
        body: {
          refereeIds: selected,
          ...(startDate ? { startDate: almatyInputToIso(startDate) } : {}),
        },
      });
    });
    if (ok) onChanged();
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <h3>Создать круговое расписание</h3>
      <ActionError error={action.error} conflict={action.conflict} onRefresh={onChanged} />
      <fieldset>
        <legend>Судьи (выберите хотя бы одного)</legend>
        {referees.status === 'loading' && <p>Загрузка судей...</p>}
        {referees.status === 'error' && <p className="alert">{referees.error}</p>}
        {referees.status === 'success' && (
          <div className="checks">
            {referees.data?.map((r) => (
              <label key={r._id}>
                <input
                  type="checkbox"
                  checked={selected.includes(r._id)}
                  onChange={() => toggle(r._id)}
                />
                {r.displayName}
              </label>
            ))}
          </div>
        )}
        {action.fields.refereeIds && <span className="field-error">{action.fields.refereeIds}</span>}
      </fieldset>
      <label htmlFor="start-date">Начало первого тура (время Asia/Almaty, необязательно)</label>
      <input
        id="start-date"
        type="datetime-local"
        value={startDate}
        onChange={(e) => setStartDate(e.target.value)}
        aria-invalid={Boolean(action.fields.startDate)}
      />
      {action.fields.startDate && <span className="field-error">{action.fields.startDate}</span>}
      <button type="submit" disabled={action.submitting || selected.length === 0}>
        {action.submitting ? 'Создаём...' : 'Создать расписание'}
      </button>
    </form>
  );
}

export default function SchedulePanel({ tournament, teams, matches, isOwner, onChanged }: Props) {
  const canSchedule = isOwner && tournament.status === 'draft' && teams.length >= 4;

  return (
    <section className="card stack" aria-labelledby="schedule-title">
      <h2 id="schedule-title">Расписание матчей</h2>
      {matches.length === 0 ? (
        <p className="muted">
          Расписание ещё не создано
          {tournament.status === 'draft' ? ' (нужно минимум 4 команды).' : '.'}
        </p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Тур</th>
                <th>Время (Asia/Almaty)</th>
                <th>Хозяева</th>
                <th>Гости</th>
                <th>Судья</th>
                <th>Счёт</th>
                <th>Статус</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((m) => (
                <tr key={m._id}>
                  <td>{m.round}</td>
                  <td>{formatDateTime(m.scheduledAt)}</td>
                  <td>{m.homeTeamId.name}</td>
                  <td>{m.awayTeamId.name}</td>
                  <td>{m.refereeId?.displayName ?? 'не назначен'}</td>
                  <td>
                    <span className={m.homeScore === null ? 'muted' : 'score'}>
                      {scoreLabel(m.homeScore, m.awayScore)}
                    </span>
                  </td>
                  <td>
                    <span className={m.status === 'finished' ? 'badge badge-finished' : 'badge'}>
                      {m.status === 'finished' ? 'сыгран' : 'ожидается'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {canSchedule && <ScheduleForm tournament={tournament} onChanged={onChanged} />}
    </section>
  );
}
