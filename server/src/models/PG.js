import mongoose from 'mongoose';

const pgSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'PG name is required'],
    trim: true,
    minlength: [2, 'PG name must be at least 2 characters'],
    maxlength: [120, 'PG name cannot exceed 120 characters']
  },
  code: {
    type: String,
    required: [true, 'PG code is required'],
    unique: true,
    uppercase: true,
    trim: true,
    minlength: [3, 'PG code must be at least 3 characters'],
    maxlength: [20, 'PG code cannot exceed 20 characters'],
    match: [/^[A-Z0-9-]+$/, 'PG code may only contain letters, numbers, and hyphens']
  },
  address: {
    type: String,
    default: '',
    trim: true,
    maxlength: [300, 'Address cannot exceed 300 characters']
  },
  phone: {
    type: String,
    default: '',
    trim: true,
    maxlength: [30, 'Phone cannot exceed 30 characters']
  },
  email: {
    type: String,
    default: '',
    lowercase: true,
    trim: true,
    maxlength: [150, 'Email cannot exceed 150 characters']
  },
  ownerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  memberSeq: {
    type: Number,
    default: 0,
    min: 0
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true
  }
}, { timestamps: true });

export const normalizePgCode = (raw = '') =>
  String(raw)
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20);

export const buildPgCodeCandidate = (name = '', suffix = '') => {
  const letters = String(name)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 6) || 'PG';
  const base = `${letters}${suffix}`;
  return base.slice(0, 20);
};

export async function generateUniquePgCode(name, session = null) {
  const Model = mongoose.models.PG || mongoose.model('PG', pgSchema);
  for (let attempt = 0; attempt < 12; attempt++) {
    const num = attempt === 0
      ? String(Math.floor(10 + Math.random() * 89))
      : String(Math.floor(100 + Math.random() * 899));
    const candidate = buildPgCodeCandidate(name, num);
    const query = Model.exists({ code: candidate });
    if (session) query.session(session);
    const taken = await query;
    if (!taken) return candidate;
  }
  return `PG${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

/**
 * Atomically allocate a globally unique human-readable Member ID inside a PG
 * e.g. STAY01-A001 (admin), STAY01-S002 (staff), STAY01-T003 (tenant).
 */
export async function allocateMemberId(pgId, role = 'tenant', session = null) {
  const Model = mongoose.models.PG || mongoose.model('PG', pgSchema);
  const opts = { returnDocument: 'after', ...(session ? { session } : {}) };
  const pg = await Model.findByIdAndUpdate(pgId, { $inc: { memberSeq: 1 } }, opts);
  if (!pg) {
    throw new Error('PG workspace not found while allocating member ID');
  }
  const prefix = role === 'admin' ? 'A' : role === 'staff' ? 'S' : 'T';
  const seq = String(pg.memberSeq).padStart(3, '0');
  return `${pg.code}-${prefix}${seq}`;
}

export default mongoose.models.PG || mongoose.model('PG', pgSchema);
