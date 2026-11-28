import * as dotenv from 'dotenv';
import mongoose from 'mongoose';

const COLLECTIONS = [
  'users',
  'sports',
  'tournaments',
  'teams',
  'players',
  'matches',
  'matchhistories',
];

async function main() {
  dotenv.config({ quiet: true });
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Задайте MONGODB_URI');
  await mongoose.connect(uri);
  const db = mongoose.connection.db;
  if (!db) throw new Error('Нет соединения с базой');
  const output: Record<string, unknown[]> = {};
  for (const name of COLLECTIONS) {
    const docs = await db
      .collection(name)
      .find({}, { projection: { passwordHash: 0 } })
      .sort({ _id: 1 })
      .limit(2)
      .toArray();
    output[name] = docs;
  }
  console.log(JSON.stringify(output, null, 2));
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
