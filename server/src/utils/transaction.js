import mongoose from 'mongoose';

const isProductionRuntime = () =>
  process.env.NODE_ENV === 'production' ||
  Boolean(process.env.VERCEL) ||
  process.env.VERCEL_ENV === 'production' ||
  Boolean(process.env.RENDER);

let cachedDb = null;
let cachedSupportsTx = null;
let warnedStandalone = false;

mongoose.connection.on('disconnected', () => {
  cachedDb = null;
  cachedSupportsTx = null;
});

/**
 * Checks whether the active MongoDB connection supports multi-document transactions.
 * Always returns true in production so deployments fail closed instead of losing atomicity.
 */
export const supportsTransactions = async () => {
  if (isProductionRuntime()) return true;
  const db = mongoose.connection.db;
  if (!db) return true;
  if (cachedDb === db && cachedSupportsTx !== null) return cachedSupportsTx;

  try {
    const hello = await db.command({ hello: 1 });
    const supported = Boolean(hello.setName || hello.msg === 'isdbgrid');
    cachedDb = db;
    cachedSupportsTx = supported;
    if (!supported && !warnedStandalone) {
      warnedStandalone = true;
      console.warn(
        '[StayDesk DB] Standalone MongoDB detected in development — running without multi-document transactions. ' +
        'Configure a replica set or MongoDB Atlas before deploying to production.'
      );
    }
    return supported;
  } catch {
    return true;
  }
};

export const isUnsupportedTransactionError = (error) => {
  if (!error) return false;
  const msg = String(error.message || '');
  return (
    error.code === 20 ||
    msg.includes('Transaction numbers are only allowed on a replica set member or mongos') ||
    msg.includes('Transactions are not supported by this deployment')
  );
};

/**
 * Execute a multi-document database operation within a verified MongoDB transaction.
 * Production deployments strictly require a Replica Set / Atlas cluster.
 * Local development against a standalone mongod falls back cleanly without a session.
 */
export const withTransaction = async (callback) => {
  if (!(await supportsTransactions())) {
    return await callback(null);
  }

  let session = null;
  try {
    session = await mongoose.startSession();
    session.startTransaction();

    const result = await callback(session);

    await session.commitTransaction();
    return result;
  } catch (error) {
    if (session && session.inTransaction()) {
      await session.abortTransaction();
    }

    if (isUnsupportedTransactionError(error)) {
      if (!isProductionRuntime()) {
        cachedDb = mongoose.connection.db || null;
        cachedSupportsTx = false;
        if (!warnedStandalone) {
          warnedStandalone = true;
          console.warn(
            '[StayDesk DB] Standalone MongoDB detected in development — retrying without transaction session.'
          );
        }
        return await callback(null);
      }
      const err = new Error(
        'Transaction Failed: MongoDB multi-document transactions require a Replica Set or MongoDB Atlas deployment. ' +
        'Standalone local MongoDB does not support ACID transaction sessions.'
      );
      err.statusCode = 500;
      throw err;
    }

    throw error;
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};
