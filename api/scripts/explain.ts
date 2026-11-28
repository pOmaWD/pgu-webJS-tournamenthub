import { getModelToken } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import type { Model } from 'mongoose';
import { Match, MatchDocument } from '../src/tournaments/schemas/match.schema';
import { createTestApp, resetDatabase } from '../test/helpers';

const INDEX_NAME = 'refereeId_1_tournamentId_1_round_1';
const TOURNAMENTS = 150;
const MATCHES_PER_TOURNAMENT = 10;
const REFEREES = 30;

function stages(plan: any): string[] {
  const names: string[] = [];
  let node = plan;
  while (node) {
    names.push(node.stage);
    node = node.inputStage;
  }
  return names;
}

async function main() {
  const { app } = await createTestApp();
  await resetDatabase(app);
  const matchModel = app.get<Model<MatchDocument>>(getModelToken(Match.name));
  const refereeIds = Array.from({ length: REFEREES }, () => new Types.ObjectId());

  const docs = [];
  for (let t = 0; t < TOURNAMENTS; t++) {
    const tournamentId = new Types.ObjectId();
    for (let i = 0; i < MATCHES_PER_TOURNAMENT; i++) {
      docs.push({
        tournamentId,
        round: (i % 5) + 1,
        homeTeamId: new Types.ObjectId(),
        awayTeamId: new Types.ObjectId(),
        pairKey: `${t}-${i}`,
        refereeId: refereeIds[(t * MATCHES_PER_TOURNAMENT + i) % REFEREES],
      });
    }
  }
  await matchModel.insertMany(docs);
  const total = await matchModel.countDocuments();

  const target = refereeIds[0];
  const filter = { refereeId: target };
  const sort = { tournamentId: 1, round: 1 } as const;

  async function explain() {
    const result: any = await matchModel.collection.find(filter).sort(sort).explain('executionStats');
    const stats = result.executionStats;
    return {
      stages: stages(result.queryPlanner.winningPlan).join(' <- '),
      nReturned: stats.nReturned,
      totalKeysExamined: stats.totalKeysExamined,
      totalDocsExamined: stats.totalDocsExamined,
      executionTimeMillis: stats.executionTimeMillis,
    };
  }

  await matchModel.collection.dropIndex(INDEX_NAME).catch(() => undefined);
  const without = await explain();
  await matchModel.collection.createIndex(
    { refereeId: 1, tournamentId: 1, round: 1 },
    { name: INDEX_NAME },
  );
  const withIndex = await explain();

  console.log(
    JSON.stringify(
      {
        collectionDocuments: total,
        query: 'find({ refereeId }).sort({ tournamentId: 1, round: 1 })',
        withoutIndex: without,
        withIndex,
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
