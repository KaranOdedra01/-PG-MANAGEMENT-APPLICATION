import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import Outbox from '../models/Outbox.js';
import { supportsTransactions, isUnsupportedTransactionError } from './transaction.js';

export const OUTBOX_MAX_ATTEMPTS = 10;
const LEASE_DURATION_MS = 30_000;
const WORKER_INTERVAL_MS = 30_000;

let workerTimer = null;
let inFlightSweep = null;

function computeBackoffMs(attempts) {
  if (process.env.NODE_ENV === 'test') return 0;
  const baseMs = 15_000;
  return Math.min(baseMs * Math.pow(2, Math.max(0, attempts - 1)), 60 * 60 * 1000);
}

// Stable IDs make concurrent workers and retries safe after partial delivery.
async function deliver(job) {
  try {
    await Notification.bulkWrite(
      job.items.map((item) => ({
        updateOne: {
          filter: { _id: item._id },
          update: { $setOnInsert: item },
          upsert: true,
          timestamps: false,
        },
      })),
      { ordered: false }
    );
    await Outbox.deleteOne({ _id: job._id });
    return true;
  } catch (err) {
    const nextAttempts = (job.attempts || 0) + 1;
    const isDeadLetter = nextAttempts >= OUTBOX_MAX_ATTEMPTS;
    const reason = String(err?.code || err?.name || 'DELIVERY_ERROR').slice(0, 300);
    try {
      await Outbox.updateOne(
        { _id: job._id },
        {
          $set: {
            attempts: nextAttempts,
            status: isDeadLetter ? 'dead-letter' : 'pending',
            nextAttemptAt: new Date(Date.now() + computeBackoffMs(nextAttempts)),
            lockedUntil: null,
            lastError: reason,
          },
        }
      );
    } catch {
      // If DB itself is unavailable, leave job for the next sweep.
    }
    console.warn(
      isDeadLetter ? 'Notification delivery moved to dead-letter' : 'Notification delivery pending retry',
      job.id || String(job._id)
    );
    return false;
  }
}

export async function saveAndNotify(document, messages) {
  const pgId = document?.pgId || null;
  const items = messages.filter(Boolean).map((message) => new Notification({ pgId, ...message }).toObject());
  if (!items.length) return document.save();
  const now = new Date();
  for (const item of items) item.createdAt = item.updatedAt = now;
  const job = new Outbox({ items, status: 'pending', attempts: 0, nextAttemptAt: now });
  const useTx = await supportsTransactions();
  if (useTx) {
    try {
      await mongoose.connection.transaction(async (session) => {
        await document.save({ session });
        await job.save({ session });
      });
    } catch (error) {
      if (isUnsupportedTransactionError(error) && process.env.NODE_ENV !== 'production' && !process.env.VERCEL && !process.env.RENDER) {
        await document.save();
        await job.save();
      } else {
        throw error;
      }
    }
  } else {
    await document.save();
    await job.save();
  }
  await deliver(job);
  return document;
}

export async function retryPending({ limit = 10 } = {}) {
  const now = new Date();
  const leaseUntil = new Date(now.getTime() + LEASE_DURATION_MS);
  const processed = [];

  for (let i = 0; i < limit; i++) {
    const claimed = await Outbox.findOneAndUpdate(
      {
        status: 'pending',
        nextAttemptAt: { $lte: now },
        $or: [{ lockedUntil: null }, { lockedUntil: { $lt: now } }],
      },
      { $set: { lockedUntil: leaseUntil } },
      { sort: { nextAttemptAt: 1, _id: 1 }, returnDocument: 'after' }
    );
    if (!claimed) break;
    processed.push(await deliver(claimed));
  }

  return processed;
}

export function isOutboxWorkerRunning() {
  return workerTimer !== null;
}

export function triggerOutboxSweep() {
  if (inFlightSweep) return inFlightSweep;
  inFlightSweep = retryPending()
    .catch(() => console.warn('Notification queue unavailable'))
    .finally(() => {
      inFlightSweep = null;
    });
  return inFlightSweep;
}

export function startOutboxWorker(intervalMs = WORKER_INTERVAL_MS) {
  if (workerTimer) return workerTimer;
  workerTimer = setInterval(() => {
    triggerOutboxSweep();
  }, intervalMs);
  if (typeof workerTimer.unref === 'function') {
    workerTimer.unref();
  }
  return workerTimer;
}

export function stopOutboxWorker() {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
}
