import mongoose from 'mongoose';

const invoiceSchema = new mongoose.Schema({
  pgId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PG',
    required: [true, 'PG workspace ID is required'],
    index: true
  },
  period: String,
  paymentKeys: { type: [String], default: undefined, select: false },
  payments: [{ paise: Number, date: Date, actor: mongoose.Schema.Types.ObjectId,
    reference: String, mode: String, requestId: String }],
  paidPaise: { type: Number, default: 0 },
  voidedBy: mongoose.Schema.Types.ObjectId,
  voidedAt: Date,
  invoiceNumber: { 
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
  month: { 
    type: String, 
    required: [true, 'Billing month is required'],
    trim: true,
    index: true 
  },
  year: {
    type: Number,
    default: () => new Date().getFullYear()
  },
  baseRent: { 
    type: Number, 
    required: [true, 'Base rent is required'],
    min: [0, 'Base rent cannot be negative'] 
  },
  electricityCharge: { 
    type: Number, 
    default: 0,
    min: [0, 'Electricity charge cannot be negative'] 
  },
  maintenanceFee: { 
    type: Number, 
    default: 0,
    min: [0, 'Maintenance fee cannot be negative'] 
  },
  messFee: { 
    type: Number, 
    default: 0,
    min: [0, 'Mess fee cannot be negative'] 
  },
  lateFee: { 
    type: Number, 
    default: 0,
    min: [0, 'Late fee cannot be negative'] 
  },
  discount: { 
    type: Number, 
    default: 0,
    min: [0, 'Discount cannot be negative'] 
  },
  totalAmount: { 
    type: Number, 
    required: [true, 'Total amount is required'],
    min: [0, 'Total amount cannot be negative'] 
  },
  amountPaid: {
    type: Number,
    default: 0,
    min: [0, 'Amount paid cannot be negative']
  },
  status: { 
    type: String, 
    enum: ['pending', 'paid', 'partially_paid', 'overdue', 'cancelled', 'payment_under_review'], 
    default: 'pending',
    index: true 
  },
  dueDate: { 
    type: Date, 
    required: [true, 'Due date is required'],
    index: true 
  },
  paidDate: { 
    type: Date, 
    default: null 
  },
  paymentMode: { 
    type: String, 
    enum: ['UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Card', 'Other', 'Pending'],
    default: 'Pending' 
  },
  transactionId: {
    type: String,
    default: '',
    trim: true
  },
  paymentProof: {
    screenshotUrl: {
      type: String,
      default: ''
    },
    transactionId: {
      type: String,
      default: '',
      trim: true
    },
    paymentMode: {
      type: String,
      enum: ['UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Card', 'Other', 'Pending'],
      default: 'Pending'
    },
    amountPaid: {
      type: Number,
      default: 0
    },
    notes: {
      type: String,
      default: '',
      trim: true
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    submittedAt: {
      type: Date,
      default: null
    },
    status: {
      type: String,
      enum: ['none', 'pending', 'approved', 'rejected'],
      default: 'none',
      index: true
    },
    rejectionReason: {
      type: String,
      default: '',
      trim: true
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    reviewedAt: {
      type: Date,
      default: null
    }
  },
  notes: {
    type: String,
    default: '',
    trim: true
  }
}, { timestamps: true, optimisticConcurrency: true });
// Reserve all credited references in the same atomic write as the ledger.
export function paymentKeys(invoice) {
  const entries = invoice.payments?.length ? invoice.payments :
    invoice.amountPaid || invoice.paidPaise || invoice.status === 'paid'
      ? [{ reference: invoice.transactionId, mode: invoice.paymentMode }] : [];
  return entries.filter(p => p.mode !== 'Cash' && p.reference?.trim())
    .map(p => p.reference.trim().toUpperCase());
}

invoiceSchema.pre('validate', function() {
  const keys = paymentKeys(this);
  if (new Set(keys).size !== keys.length) this.invalidate('payments', 'Payment already recorded.');
  this.paymentKeys = keys.length ? keys : undefined;
});
invoiceSchema.index({ pgId: 1, paymentKeys: 1 }, {
  unique: true, partialFilterExpression: { paymentKeys: { $type: 'string' } }
});
invoiceSchema.index({ tenantId: 1, period: 1 }, {
  unique: true, partialFilterExpression: { period: { $type: 'string' }, status: { $in: ['pending','overdue','paid','partially_paid','payment_under_review'] } }
});
invoiceSchema.index({ pgId: 1, tenantId: 1, dueDate: -1 });
invoiceSchema.index({ pgId: 1, status: 1, dueDate: 1 });
invoiceSchema.index({ pgId: 1, period: 1, status: 1 });

invoiceSchema.set('toJSON', { transform(_doc, row) {
  delete row.paymentKeys;
  if (row.status === 'pending' && row.dueDate < new Date()) row.status = 'overdue';
  return row;
} });

invoiceSchema.pre('save', function() {
  // Always enforce server-side calculation
  const calculated = (this.baseRent || 0) + 
                     (this.electricityCharge || 0) + 
                     (this.maintenanceFee || 0) + 
                     (this.messFee || 0) + 
                     (this.lateFee || 0) - 
                     (this.discount || 0);
  this.totalAmount = Math.max(0, Math.round(calculated * 100) / 100);

  // Keep year aligned with billing period when available
  if (this.period && /^\d{4}-\d{2}$/.test(this.period)) {
    this.year = Number(this.period.slice(0, 4));
  }

  // Auto-generate invoice number if missing
  if (!this.invoiceNumber) {
    this.invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
  }
});

export default mongoose.models.Invoice || mongoose.model('Invoice', invoiceSchema);

