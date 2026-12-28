import mongoose from 'mongoose';

const pgSettingsSchema = new mongoose.Schema({
  pgId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PG',
    required: [true, 'PG workspace ID is required'],
    unique: true
  },
  hostelName: {
    type: String,
    default: 'StayDesk PG & Co-Living',
    trim: true
  },
  tagline: {
    type: String,
    default: '',
    trim: true
  },
  address: {
    type: String,
    default: '',
    trim: true
  },
  phone: {
    type: String,
    default: '',
    trim: true
  },
  email: {
    type: String,
    default: '',
    trim: true
  },
  upiId: {
    type: String,
    default: '',
    trim: true
  },
  upiName: {
    type: String,
    default: '',
    trim: true
  },
  lateFeePerDay: {
    type: Number,
    default: 0,
    min: 0
  },
  dueDayOfMonth: {
    type: Number,
    default: 5,
    min: 1,
    max: 28
  },
  gracePeriodDays: {
    type: Number,
    default: 0,
    min: 0,
    max: 30
  },
  defaultElectricityFee: {
    type: Number,
    default: 500,
    min: 0
  },
  defaultMaintenanceFee: {
    type: Number,
    default: 200,
    min: 0
  },
  gateOpeningTime: {
    type: String,
    default: '06:00'
  },
  gateClosingTime: {
    type: String,
    default: '22:30'
  },
  visitingHoursStart: {
    type: String,
    default: '10:00'
  },
  visitingHoursEnd: {
    type: String,
    default: '20:00'
  },
  silentHoursStart: {
    type: String,
    default: '23:00'
  },
  silentHoursEnd: {
    type: String,
    default: '06:00'
  },
  wifiSsid: {
    type: String,
    default: ''
  },
  wifiDetails: {
    type: String,
    default: ''
  },
  emergencyContacts: {
    ambulance: { type: String, default: '' },
    police: { type: String, default: '' },
    wardenPhone: { type: String, default: '' },
    nearestHospital: { type: String, default: '' }
  },
  generalRules: {
    type: [String],
    default: [
      'Main gate closes strictly at 10:30 PM.',
      'Visitors must register at the security gate and leave before 08:00 PM.',
      'Smoking, alcohol, and illegal substances are strictly prohibited.',
      'Maintain silence in corridors during silent hours (11:00 PM - 06:00 AM).',
      'Report any maintenance issues via the Complaints section immediately.'
    ]
  }
}, { timestamps: true, optimisticConcurrency: true });

// Helper to ensure per-PG settings document atomically
pgSettingsSchema.statics.getSettings = async function(pgId, defaults = {}) {
  if (!pgId) {
    throw new Error('pgId is required to load PGSettings');
  }
  return this.findOneAndUpdate(
    { pgId },
    { $setOnInsert: { pgId, ...defaults } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );
};

export default mongoose.models.PGSettings || mongoose.model('PGSettings', pgSettingsSchema);
