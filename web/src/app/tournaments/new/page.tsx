'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Page, Sport, Tournament } from '@/lib/types';

export default function NewTournamentPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [maxTeams, setMaxTeams] = useState('4');
  const [location, setLocation] = useState('');
  const [sportId, setSportId] = useState('');
  const [sports, setSports] = useState<Sport[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    api<Page<Sport>>('/sports?limit=100')
      .then((result) => setSports(result.items))
      .catch(() => setSports([]));
  }, [user]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setFields({});
    try {
      const created = await api<Tournament>('/tournaments', {
        method: 'POST',
        body: {
          name,
          description,
          maxTeams: Number(maxTeams),
          location,
          ...(sportId ? { sportId } : {}),
        },
      });
      router.push(`/tournaments/${created._id}`);
    } catch (e) {
      if (e instanceof ApiError) {
        setError(e.message);
        setFields(e.fields ?? {});
      } else {
        setError('Неизвестная ошибка');
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (!user) return <p className="card">Сначала войдите в систему.</p>;
  if (user.role !== 'organizer') {
    return <p className="alert">Создавать турниры может только организатор.</p>;
  }

  return (
    <form className="card form" onSubmit={handleSubmit} noValidate>
      <h1>Новый турнир</h1>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <label htmlFor="name">Название (3-120 символов)</label>
      <input
        id="name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-invalid={Boolean(fields.name)}
        required
      />
      {fields.name && <span className="field-error">{fields.name}</span>}

      <label htmlFor="description">Описание (до 4000 символов)</label>
      <textarea
        id="description"
        rows={4}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      {fields.description && <span className="field-error">{fields.description}</span>}

      <label htmlFor="maxTeams">Количество команд (4-8)</label>
      <select id="maxTeams" value={maxTeams} onChange={(e) => setMaxTeams(e.target.value)}>
        {[4, 5, 6, 7, 8].map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>

      <label htmlFor="sport">Вид спорта</label>
      <select id="sport" value={sportId} onChange={(e) => setSportId(e.target.value)}>
        <option value="">Не указан</option>
        {sports.map((s) => (
          <option key={s._id} value={s._id}>
            {s.name}
          </option>
        ))}
      </select>
      {fields.sportId && <span className="field-error">{fields.sportId}</span>}

      <label htmlFor="location">Место проведения</label>
      <input id="location" value={location} onChange={(e) => setLocation(e.target.value)} />
      {fields.location && <span className="field-error">{fields.location}</span>}

      <button type="submit" disabled={submitting}>
        {submitting ? 'Создаём...' : 'Создать турнир'}
      </button>
    </form>
  );
}
