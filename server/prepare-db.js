import mongoose from 'mongoose';
import { config } from './src/config/env.js';
import { prepareTarget,verifyTarget } from './src/utils/readiness.js';
import { reconcile } from './src/utils/reconcile.js';
try {
  const apply=process.argv.includes('--apply');
  if (!process.env.PG_TARGET_DB || !config.mongoUri) throw new Error('EXPLICIT_TARGET_REQUIRED');
  await mongoose.connect(config.mongoUri,{autoCreate:false,autoIndex:false,serverSelectionTimeoutMS:6000});
  const db=mongoose.connection.db;
  if(db.databaseName!==process.env.PG_TARGET_DB) throw new Error('WRONG_DATABASE');
  if (apply) {
    await prepareTarget(db);
    await import('./server-models.js');
    for (const model of Object.values(mongoose.models)) await model.createIndexes();
  }
  await verifyTarget(db);
  const flags=await reconcile(db);
  console.table(flags);
  if (Object.values(flags).some(Boolean)) throw new Error('RECONCILIATION_REQUIRED');
  console.log('Database checks passed');
} catch(error) {
  console.error('Database checks failed',/^[A-Z_]+$/.test(error.message)?error.message:error.code || error.name);
  process.exitCode=1;
} finally { await mongoose.disconnect(); }
