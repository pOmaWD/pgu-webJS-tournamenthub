import assert from 'node:assert/strict';
import { createServer, Server } from 'node:http';
import { after, before, describe, it } from 'node:test';
import { io, Socket } from 'socket.io-client';
import { CacheService } from '../src/common/cache.service';
import { standingsKey } from '../src/tournaments/tournaments.service';
import {
  CallResult,
  client,
  createTestApp,
  createUser,
  PASSWORD,
  resetDatabase,
  TestApp,
} from './helpers';

type Call = ReturnType<typeof client>;

let env: TestApp;
let call: Call;
let fakeReport: Server;
const ids: Record<string, string> = {};
const tokens: Record<string, string> = {};
let counter = 0;

async function login(email: string) {
  const res = await call('POST', '/api/v1/auth/login', { body: { email, password: PASSWORD } });
  assert.equal(res.status, 200);
  return res.body.accessToken as string;
}

interface Built {
  id: string;
  matches: any[];
}

async function buildTournament(
  options: { teamNames?: string[]; schedule?: boolean; maxTeams?: number } = {},
): Promise<Built> {
  counter += 1;
  const created = await call('POST', '/api/v1/tournaments', {
    token: tokens.organizer,
    body: { name: `Турнир ${counter}`, maxTeams: options.maxTeams ?? 4 },
  });
  assert.equal(created.status, 201);
  const id = created.body._id as string;
  const names = options.teamNames ?? ['Alpha', 'Beta', 'Gamma', 'Delta'];
  for (let i = 0; i < names.length; i++) {
    const team = await call('POST', `/api/v1/tournaments/${id}/teams`, {
      token: tokens.organizer,
      body: { name: names[i], captainEmail: `captain${i + 1}@test.kz` },
    });
    assert.equal(team.status, 201);
  }
  if (options.schedule === false) return { id, matches: [] };
  const scheduled = await call('POST', `/api/v1/tournaments/${id}/schedule`, {
    token: tokens.organizer,
    body: { refereeIds: [ids.referee1, ids.referee2] },
  });
  assert.equal(scheduled.status, 201);
  return { id, matches: scheduled.body };
}

function tokenFor(match: any) {
  return match.refereeId._id === ids.referee1 ? tokens.referee1 : tokens.referee2;
}

function enter(match: any, homeScore: number, awayScore: number) {
  return call('POST', `/api/v1/matches/${match._id}/result`, {
    token: tokenFor(match),
    body: { homeScore, awayScore },
  });
}

function totalPoints(rows: any[]) {
  return rows.reduce((sum, r) => sum + r.points, 0);
}

function waitFor(socket: Socket, event: string, timeoutMs = 5000) {
  return new Promise<any>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`нет события ${event}`)), timeoutMs);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

function connect(token?: string) {
  const socket = io(env.baseUrl, {
    auth: token ? { token } : {},
    transports: ['websocket'],
    reconnection: false,
  });
  return new Promise<Socket>((resolve) => socket.on('connect', () => resolve(socket)));
}

function join(socket: Socket, tournamentId: string) {
  return socket.timeout(5000).emitWithAck('tournament.join', { tournamentId });
}

let fakeReportKeyOk = true;

before(async () => {
  fakeReport = createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      if (req.headers['x-internal-key'] !== 'test-internal-key') {
        fakeReportKeyOk = false;
        res.writeHead(401).end('{}');
        return;
      }
      const facts = JSON.parse(raw).facts as { group: string; value: number }[];
      const groups = new Map<string, { count: number; total: number }>();
      for (const f of facts) {
        const g = groups.get(f.group) ?? { count: 0, total: 0 };
        g.count += 1;
        g.total += f.value;
        groups.set(f.group, g);
      }
      const items = [...groups].map(([group, g]) => ({
        group,
        count: g.count,
        total: g.total,
        average: g.total / g.count,
      }));
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ items }));
    });
  });
  await new Promise<void>((resolve) => fakeReport.listen(0, '127.0.0.1', resolve));
  const reportPort = (fakeReport.address() as { port: number }).port;

  env = await createTestApp({ REPORT_SERVICE_URL: `http://127.0.0.1:${reportPort}` });
  call = client(env.baseUrl);
  await resetDatabase(env.app);
  const accounts: [string, string, string][] = [
    ['organizer', 'organizer@test.kz', 'organizer'],
    ['organizer2', 'organizer2@test.kz', 'organizer'],
    ['referee1', 'referee1@test.kz', 'referee'],
    ['referee2', 'referee2@test.kz', 'referee'],
    ['captain1', 'captain1@test.kz', 'captain'],
    ['captain2', 'captain2@test.kz', 'captain'],
    ['captain3', 'captain3@test.kz', 'captain'],
    ['captain4', 'captain4@test.kz', 'captain'],
    ['captain5', 'captain5@test.kz', 'captain'],
    ['outsider', 'outsider@test.kz', 'captain'],
  ];
  for (const [name, email, role] of accounts) {
    const user = await createUser(env.app, name, email, role);
    ids[name] = user.id;
    tokens[name] = await login(email);
  }
});

