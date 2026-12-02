import * as dotenv from 'dotenv';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import mongoose from 'mongoose';

const DEMO_TOURNAMENT = 'Первенство школ Павлодара по баскетболу';

async function main() {
  dotenv.config({ quiet: true });
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Задайте MONGODB_URI');
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  if (!db) throw new Error('Нет соединения с базой');

  const tournament = await db.collection('tournaments').findOne({ name: DEMO_TOURNAMENT });
  if (!tournament) throw new Error('Нет демо-турнира: выполните npm run seed');
  const tournamentId = tournament._id;
  const noSecrets = { projection: { passwordHash: 0 } };

  const users = await db
    .collection('users')
    .find({ email: { $in: ['organizer@test.kz', 'referee1@test.kz', 'captain1@test.kz'] } }, noSecrets)
    .sort({ email: 1 })
    .toArray();
  const sports = await db.collection('sports').find({}).sort({ _id: 1 }).limit(2).toArray();
  const teams = await db.collection('teams').find({ tournamentId }).sort({ _id: 1 }).limit(2).toArray();
  const players = await db
    .collection('players')
    .find({ teamId: teams[0]?._id })
    .sort({ number: 1 })
    .limit(2)
    .toArray();
  const matches = await db
    .collection('matches')
    .find({ tournamentId, status: 'finished' })
    .sort({ round: 1, _id: 1 })
    .limit(2)
    .toArray();
  const corrected = await db.collection('matchhistories').findOne({ tournamentId, type: 'corrected' });
  const entered = await db.collection('matchhistories').findOne({ tournamentId, type: 'entered' });

  const output = {
    users,
    sports,
    tournaments: [tournament],
    teams,
    players,
    matches,
    matchhistories: [entered, corrected].filter(Boolean),
  };
  const file = join(__dirname, '..', '..', 'docs', 'samples.json');
  await writeFile(file, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log('Сохранено:', file);
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
