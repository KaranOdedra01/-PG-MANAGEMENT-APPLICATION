import mongoose from 'mongoose';

const outboxSchema = new mongoose.Schema({
  items: {
    type: [mongoose.Schema.Types.Mixed],
    default: [],
  },
  status: {
    type: String,
    enum: ['pending', 'dead-letter'],
    default: 'pending',
    index: true,
  },
  attempts: {
    type: Number,
    default: 0,
    min: 0,
  },
  nextAttemptAt: {
    type: Date,
    default: Date.now,
    index: true,
  },
  lockedUntil: {
    type: Date,
    default: null,
  },
  lastError: {
    type: String,
    default: '',
    maxlength: 300,
  },
}, { timestamps: true });

outboxSchema.index({ status: 1, nextAttemptAt: 1, lockedUntil: 1 });

export default mongoose.models.Outbox || mongoose.model('Outbox', outboxSchema);
