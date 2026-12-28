import mongoose from 'mongoose';
import { config } from './src/config/env.js';
import { reconcile } from './src/utils/reconcile.js';

try {
  if (!config.mongoUri) throw new Error();
  await mongoose.connect(config.mongoUri,{ autoIndex:false,autoCreate:false,serverSelectionTimeoutMS:5000 });
  const flags = await reconcile(mongoose.connection.db);
  console.table(flags);
  if (Object.values(flags).some(Boolean)) process.exitCode=2;
} catch {
  console.error('Read-only reconciliation failed. Verify MongoDB connectivity and permissions.');
  process.exitCode=1;
} finally {
  await mongoose.disconnect();
}