after(async () => {
  await env.app.close();
  fakeReport.closeAllConnections();
  fakeReport.close();
});

void describe('главный процесс', () => {
  void it('результат, таблица, исправление без двойного начисления и история', async () => {
    const t = await buildTournament();
    const [m1, m2] = t.matches;

    const entered = await enter(m1, 2, 1);
    assert.equal(entered.status, 201);
    assert.equal(entered.body.status, 'finished');

    let standings = (await call('GET', `/api/v1/tournaments/${t.id}/standings`, { token: tokens.captain1 })).body;
    const home = standings.find((r: any) => r.teamId === m1.homeTeamId._id);
    assert.equal(home.points, 3);
    assert.equal(home.place, 1);
    assert.equal(totalPoints(standings), 3);

    const corrected = await call('PATCH', `/api/v1/matches/${m1._id}/result`, {
      token: tokenFor(m1),
      body: { homeScore: 0, awayScore: 3, reason: 'ошибка в протоколе', version: entered.body.version },
    });
    assert.equal(corrected.status, 200);

    standings = (await call('GET', `/api/v1/tournaments/${t.id}/standings`, { token: tokens.captain1 })).body;
    const away = standings.find((r: any) => r.teamId === m1.awayTeamId._id);
    assert.equal(standings.find((r: any) => r.teamId === m1.homeTeamId._id).points, 0);
    assert.equal(away.points, 3);
    assert.equal(totalPoints(standings), 3);

    const history = await call('GET', `/api/v1/matches/${m1._id}/history`, { token: tokens.captain1 });
    assert.deepEqual(history.body.map((h: any) => h.type), ['entered', 'corrected']);
    assert.equal(history.body[1].oldHomeScore, 2);
    assert.equal(history.body[1].newHomeScore, 0);

    const second = await enter(m2, 1, 1);
    assert.equal(second.status, 201);
    const matches = (await call('GET', `/api/v1/tournaments/${t.id}/matches`, { token: tokens.organizer })).body;
    assert.equal(matches.filter((m: any) => m.status === 'finished').length, 2);
  });
});

void describe('доступ', () => {
  void it('роль, владелец и членство проверяются на сервере', async () => {
    const t = await buildTournament();
    const m = t.matches[0];
    const other = t.matches.find((x: any) => x.refereeId._id !== m.refereeId._id);

    const forbidden = await call('POST', '/api/v1/tournaments', {
      token: tokens.captain1,
      body: { name: 'Турнир капитана', maxTeams: 4 },
    });
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.body.error.code, 'FORBIDDEN');

    const anonymous = await call('GET', '/api/v1/tournaments');
    assert.equal(anonymous.status, 401);

    const foreignReferee = await call('POST', `/api/v1/matches/${m._id}/result`, {
      token: tokenFor(other),
      body: { homeScore: 1, awayScore: 0 },
    });
    assert.equal(foreignReferee.status, 404);

    const organizerEnters = await call('POST', `/api/v1/matches/${m._id}/result`, {
      token: tokens.organizer,
      body: { homeScore: 1, awayScore: 0 },
    });
    assert.equal(organizerEnters.status, 403);

    const foreignOrganizer = await call('POST', `/api/v1/tournaments/${t.id}/teams`, {
      token: tokens.organizer2,
      body: { name: 'Чужая', captainEmail: 'captain5@test.kz' },
    });
    assert.equal(foreignOrganizer.status, 404);

    const teams = (await call('GET', `/api/v1/tournaments/${t.id}/teams`, { token: tokens.captain1 })).body;
    const foreignPlayer = await call('POST', `/api/v1/teams/${teams[0]._id}/players`, {
      token: tokens.outsider,
      body: { name: 'Чужой игрок', number: 9 },
    });
    assert.equal(foreignPlayer.status, 404);

    const draft = await buildTournament({ schedule: false, teamNames: ['Один', 'Два'] });
    const hidden = await call('GET', `/api/v1/tournaments/${draft.id}`, { token: tokens.outsider });
    assert.equal(hidden.status, 404);
    const visible = await call('GET', `/api/v1/tournaments/${draft.id}`, { token: tokens.organizer });
    assert.equal(visible.status, 200);

    const unchanged = (await call('GET', `/api/v1/tournaments/${t.id}/standings`, { token: tokens.organizer })).body;
    assert.equal(totalPoints(unchanged), 0);
  });
});

