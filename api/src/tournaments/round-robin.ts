export interface RoundRobinPair<T> {
  round: number;
  home: T;
  away: T;
}

export function buildRoundRobin<T>(ids: T[]): RoundRobinPair<T>[] {
  const list: (T | null)[] = [...ids];
  if (list.length % 2 === 1) list.push(null);
  const n = list.length;
  const result: RoundRobinPair<T>[] = [];
  for (let round = 1; round < n; round++) {
    for (let i = 0; i < n / 2; i++) {
      const home = list[i];
      const away = list[n - 1 - i];
      if (home !== null && away !== null) result.push({ round, home, away });
    }
    list.splice(1, 0, list.pop() as T | null);
  }
  return result;
}
