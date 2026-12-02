import type { StandingRow } from '@/lib/types';

export default function StandingsPanel({ rows }: { rows: StandingRow[] }) {
  return (
    <section className="card stack" aria-labelledby="standings-title">
      <h2 id="standings-title">Турнирная таблица</h2>
      {rows.length === 0 ? (
        <p className="muted">В турнире пока нет команд.</p>
      ) : (
        <div className="table-wrap">
          <table className="standings">
            <thead>
              <tr>
                <th>Место</th>
                <th>Команда</th>
                <th title="Сыграно матчей">И</th>
                <th title="Победы">В</th>
                <th title="Ничьи">Н</th>
                <th title="Поражения">П</th>
                <th title="Забито (голы, очки, раунды)">Заб</th>
                <th title="Пропущено (голы, очки, раунды)">Проп</th>
                <th title="Разность забитых и пропущенных">Разность</th>
                <th title="Очки: победа 3, ничья 1, поражение 0">Очки</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.teamId}>
                  <td>{r.place}</td>
                  <td>{r.teamName}</td>
                  <td>{r.played}</td>
                  <td>{r.wins}</td>
                  <td>{r.draws}</td>
                  <td>{r.losses}</td>
                  <td>{r.goalsFor}</td>
                  <td>{r.goalsAgainst}</td>
                  <td>{r.goalDiff}</td>
                  <td>
                    <strong>{r.points}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted">При равных очках и разности мячей команды делят место.</p>
    </section>
  );
}
