'use client';

import { FormEvent, useCallback, useState } from 'react';
import ActionError from '@/components/ActionError';
import RequireAuth from '@/components/RequireAuth';
import StateView from '@/components/StateView';
import { api } from '@/lib/api';
import { useAction } from '@/lib/use-action';
import { useResource } from '@/lib/use-resource';
import type { Page, Sport } from '@/lib/types';

interface Node {
  sport: Sport;
  depth: number;
}

function flatten(sports: Sport[]): Node[] {
  const byParent = new Map<string | null, Sport[]>();
  for (const s of sports) {
    const list = byParent.get(s.parentId) ?? [];
    list.push(s);
    byParent.set(s.parentId, list);
  }
  const result: Node[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const s of byParent.get(parent) ?? []) {
      result.push({ sport: s, depth });
      walk(s._id, depth + 1);
    }
  };
  walk(null, 0);
  return result;
}

function SportRow({ node, onChanged }: { node: Node; onChanged: () => void }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(node.sport.name);
  const save = useAction();
  const remove = useAction();

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    const ok = await save.run(async () => {
      await api(`/sports/${node.sport._id}`, {
        method: 'PATCH',
        body: { name, version: node.sport.version },
      });
    });
    if (ok) {
      setEditing(false);
      onChanged();
    }
  }

  async function handleRemove() {
    if (!window.confirm(`Удалить вид спорта «${node.sport.name}»?`)) return;
    const ok = await remove.run(async () => {
      await api(`/sports/${node.sport._id}`, { method: 'DELETE' });
    });
    if (ok) onChanged();
  }

  return (
    <tr>
      <td style={{ paddingLeft: `${10 + node.depth * 24}px` }}>
        {editing ? (
          <form className="inline-form" onSubmit={handleSave} noValidate>
            <label htmlFor={`sport-${node.sport._id}`} className="sr-only">
              Название вида спорта
            </label>
            <input
              id={`sport-${node.sport._id}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(save.fields.name)}
            />
            <button type="submit" disabled={save.submitting}>
              Сохранить
            </button>
            <button type="button" className="secondary" onClick={() => setEditing(false)}>
              Отмена
            </button>
            {save.fields.name && <span className="field-error">{save.fields.name}</span>}
            <ActionError error={save.error} conflict={save.conflict} onRefresh={onChanged} />
          </form>
        ) : (
          node.sport.name
        )}
      </td>
      <td>
        {!editing && (
          <div className="inline-form">
            <button type="button" className="secondary" onClick={() => setEditing(true)}>
              Переименовать
            </button>
            <button type="button" className="danger" onClick={handleRemove} disabled={remove.submitting}>
              Удалить
            </button>
          </div>
        )}
        <ActionError error={remove.error} />
      </td>
    </tr>
  );
}

function SportsContent() {
  const load = useCallback(() => api<Page<Sport>>('/sports?limit=100'), []);
  const sports = useResource(load);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const add = useAction();

  async function handleAdd(event: FormEvent) {
    event.preventDefault();
    const ok = await add.run(async () => {
      await api('/sports', {
        method: 'POST',
        body: { name, ...(parentId ? { parentId } : {}) },
      });
    });
    if (ok) {
      setName('');
      setParentId('');
      sports.refresh();
    }
  }

  const nodes = flatten(sports.data?.items ?? []);

  return (
    <div className="stack">
      <h1>Виды спорта</h1>
      <StateView
        status={sports.status}
        error={sports.error}
        empty={nodes.length === 0}
        emptyText="Справочник пуст. Добавьте первый вид спорта."
        onRetry={sports.reload}
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Название</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              {nodes.map((node) => (
                <SportRow
                  key={`${node.sport._id}-${node.sport.version}`}
                  node={node}
                  onChanged={sports.refresh}
                />
              ))}
            </tbody>
          </table>
        </div>
      </StateView>

      <form className="card form" onSubmit={handleAdd} noValidate>
        <h2>Добавить вид спорта</h2>
        <ActionError error={add.error} conflict={add.conflict} onRefresh={sports.refresh} />
        <label htmlFor="sport-name">Название (2-60 символов)</label>
        <input
          id="sport-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-invalid={Boolean(add.fields.name)}
          required
        />
        {add.fields.name && <span className="field-error">{add.fields.name}</span>}
        <label htmlFor="sport-parent">Родительский вид спорта</label>
        <select id="sport-parent" value={parentId} onChange={(e) => setParentId(e.target.value)}>
          <option value="">Нет (корневой)</option>
          {nodes.map((n) => (
            <option key={n.sport._id} value={n.sport._id}>
              {`${'— '.repeat(n.depth)}${n.sport.name}`}
            </option>
          ))}
        </select>
        {add.fields.parentId && <span className="field-error">{add.fields.parentId}</span>}
        <button type="submit" disabled={add.submitting}>
          {add.submitting ? 'Добавляем...' : 'Добавить'}
        </button>
      </form>
    </div>
  );
}

export default function SportsPage() {
  return (
    <RequireAuth roles={['organizer']}>
      <SportsContent />
    </RequireAuth>
  );
}
