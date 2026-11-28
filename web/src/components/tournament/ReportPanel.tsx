'use client';

import { useState } from 'react';
import ActionError from '@/components/ActionError';
import { api, downloadFile } from '@/lib/api';
import { useAction } from '@/lib/use-action';
import type { ReportRow, SummaryRow, Tournament } from '@/lib/types';

interface Props {
  tournament: Tournament;
  report: ReportRow[];
  isOwner: boolean;
}

export default function ReportPanel({ tournament, report, isOwner }: Props) {
  const [summary, setSummary] = useState<SummaryRow[] | null>(null);
  const load = useAction();
  const csv = useAction();

  const totalMatches = report.reduce((s, r) => s + r.matches, 0);
  const totalGoals = report.reduce((s, r) => s + r.goals, 0);
  const totalAverage = totalMatches === 0 ? 0 : Math.round((totalGoals / totalMatches) * 100) / 100;

  async function handleSummary() {
    setSummary(null);
    await load.run(async () => {
      const result = await api<{ items: SummaryRow[] }>(
        `/tournaments/${tournament._id}/report/summary`,
      );
      setSummary(result.items);
    });
  }

  async function handleCsv() {
    await csv.run(async () => {
      await downloadFile(
        `/reports/export.csv?tournamentId=${tournament._id}`,
        `tournament-${tournament._id}.csv`,
      );
    });
  }

  return (
    <section className="card stack" aria-labelledby="report-title">
      <h2 id="report-title">Результативность по турам</h2>
      {report.length === 0 ? (
        <p className="muted">Сыгранных матчей пока нет, отчёт пуст.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Тур</th>
                <th>Матчей сыграно</th>
                <th>Голов всего</th>
                <th>Среднее голов за матч</th>
              </tr>
            </thead>
            <tbody>
              {report.map((r) => (
                <tr key={r.round}>
                  <td>{r.round}</td>
                  <td>{r.matches}</td>
                  <td>{r.goals}</td>
                  <td>{r.averageGoals}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th>Итого</th>
                <th>{totalMatches}</th>
                <th>{totalGoals}</th>
                <th>{totalAverage}</th>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <div className="inline-form">
        <button type="button" className="secondary" onClick={handleSummary} disabled={load.submitting}>
          {load.submitting ? 'Запрашиваем...' : 'Сводка через сервис отчётов'}
        </button>
        {isOwner && (
          <button type="button" className="secondary" onClick={handleCsv} disabled={csv.submitting}>
            {csv.submitting ? 'Готовим файл...' : 'Скачать расписание и счета (CSV)'}
          </button>
        )}
      </div>
      <ActionError error={load.error} />
      <ActionError error={csv.error} />
      {summary && (
        <div className="table-wrap">
          <table>
            <caption>Ответ отдельного сервиса отчётов</caption>
            <thead>
              <tr>
                <th>Группа</th>
                <th>Матчей</th>
                <th>Голов всего</th>
                <th>Среднее</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((s) => (
                <tr key={s.group}>
                  <td>{s.group}</td>
                  <td>{s.count}</td>
                  <td>{s.total}</td>
                  <td>{s.average}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
