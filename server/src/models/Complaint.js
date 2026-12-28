import mongoose from 'mongoose';

const PRIORITY_RANK = { low: 1, medium: 2, high: 3, urgent: 4 };

const complaintSchema = new mongoose.Schema({
  pgId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PG',
    required: [true, 'PG workspace ID is required'],
    index: true
  },
  archivedAt: { type: Date, index: true },
  archivedBy: mongoose.Schema.Types.ObjectId,
  ticketNumber: { 
    type: String, 
    unique: true, 
    sparse: true 
  },
  tenantId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: [true, 'Tenant ID is required'],
    index: true 
  },
  tenantName: { 
    type: String, 
    required: [true, 'Tenant name is required'],
    trim: true 
  },
  roomNumber: { 
    type: String, 
    required: [true, 'Room number is required'],
    trim: true 
  },
  title: { 
    type: String, 
    required: [true, 'Complaint title is required'],
    trim: true 
  },
  description: { 
    type: String, 
    required: [true, 'Complaint description is required'],
    trim: true 
  },
  category: { 
    type: String, 
    enum: ['plumbing', 'electrical', 'cleaning', 'internet', 'security', 'carpentry', 'appliance', 'other'], 
    default: 'other',
    index: true 
  },
  priority: { 
    type: String, 
    enum: ['low', 'medium', 'high', 'urgent'], 
    default: 'medium',
    index: true 
  },
  priorityRank: {
    type: Number,
    default: 2,
    index: true
  },
  status: { 
    type: String, 
    enum: ['open', 'assigned', 'in-progress', 'waiting-for-parts', 'resolved', 'closed'], 
    default: 'open',
    index: true 
  },
  assignedStaffId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    index: true
  },
  assignedAt: { type: Date, default: null },
  resolvedAt: { type: Date, default: null },
  closedAt: { type: Date, default: null },
  resolutionNote: { type: String, default: '', trim: true },
  estimatedCost: { type: Number, default: 0, min: 0 },
  actualCost: { type: Number, default: 0, min: 0 },
  tenantConfirmed: { type: Boolean, default: false },
  attachments: [{ type: String }]
}, { 
  timestamps: true,
  optimisticConcurrency: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Authoritative virtual: staff name dynamically derived from referenced User
complaintSchema.virtual('assignedTo').get(function() {
  if (this.assignedStaffId && typeof this.assignedStaffId === 'object' && this.assignedStaffId.name) {
    return this.assignedStaffId.name;
  }
  return 'Unassigned';
});

complaintSchema.pre('save', function() {
  this.priorityRank = PRIORITY_RANK[this.priority] ?? 2;
  if (!this.ticketNumber) {
    this.ticketNumber = `TKT-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
  }
});

complaintSchema.pre(['find','findOne','countDocuments'],function() {
  this.where({archivedAt:null});
});
complaintSchema.pre('aggregate',function() {
  this.pipeline().unshift({$match:{archivedAt:null}});
});

complaintSchema.index({ pgId: 1, archivedAt: 1, status: 1, priorityRank: -1, createdAt: -1 });
complaintSchema.index({ pgId: 1, assignedStaffId: 1, status: 1, priorityRank: -1 });
complaintSchema.index({ pgId: 1, tenantId: 1, createdAt: -1 });

export default mongoose.models.Complaint || mongoose.model('Complaint', complaintSchema);