void describe('валидация', () => {
  void it('неверный ввод даёт ошибку поля и не создаёт запись', async () => {
    const before = (await call('GET', '/api/v1/tournaments?limit=100', { token: tokens.organizer })).body.total;
    const res = await call('POST', '/api/v1/tournaments', {
      token: tokens.organizer,
      body: { name: 'ab', maxTeams: 3, extra: true },
    });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    assert.ok(res.body.error.fields.name);
    assert.ok(res.body.error.fields.maxTeams);
    assert.ok(res.body.error.fields.extra);
    const after = (await call('GET', '/api/v1/tournaments?limit=100', { token: tokens.organizer })).body.total;
    assert.equal(after, before);

    const registration = await call('POST', '/api/v1/auth/register', {
      body: { displayName: 'Новый', email: 'short@test.kz', password: '123456789' },
    });
    assert.equal(registration.status, 400);
    assert.ok(registration.body.error.fields.password);

    const badId = await call('GET', '/api/v1/tournaments/not-an-id', { token: tokens.organizer });
    assert.equal(badId.status, 404);
  });
});

void describe('конфликты состояния', () => {
  void it('повторный результат, устаревшая версия, дубликат команды и повторное расписание дают 409', async () => {
    const t = await buildTournament();
    const m = t.matches[0];
    const entered = await enter(m, 1, 0);
    assert.equal(entered.status, 201);

    const again = await enter(m, 5, 5);
    assert.equal(again.status, 409);

    const stale = await call('PATCH', `/api/v1/matches/${m._id}/result`, {
      token: tokenFor(m),
      body: { homeScore: 2, awayScore: 2, reason: 'проверка версии', version: entered.body.version + 5 },
    });
    assert.equal(stale.status, 409);
    const current = (await call('GET', `/api/v1/tournaments/${t.id}/matches`, { token: tokens.organizer })).body.find(
      (x: any) => x._id === m._id,
    );
    assert.equal(current.homeScore, 1);
    assert.equal(current.awayScore, 0);

    const rescheduled = await call('POST', `/api/v1/tournaments/${t.id}/schedule`, {
      token: tokens.organizer,
      body: { refereeIds: [ids.referee1] },
    });
    assert.equal(rescheduled.status, 409);

    const draft = await buildTournament({ schedule: false, teamNames: ['Один', 'Два'] });
    const duplicate = await call('POST', `/api/v1/tournaments/${draft.id}/teams`, {
      token: tokens.organizer,
      body: { name: 'Один', captainEmail: 'captain3@test.kz' },
    });
    assert.equal(duplicate.status, 409);

    const tooFew = await call('POST', `/api/v1/tournaments/${draft.id}/schedule`, {
      token: tokens.organizer,
      body: { refereeIds: [ids.referee1] },
    });
    assert.equal(tooFew.status, 409);
    const stillDraft = await call('GET', `/api/v1/tournaments/${draft.id}`, { token: tokens.organizer });
    assert.equal(stillDraft.body.status, 'draft');
    const noMatches = await call('GET', `/api/v1/tournaments/${draft.id}/matches`, { token: tokens.organizer });
    assert.equal(noMatches.body.length, 0);
  });
});

