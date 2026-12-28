import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import { loadBackup } from './server/backup-windows.js';
import { reconcile } from './server/src/utils/reconcile.js';

const mongoose = createRequire(new URL('./server/package.json', import.meta.url))('mongoose');
const backupPath = process.argv[2];

if (!backupPath) {
  console.error('Usage: node verify-backup.mjs <path-to-backup.dpapi>');
  process.exit(1);
}

const password = randomUUID();
let replica;
try {
  const { data } = loadBackup(backupPath);
  replica = await MongoMemoryReplSet.create({
    replSet: {
      count: 1,
      ip: '127.0.0.1',
      auth: {
        enable: true,
        customRootName: 'restore',
        customRootPwd: password,
        keyfileContent: randomUUID().replaceAll('-', ''),
      },
    },
  });
  const uri = replica.getUri('verification');
  if (!uri.startsWith('mongodb://127.0.0.1:')) throw new Error('NON_LOCAL_RESTORE_URI');
  await mongoose.connect(uri, {
    user: 'restore',
    pass: password,
    authSource: 'admin',
    autoIndex: false,
    autoCreate: false,
  });
  const db = mongoose.connection.db;
  for (const { name, documents, indexes } of data) {
    await db.createCollection(name);
    const c = db.collection(name);
    if (documents.length) {
      await c.insertMany(documents.map((bytes) => mongoose.mongo.BSON.deserialize(bytes, { promoteValues: false })));
    }
    for (const { key, v: _v, ns: _ns, ...options } of indexes) {
      if (options.name !== '_id_') await c.createIndex(key, options);
    }
    const rows = await c.find({}, { raw: true }).sort({ _id: 1 }).toArray();
    if (
      rows.length !== documents.length ||
      rows.some((row, i) => !row.equals(documents[i])) ||
      (await c.indexes()).length !== indexes.length
    ) {
      throw new Error('RESTORE_MISMATCH');
    }
  }
  const totalDocs = data.reduce((sum, item) => sum + item.documents.length, 0);
  console.log('Recovery verified:', data.length, 'collections,', totalDocs, 'documents');
  const flags = await reconcile(db);
  console.table(flags);
  if (Object.values(flags).some((count) => count > 0)) {
    console.error('Reconciliation failed: non-zero integrity flags detected in backup.');
    process.exitCode = 1;
  }
} catch (error) {
  console.error('Recovery verification failed:', error.message && /^[A-Z_]+/.test(error.message) ? error.message : error.code || error.name);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
  await replica?.stop();
}
