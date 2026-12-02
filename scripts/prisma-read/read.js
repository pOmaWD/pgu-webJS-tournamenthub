const path = require('node:path');
const assert = require('node:assert/strict');
require('dotenv').config({ path: path.join(__dirname, '..', '..', 'api', '.env'), quiet: true });
const { PrismaClient } = require('@prisma/client');
const mongoose = require('mongoose');

async function readWithPrisma() {
  const prisma = new PrismaClient();
  try {
    const rows = await prisma.sport.findMany({ orderBy: [{ name: 'asc' }, { id: 'asc' }] });
    return rows.map((row) => ({ id: row.id, name: row.name, parentId: row.parentId }));
  } finally {
    await prisma.$disconnect();
  }
}

async function readWithMongoose() {
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    const Sport = mongoose.model(
      'Sport',
      new mongoose.Schema({ name: String, parentId: mongoose.Schema.Types.ObjectId }, { strict: false }),
      'sports',
    );
    const docs = await Sport.find().sort({ name: 1, _id: 1 }).lean();
    return docs.map((doc) => ({
      id: doc._id.toString(),
      name: doc.name,
      parentId: doc.parentId ? doc.parentId.toString() : null,
    }));
  } finally {
    await mongoose.disconnect();
  }
}

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('Задайте MONGODB_URI');
  const [viaPrisma, viaMongoose] = await Promise.all([readWithPrisma(), readWithMongoose()]);
  console.log('Prisma  :', JSON.stringify(viaPrisma));
  console.log('Mongoose:', JSON.stringify(viaMongoose));
  assert.deepEqual(viaPrisma, viaMongoose);
  console.log(`Результаты совпали, видов спорта: ${viaPrisma.length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