void describe('конкурирующие команды', () => {
  void it('два одновременных исправления и два допуска на последнее место дают один успех', async () => {
    const t = await buildTournament();
    const m = t.matches[0];
    const entered = await enter(m, 1, 0);

    const send = (home: number, away: number) =>
      call('PATCH', `/api/v1/matches/${m._id}/result`, {
        token: tokenFor(m),
        body: { homeScore: home, awayScore: away, reason: 'гонка исправлений', version: entered.body.version },
      });
    const results = await Promise.all([send(2, 2), send(3, 0)]);
    assert.deepEqual(results.map((r) => r.status).sort((a, b) => a - b), [200, 409]);
    const winner = results.find((r) => r.status === 200) as CallResult;

    const history = (await call('GET', `/api/v1/matches/${m._id}/history`, { token: tokens.organizer })).body;
    assert.equal(history.filter((h: any) => h.type === 'corrected').length, 1);
    const stored = (await call('GET', `/api/v1/tournaments/${t.id}/matches`, { token: tokens.organizer })).body.find(
      (x: any) => x._id === m._id,
    );
    assert.equal(stored.homeScore, winner.body.homeScore);
    assert.equal(stored.awayScore, winner.body.awayScore);
    assert.equal(stored.version, entered.body.version + 1);
    const standings = (await call('GET', `/api/v1/tournaments/${t.id}/standings`, { token: tokens.organizer })).body;
    assert.ok([2, 3].includes(totalPoints(standings)));

    const draft = await buildTournament({ schedule: false, teamNames: ['Один', 'Два', 'Три'] });
    const add = (name: string, email: string) =>
      call('POST', `/api/v1/tournaments/${draft.id}/teams`, {
        token: tokens.organizer,
        body: { name, captainEmail: email },
      });
    const adds = await Promise.all([add('Четыре', 'captain4@test.kz'), add('Пять', 'captain5@test.kz')]);
    assert.deepEqual(adds.map((r) => r.status).sort((a, b) => a - b), [201, 409]);
    const teams = (await call('GET', `/api/v1/tournaments/${draft.id}/teams`, { token: tokens.organizer })).body;
    assert.equal(teams.length, 4);
  });
});

void describe('выгрузка CSV и кеш', () => {
  void it('поток CSV экранирует формулы, проверяет доступ до ответа', async () => {
    const t = await buildTournament({ teamNames: ['=SUM(1+1)', 'Beta', 'Gamma', 'Delta'] });
    await enter(t.matches[0], 2, 1);

    const res = await call('GET', `/api/v1/reports/export.csv?tournamentId=${t.id}`, { token: tokens.organizer });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /^text\/csv/);
    assert.ok(res.text.startsWith('﻿round,home_team,away_team,status,home_score,away_score,referee,scheduled_at_utc'));
    const lines = res.text.trim().split('\r\n');
    assert.equal(lines.length, 7);
    assert.ok(res.text.includes("'=SUM(1+1)"));
    assert.ok(!res.text.includes(',=SUM'));

    const foreign = await call('GET', `/api/v1/reports/export.csv?tournamentId=${t.id}`, { token: tokens.organizer2 });
    assert.equal(foreign.status, 404);
    assert.equal(foreign.headers.get('content-type')?.startsWith('text/csv'), false);
    const captain = await call('GET', `/api/v1/reports/export.csv?tournamentId=${t.id}`, { token: tokens.captain1 });
    assert.equal(captain.status, 403);
    const invalid = await call('GET', '/api/v1/reports/export.csv?tournamentId=zzz', { token: tokens.organizer });
    assert.equal(invalid.status, 400);
  });

  void it('кеш таблицы очищается после исправления и не отдаёт старые очки', async () => {
    const cache = env.app.get(CacheService);
    const t = await buildTournament();
    const m = t.matches[0];
    const entered = await enter(m, 1, 0);

    const first = (await call('GET', `/api/v1/tournaments/${t.id}/standings`, { token: tokens.organizer })).body;
    assert.ok(cache.get(standingsKey(t.id)));
    const second = (await call('GET', `/api/v1/tournaments/${t.id}/standings`, { token: tokens.organizer })).body;
    assert.deepEqual(second, first);

    const corrected = await call('PATCH', `/api/v1/matches/${m._id}/result`, {
      token: tokenFor(m),
      body: { homeScore: 0, awayScore: 4, reason: 'новый счёт', version: entered.body.version },
    });
    assert.equal(corrected.status, 200);
    const fresh = (await call('GET', `/api/v1/tournaments/${t.id}/standings`, { token: tokens.organizer })).body;
    assert.equal(fresh.find((r: any) => r.teamId === m.awayTeamId._id).points, 3);
    assert.equal(fresh.find((r: any) => r.teamId === m.homeTeamId._id).points, 0);
    assert.ok(cache.size <= 100);
  });
});

