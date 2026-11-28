import { performance } from 'node:perf_hooks';
import { CacheService } from '../src/common/cache.service';
import { client, createTestApp, createUser, resetDatabase } from '../test/helpers';

const REPEATS = 30;

async function main() {
  const { app, baseUrl } = await createTestApp();
  const call = client(baseUrl);
  const cache = app.get(CacheService);
  await resetDatabase(app);

  await createUser(app, 'Организатор', 'organizer@test.kz', 'organizer');
  const referee = await createUser(app, 'Судья', 'referee@test.kz', 'referee');
  for (let i = 1; i <= 8; i++) {
    await createUser(app, `Капитан ${i}`, `captain${i}@test.kz`, 'captain');
  }
  const login = async (email: string) =>
    (await call('POST', '/api/v1/auth/login', { body: { email, password: 'Password12345' } })).body
      .accessToken as string;
  const orgToken = await login('organizer@test.kz');
  const refToken = await login('referee@test.kz');

  const created = await call('POST', '/api/v1/tournaments', {
    token: orgToken,
    body: { name: 'Замер кеша', maxTeams: 8 },
  });
  const id = created.body._id as string;
  for (let i = 1; i <= 8; i++) {
    await call('POST', `/api/v1/tournaments/${id}/teams`, {
      token: orgToken,
      body: { name: `Команда ${i}`, captainEmail: `captain${i}@test.kz` },
    });
  }
  const scheduled = await call('POST', `/api/v1/tournaments/${id}/schedule`, {
    token: orgToken,
    body: { refereeIds: [referee.id] },
  });
  for (const m of scheduled.body.slice(0, 20)) {
    await call('POST', `/api/v1/matches/${m._id}/result`, {
      token: refToken,
      body: { homeScore: 2, awayScore: 1 },
    });
  }

  async function timed() {
    const start = performance.now();
    const res = await call('GET', `/api/v1/tournaments/${id}/standings`, { token: orgToken });
    return { ms: performance.now() - start, body: res.body };
  }
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

  const cold: number[] = [];
  for (let i = 0; i < REPEATS; i++) {
    cache.clear();
    cold.push((await timed()).ms);
  }
  cache.clear();
  await timed();
  const warm: number[] = [];
  for (let i = 0; i < REPEATS; i++) warm.push((await timed()).ms);

  const before = (await timed()).body;
  const m = scheduled.body[0];
  const current = await call('GET', `/api/v1/tournaments/${id}/matches`, { token: orgToken });
  const version = current.body.find((x: { _id: string }) => x._id === m._id).version;
  await call('PATCH', `/api/v1/matches/${m._id}/result`, {
    token: refToken,
    body: { homeScore: 0, awayScore: 5, reason: 'проверка сброса кеша', version },
  });
  const after = (await timed()).body;
  const points = (rows: { points: number }[]) => rows.reduce((s, r) => s + r.points, 0);

  console.log(
    JSON.stringify(
      {
        repeats: REPEATS,
        coldMeanMs: Number(mean(cold).toFixed(2)),
        warmMeanMs: Number(mean(warm).toFixed(2)),
        pointsBeforeCorrection: points(before),
        pointsAfterCorrection: points(after),
        leaderBefore: before[0].teamName,
        leaderAfter: after[0].teamName,
        cacheSize: cache.size,
      },
      null,
      2,
    ),
  );
  await app.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
