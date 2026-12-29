import { atlasTransport } from './atlasTransport.js';
import mongoose from 'mongoose';
import { config } from './env.js';
import { verifyTarget } from '../utils/readiness.js';

let pending;
let ready;
mongoose.connection.on('disconnected', () => { ready = undefined; });

export async function connectDB() {
  if (pending) return pending;
  if (mongoose.connection.readyState === 1 && ready === mongoose.connection.db) return ready;
  pending = (async () => {
    if (!config.mongoUri) throw new Error('Missing MongoDB configuration');
    const production = config.nodeEnv === 'production' || Boolean(process.env.VERCEL);
    if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(config.mongoUri, {
        serverSelectionTimeoutMS: 6000,
        ...(process.env.VERCEL_ENV === 'production' ? atlasTransport(config.mongoUri) : {}),
        ...(production && {autoCreate:false,autoIndex:false})
      });
    }
    const db = mongoose.connection.db;
    if (production) await verifyTarget(db, { deep: false });
    ready = db;
    return db;
  })();
  try { return await pending; }
  finally { pending = undefined; }
}
