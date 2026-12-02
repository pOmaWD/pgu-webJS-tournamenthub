'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useState } from 'react';
import ActionError from '@/components/ActionError';
import RequireAuth from '@/components/RequireAuth';
import StateView from '@/components/StateView';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useAction } from '@/lib/use-action';
import { useResource } from '@/lib/use-resource';
import { statusLabels, type Player, type TeamDetail } from '@/lib/types';

function TeamContent({ id }: { id: string }) {
  const { user } = useAuth();
  const loadTeam = useCallback(() => api<TeamDetail>(`/teams/${id}`), [id]);
  const loadPlayers = useCallback(() => api<Player[]>(`/teams/${id}/players`), [id]);
  const team = useResource(loadTeam);
  const players = useResource(loadPlayers);
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const add = useAction();
  const remove = useAction();

  const isCaptain = Boolean(team.data && user && team.data.captainId._id === user.id);
  const open = team.data ? team.data.tournament.status !== 'finished' : false;

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const ok = await add.run(async () => {
      await api(`/teams/${id}/players`, {
        method: 'POST',
        body: { name, number: Number(number) },
      });
    });
    if (ok) {
      setName('');
      setNumber('');
      players.refresh();
    }
  }

  async function handleRemove(player: Player) {
    if (!window.confirm(`Убрать игрока «${player.name}» из состава?`)) return;
    const ok = await remove.run(async () => {
      await api(`/teams/${id}/players/${player._id}`, { method: 'DELETE' });
    });
    if (ok) players.refresh();
  }

  return (
    <StateView status={team.status} error={team.error} onRetry={team.reload}>
      {team.data && (
        <div className="stack">
          <section className="card stack">
            <h1>{team.data.name}</h1>
            <dl className="facts">
              <dt>Капитан</dt>
              <dd>{team.data.captainId.displayName}</dd>
              <dt>Турнир</dt>
              <dd>
                <Link href={`/tournaments/${team.data.tournament._id}`}>{team.data.tournament.name}</Link>{' '}
                ({statusLabels[team.data.tournament.status]})
              </dd>
            </dl>
          </section>

          <section className="card stack" aria-labelledby="roster-title">
            <h2 id="roster-title">Состав</h2>
            <StateView
              status={players.status}
              error={players.error}
              empty={players.data?.length === 0}
              emptyText="В составе пока нет игроков."
              onRetry={players.reload}
            >
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Номер</th>
                      <th>Игрок</th>
                      {isCaptain && open && <th>Действие</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {players.data?.map((p) => (
                      <tr key={p._id}>
                        <td>{p.number}</td>
                        <td>{p.name}</td>
                        {isCaptain && open && (
                          <td>
                            <button type="button" className="danger" onClick={() => handleRemove(p)}>
                              Убрать
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </StateView>
            <ActionError error={remove.error} conflict={remove.conflict} onRefresh={players.refresh} />

            {isCaptain && open && (
              <form className="form" onSubmit={handleAdd} noValidate>
                <h3>Добавить игрока</h3>
                <ActionError error={add.error} conflict={add.conflict} onRefresh={players.refresh} />
                <label htmlFor="player-name">Имя игрока (2-80 символов)</label>
                <input
                  id="player-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-invalid={Boolean(add.fields.name)}
                  required
                />
                {add.fields.name && <span className="field-error">{add.fields.name}</span>}
                <label htmlFor="player-number">Номер (1-99)</label>
                <input
                  id="player-number"
                  type="number"
                  min={1}
                  max={99}
                  step={1}
                  value={number}
                  onChange={(e) => setNumber(e.target.value)}
                  aria-invalid={Boolean(add.fields.number)}
                  required
                />
                {add.fields.number && <span className="field-error">{add.fields.number}</span>}
                <button type="submit" disabled={add.submitting}>
                  {add.submitting ? 'Добавляем...' : 'Добавить в состав'}
                </button>
              </form>
            )}
          </section>
        </div>
      )}
    </StateView>
  );
}

export default function TeamView({ id }: { id: string }) {
  return (
    <RequireAuth>
      <TeamContent id={id} />
    </RequireAuth>
  );
}
