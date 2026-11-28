import { getModelToken } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { Match, MatchDocument } from '../src/tournaments/schemas/match.schema';
import {
  HistoryType,
  MatchHistory,
  MatchHistoryDocument,
} from '../src/tournaments/schemas/match-history.schema';
import { Team, TeamDocument } from '../src/tournaments/schemas/team.schema';
import {
  Tournament,
  TournamentDocument,
} from '../src/tournaments/schemas/tournament.schema';
import { client, createTestApp, createUser, resetDatabase } from '../test/helpers';

async function main() {
  const { app, baseUrl } = await createTestApp();
  const call = client(baseUrl);
  await resetDatabase(app);

  await createUser(app, 'Организатор', 'organizer@test.kz', 'organizer');
  const referee = await createUser(app, 'Судья', 'referee@test.kz', 'referee');
  for (let i = 1; i <= 6; i++) {
    await createUser(app, `Капитан ${i}`, `captain${i}@test.kz`, 'captain');
  }
  const login = async (email: string) =>
    (await call('POST', '/api/v1/auth/login', { body: { email, password: 'Password12345' } })).body
      .accessToken as string;
  const orgToken = await login('organizer@test.kz');
  const refToken = await login('referee@test.kz');

  const matchModel = app.get<Model<MatchDocument>>(getModelToken(Match.name));
  const historyModel = app.get<Model<MatchHistoryDocument>>(getModelToken(MatchHistory.name));
  const teamModel = app.get<Model<TeamDocument>>(getModelToken(Team.name));
  const tournamentModel = app.get<Model<TournamentDocument>>(getModelToken(Tournament.name));

  async function build(teamCount: number, schedule: boolean) {
    const t = await call('POST', '/api/v1/tournaments', {
      token: orgToken,
      body: { name: `Эксперимент ${Date.now()}`, maxTeams: 4 },
    });
    const id = t.body._id as string;
    for (let i = 1; i <= teamCount; i++) {
      await call('POST', `/api/v1/tournaments/${id}/teams`, {
        token: orgToken,
        body: { name: `Команда ${i}`, captainEmail: `captain${i}@test.kz` },
      });
    }
    if (schedule) {
      await call('POST', `/api/v1/tournaments/${id}/schedule`, {
        token: orgToken,
        body: { refereeIds: [referee.id] },
      });
    }
    return id;
  }

  const report: Record<string, unknown> = {};

  const t1 = await build(4, true);
  const m1 = await matchModel.findOne({ tournamentId: t1 }).lean();
  const entered = await call('POST', `/api/v1/matches/${String(m1?._id)}/result`, {
    token: refToken,
    body: { homeScore: 1, awayScore: 0 },
  });
  const correct = (home: number, away: number) =>
    call('PATCH', `/api/v1/matches/${String(m1?._id)}/result`, {
      token: refToken,
      body: { homeScore: home, awayScore: away, reason: 'эксперимент', version: entered.body.version },
    });
  const corrections = await Promise.all([correct(2, 2), correct(3, 0)]);
  const m1After = await matchModel.findById(m1?._id).lean();
  report['1. два одновременных исправления одной версии'] = {
    httpStatuses: corrections.map((r) => r.status).sort((a, b) => a - b),
    correctedHistoryRecords: await historyModel.countDocuments({ matchId: m1?._id, type: HistoryType.CORRECTED }),
    finalScore: `${m1After?.homeScore}:${m1After?.awayScore}`,
    versionBefore: entered.body.version,
    versionAfter: m1After?.version,
  };

  const t2 = await build(4, true);
  const m2 = await matchModel.findOne({ tournamentId: t2 }).lean();
  const enter = (home: number, away: number) =>
    call('POST', `/api/v1/matches/${String(m2?._id)}/result`, {
      token: refToken,
      body: { homeScore: home, awayScore: away },
    });
  const entries = await Promise.all([enter(1, 0), enter(0, 5)]);
  const standings2 = (await call('GET', `/api/v1/tournaments/${t2}/standings`, { token: orgToken })).body;
  report['2. два одновременных внесения результата'] = {
    httpStatuses: entries.map((r) => r.status).sort((a, b) => a - b),
    enteredHistoryRecords: await historyModel.countDocuments({ matchId: m2?._id, type: HistoryType.ENTERED }),
    totalPointsInTable: standings2.reduce((s: number, r: { points: number }) => s + r.points, 0),
  };

  const t3 = await build(3, false);
  const add = (n: number) =>
    call('POST', `/api/v1/tournaments/${t3}/teams`, {
      token: orgToken,
      body: { name: `Последняя ${n}`, captainEmail: `captain${n + 3}@test.kz` },
    });
  const adds = await Promise.all([add(1), add(2)]);
  report['3. два допуска команды на последнее место'] = {
    httpStatuses: adds.map((r) => r.status).sort((a, b) => a - b),
    teamsInDatabase: await teamModel.countDocuments({ tournamentId: t3 }),
    maxTeams: 4,
  };

  const t4 = await build(4, true);
  const ms = await matchModel.find({ tournamentId: t4 }).sort({ round: 1, _id: 1 }).lean();
  for (const m of ms.slice(0, ms.length - 1)) {
    await call('POST', `/api/v1/matches/${String(m._id)}/result`, {
      token: refToken,
      body: { homeScore: 1, awayScore: 1 },
    });
  }
  const last = ms[ms.length - 1];
  const lastEntered = await call('POST', `/api/v1/matches/${String(last._id)}/result`, {
    token: refToken,
    body: { homeScore: 2, awayScore: 0 },
  });
  const finishing = call('POST', `/api/v1/tournaments/${t4}/finish`, { token: orgToken });
  const correcting = call('PATCH', `/api/v1/matches/${String(last._id)}/result`, {
    token: refToken,
    body: { homeScore: 0, awayScore: 2, reason: 'гонка с завершением', version: lastEntered.body.version },
  });
  const [finishRes, correctRes] = await Promise.all([finishing, correcting]);
  const finalTournament = await tournamentModel.findById(t4).lean();
  const correctedRecords = await historyModel.find({ matchId: last._id, type: HistoryType.CORRECTED }).lean();
  report['4. завершение турнира и исправление одновременно'] = {
    finishStatus: finishRes.status,
    correctionStatus: correctRes.status,
    tournamentStatus: finalTournament?.status,
    correctedRecords: correctedRecords.length,
    correctionAfterFinish:
      finalTournament?.status === 'finished' &&
      correctedRecords.some((h) => (h as unknown as { createdAt: Date }).createdAt > (finalTournament as unknown as { updatedAt: Date }).updatedAt),
  };

  console.log(JSON.stringify(report, null, 2));
  await app.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
