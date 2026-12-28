import mongoose from 'mongoose';

const bedSchema = new mongoose.Schema({
  bedNumber: { type: String, required: true, trim: true },
  isOccupied: { type: Boolean, default: false },
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { _id: false });

const roomSchema = new mongoose.Schema({
  pgId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PG',
    required: [true, 'PG workspace ID is required'],
    index: true
  },
  roomNumber: { 
    type: String, 
    required: [true, 'Room number is required'], 
    trim: true,
    uppercase: true 
  },
  floor: { 
    type: Number, 
    required: [true, 'Floor number is required'],
    min: [0, 'Floor number cannot be negative'] 
  },
  type: { 
    type: String, 
    enum: {
      values: ['single', 'double', 'triple', 'dormitory'],
      message: '{VALUE} is not a valid room type'
    }, 
    required: [true, 'Room type is required'] 
  },
  capacity: { 
    type: Number, 
    required: [true, 'Room capacity is required'],
    min: [1, 'Capacity must be at least 1'] 
  },
  occupiedBeds: { 
    type: Number, 
    default: 0,
    min: [0, 'Occupied beds cannot be negative']
  },
  rent: { 
    type: Number, 
    required: [true, 'Monthly rent is required'],
    min: [0, 'Rent cannot be negative'] 
  },
  status: { 
    type: String, 
    enum: ['available', 'occupied', 'maintenance'], 
    default: 'available',
    index: true 
  },
  amenities: [{ type: String, trim: true }],
  beds: [bedSchema],
  tenants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
}, { 
  optimisticConcurrency: true, timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Compound unique room number scoped to each PG
roomSchema.index({ pgId: 1, roomNumber: 1 }, { unique: true });
roomSchema.index({ pgId: 1, floor: 1, roomNumber: 1 });

// Virtual available beds
roomSchema.virtual('availableBeds').get(function() {
  return Math.max(0, this.capacity - (this.occupiedBeds || 0));
});

// Single source of truth: synchronize occupiedBeds and status strictly from beds subdocument
roomSchema.pre('save', function() {
  if (this.beds && Array.isArray(this.beds) && this.beds.length > 0) {
    const occupied = this.beds.filter(b => b.isOccupied && b.tenantId);
    this.occupiedBeds = occupied.length;
    this.tenants = occupied.map(b => b.tenantId);
  }

  // Data corruption guard: Abort if occupied beds exceed room capacity
  if (this.occupiedBeds > this.capacity) {
    throw new Error(`Data Corruption Error: Room ${this.roomNumber} has ${this.occupiedBeds} occupied beds, which exceeds capacity of ${this.capacity}.`);
  }

  // Clear semantics: maintenance is manual; available vs occupied is calculated automatically
  if (this.status !== 'maintenance') {
    if (this.occupiedBeds >= this.capacity) {
      this.status = 'occupied';
    } else {
      this.status = 'available';
    }
  }

});

export default mongoose.models.Room || mongoose.model('Room', roomSchema);
