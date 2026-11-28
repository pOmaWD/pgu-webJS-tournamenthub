'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import ActionError from '@/components/ActionError';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';
import type { Team, Tournament } from '@/lib/types';

interface Props {
  tournament: Tournament;
  teams: Team[];
  isOwner: boolean;
  onChanged: () => void;
}

export default function TeamsPanel({ tournament, teams, isOwner, onChanged }: Props) {
  const [name, setName] = useState('');
  const [captainEmail, setCaptainEmail] = useState('');
  const add = useAction();
  const remove = useAction();
  const isDraft = tournament.status === 'draft';
  const canAdd = isOwner && isDraft && teams.length < tournament.settings.maxTeams;

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const ok = await add.run(async () => {
      await api(`/tournaments/${tournament._id}/teams`, {
        method: 'POST',
        body: { name, captainEmail },
      });
    });
    if (ok) {
      setName('');
      setCaptainEmail('');
      onChanged();
    }
  }

  async function handleRemove(team: Team) {
    if (!window.confirm(`Удалить команду «${team.name}» вместе с её составом?`)) return;
    const ok = await remove.run(async () => {
      await api(`/tournaments/${tournament._id}/teams/${team._id}`, { method: 'DELETE' });
    });
    if (ok) onChanged();
  }

  return (
    <section className="card stack" aria-labelledby="teams-title">
      <h2 id="teams-title">
        Команды ({teams.length} из {tournament.settings.maxTeams})
      </h2>
      {teams.length === 0 ? (
        <p className="muted">Команды ещё не допущены.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Команда</th>
                <th>Капитан</th>
                <th>Состав</th>
                {isOwner && isDraft && <th>Действие</th>}
              </tr>
            </thead>
            <tbody>
              {teams.map((team) => (
                <tr key={team._id}>
                  <td>{team.name}</td>
                  <td>{team.captainId.displayName}</td>
                  <td>
                    <Link href={`/teams/${team._id}`}>Открыть состав</Link>
                  </td>
                  {isOwner && isDraft && (
                    <td>
                      <button type="button" className="danger" onClick={() => handleRemove(team)}>
                        Удалить
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ActionError error={remove.error} conflict={remove.conflict} onRefresh={onChanged} />

      {canAdd && (
        <form className="form" onSubmit={handleAdd} noValidate>
          <h3>Допустить команду</h3>
          <ActionError error={add.error} conflict={add.conflict} onRefresh={onChanged} />
          <label htmlFor="team-name">Название команды (2-60 символов)</label>
          <input
            id="team-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(add.fields.name)}
            required
          />
          {add.fields.name && <span className="field-error">{add.fields.name}</span>}
          <label htmlFor="captain-email">Email капитана (зарегистрированный пользователь)</label>
          <input
            id="captain-email"
            type="email"
            value={captainEmail}
            onChange={(e) => setCaptainEmail(e.target.value)}
            aria-invalid={Boolean(add.fields.captainEmail)}
            required
          />
          {add.fields.captainEmail && (
            <span className="field-error">{add.fields.captainEmail}</span>
          )}
          <button type="submit" disabled={add.submitting}>
            {add.submitting ? 'Добавляем...' : 'Допустить команду'}
          </button>
        </form>
      )}
    </section>
  );
}
