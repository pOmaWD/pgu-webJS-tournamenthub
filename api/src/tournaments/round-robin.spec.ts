import { buildRoundRobin } from './round-robin';

const key = (a: number, b: number) => [a, b].sort((x, y) => x - y).join('-');

describe('buildRoundRobin', () => {
  it.each([4, 5, 6, 7, 8])('для %i команд каждая пара встречается ровно один раз', (n) => {
    const ids = Array.from({ length: n }, (_, i) => i);
    const pairs = buildRoundRobin(ids);
    expect(pairs).toHaveLength((n * (n - 1)) / 2);
    expect(new Set(pairs.map((p) => key(p.home, p.away))).size).toBe(pairs.length);
    expect(pairs.every((p) => p.home !== p.away)).toBe(true);
  });

  it('команда играет не больше одного матча за тур', () => {
    const pairs = buildRoundRobin([0, 1, 2, 3, 4, 5]);
    const byRound = new Map<number, number[]>();
    for (const p of pairs) {
      byRound.set(p.round, [...(byRound.get(p.round) ?? []), p.home, p.away]);
    }
    for (const teams of byRound.values()) {
      expect(new Set(teams).size).toBe(teams.length);
    }
  });

  it('для четырёх команд получается три тура по два матча', () => {
    const pairs = buildRoundRobin([0, 1, 2, 3]);
    expect(Math.max(...pairs.map((p) => p.round))).toBe(3);
    expect(pairs.filter((p) => p.round === 1)).toHaveLength(2);
  });
});
