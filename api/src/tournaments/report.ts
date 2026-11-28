export interface RoundReportRow {
  round: number;
  matches: number;
  goals: number;
  averageGoals: number;
}

export function calculateRoundReport(
  matches: { round: number; homeScore: number; awayScore: number }[],
): RoundReportRow[] {
  const rounds = new Map<number, { matches: number; goals: number }>();
  for (const m of matches) {
    const entry = rounds.get(m.round) ?? { matches: 0, goals: 0 };
    entry.matches += 1;
    entry.goals += m.homeScore + m.awayScore;
    rounds.set(m.round, entry);
  }
  return [...rounds.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([round, e]) => ({
      round,
      matches: e.matches,
      goals: e.goals,
      averageGoals: Math.round((e.goals / e.matches) * 100) / 100,
    }));
}