void describe('GraphQL и сервис отчётов', () => {
  void it('две Query используют тот же доступ и ограничения', async () => {
    const t = await buildTournament();
    await enter(t.matches[0], 3, 1);

    const list = await call('POST', '/graphql', {
      token: tokens.captain1,
      body: { query: '{ tournaments(page: 1, limit: 5) { total page items { id name status maxTeams } } }' },
    });
    assert.equal(list.status, 200);
    assert.ok(list.body.data.tournaments.items.length >= 1);

    const standings = await call('POST', '/graphql', {
      token: tokens.captain1,
      body: {
        query: `{ tournamentStandings(id: "${t.id}") { place teamName points goalsFor goalsAgainst goalDiff } }`,
      },
    });
    const rows = standings.body.data.tournamentStandings;
    assert.equal(rows.length, 4);
    assert.equal(rows[0].points, 3);
    assert.equal(rows[0].goalDiff, 2);
    assert.equal(totalPoints(rows), 3);

    const anonymous = await call('POST', '/graphql', {
      body: { query: '{ tournaments { total } }' },
    });
    assert.equal(anonymous.status, 401);

    const draft = await buildTournament({ schedule: false, teamNames: ['Один', 'Два'] });
    const hidden = await call('POST', '/graphql', {
      token: tokens.outsider,
      body: { query: `{ tournamentStandings(id: "${draft.id}") { place } }` },
    });
    assert.equal(hidden.body.errors[0].extensions.code, 'NOT_FOUND');

    const tooMany = await call('POST', '/graphql', {
      token: tokens.captain1,
      body: { query: '{ tournaments(page: 1, limit: 1000) { total } }' },
    });
    assert.equal(tooMany.body.errors[0].extensions.code, 'BAD_REQUEST');

    const deep = await call('POST', '/graphql', {
      token: tokens.captain1,
      body: {
        query:
          '{ tournaments { items { ... on Tournament { ... on Tournament { id } } } } }',
      },
    });
    assert.equal(deep.body.errors[0].extensions.code, 'QUERY_TOO_DEEP');
  });

  void it('при остановленном сервисе отчёт даёт 503, остальные операции работают', async () => {
    const t = await buildTournament();
    await enter(t.matches[0], 2, 1);
    await enter(t.matches[1], 0, 0);

    const ok = await call('GET', `/api/v1/tournaments/${t.id}/report/summary`, { token: tokens.captain1 });
    assert.equal(ok.status, 200);
    assert.equal(fakeReportKeyOk, true);
    assert.deepEqual(ok.body.items, [{ group: 'Тур 1', count: 2, total: 3, average: 1.5 }]);

    fakeReport.closeAllConnections();
    await new Promise<void>((resolve) => fakeReport.close(() => resolve()));

    const down = await call('GET', `/api/v1/tournaments/${t.id}/report/summary`, { token: tokens.captain1 });
    assert.equal(down.status, 503);
    assert.equal(down.body.error.code, 'REPORT_SERVICE_UNAVAILABLE');

    const standings = await call('GET', `/api/v1/tournaments/${t.id}/standings`, { token: tokens.captain1 });
    assert.equal(standings.status, 200);
    const local = await call('GET', `/api/v1/tournaments/${t.id}/report`, { token: tokens.captain1 });
    assert.equal(local.status, 200);
    assert.deepEqual(local.body, [{ round: 1, matches: 2, goals: 3, averageGoals: 1.5 }]);
  });
});

void describe('Socket.IO', () => {
  void it('два окна получают события после сохранения, чужой черновик закрыт', async () => {
    const t = await buildTournament();
    const draft = await buildTournament({ schedule: false, teamNames: ['Один', 'Два'] });

    const anonymous = io(env.baseUrl, { transports: ['websocket'], reconnection: false });
    await new Promise<void>((resolve) => anonymous.on('disconnect', () => resolve()));
    anonymous.close();

    const windowA = await connect(tokens.organizer);
    const windowB = await connect(tokens.captain1);
    const windowC = await connect(tokens.outsider);
    try {
      assert.deepEqual(await join(windowA, t.id), { ok: true });
      assert.deepEqual(await join(windowB, t.id), { ok: true });
      assert.deepEqual(await join(windowB, draft.id), { ok: true });
      const denied = await join(windowC, draft.id);
      assert.deepEqual(denied, { ok: false, code: 'NOT_FOUND' });

      const changedA = waitFor(windowA, 'match.result.changed');
      const changedB = waitFor(windowB, 'match.result.changed');
      const standingsB = waitFor(windowB, 'standings.changed');
      const entered = await enter(t.matches[0], 2, 0);
      assert.equal(entered.status, 201);

      const [a, b, s] = await Promise.all([changedA, changedB, standingsB]);
      assert.equal(a.matchId, t.matches[0]._id);
      assert.equal(b.type, 'entered');
      assert.equal(b.homeScore, 2);
      assert.equal(s.tournamentId, t.id);
      assert.equal(totalPoints(s.standings), 3);
      assert.equal(JSON.stringify(s).includes('email'), false);
    } finally {
      windowA.close();
      windowB.close();
      windowC.close();
    }
  });
});
