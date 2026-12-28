import mongoose from 'mongoose';

const visitorSchema = new mongoose.Schema({
  pgId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PG',
    required: [true, 'PG workspace ID is required'],
    index: true
  },
  archivedAt: { type: Date, index: true },
  archivedBy: mongoose.Schema.Types.ObjectId,
  name: { 
    type: String, 
    required: [true, 'Visitor name is required'],
    trim: true 
  },
  phone: { 
    type: String, 
    required: [true, 'Visitor phone is required'],
    trim: true 
  },
  visitorType: { 
    type: String, 
    enum: ['Family', 'Friend', 'Delivery', 'Maintenance', 'Official', 'Other'], 
    default: 'Friend',
    index: true 
  },
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    index: true
  },
  tenantName: { 
    type: String, 
    required: [true, 'Host tenant name is required'],
    trim: true 
  },
  roomNumber: { 
    type: String, 
    required: [true, 'Room number is required'],
    trim: true 
  },
  purpose: { 
    type: String, 
    default: 'Casual Visit',
    trim: true 
  },
  vehicleNumber: { 
    type: String, 
    default: '',
    trim: true 
  },
  entryTime: { 
    type: Date, 
    default: Date.now,
    index: true 
  },
  exitTime: { 
    type: Date, 
    default: null 
  },
  status: { 
    type: String, 
    enum: ['inside', 'checked-out', 'expected'], 
    default: 'inside',
    index: true 
  },
  isLateNight: { 
    type: Boolean, 
    default: false 
  },
  expectedArrivalDate: {
    type: Date,
    default: null
  },
  loggedBy: { 
    type: String, 
    default: 'Security Guard',
    trim: true 
  }
}, { timestamps: true });

visitorSchema.pre(['find','findOne','countDocuments'],function() {
  this.where({archivedAt:null});
});
visitorSchema.pre('aggregate',function() {
  this.pipeline().unshift({$match:{archivedAt:null}});
});

visitorSchema.index({ pgId: 1, archivedAt: 1, status: 1, entryTime: -1 });
visitorSchema.index({ pgId: 1, tenantId: 1, entryTime: -1 });

export default mongoose.models.Visitor || mongoose.model('Visitor', visitorSchema);

