import mongoose from 'mongoose';

const expenseSchema = new mongoose.Schema({
  pgId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PG',
    required: [true, 'PG workspace ID is required'],
    index: true
  },
  category: { 
    type: String, 
    enum: {
      values: ['electricity', 'water', 'salary', 'maintenance', 'internet', 'groceries', 'cleaning', 'repairs', 'other'],
      message: '{VALUE} is not a valid expense category'
    }, 
    required: [true, 'Expense category is required'],
    index: true 
  },
  amount: { 
    type: Number, 
    required: [true, 'Expense amount is required'],
    min: [0, 'Expense amount cannot be negative'] 
  },
  description: { 
    type: String, 
    required: [true, 'Expense description is required'],
    trim: true 
  },
  date: { 
    type: Date, 
    default: Date.now,
    index: true 
  },
  paymentMode: { 
    type: String, 
    enum: ['Bank Transfer', 'UPI', 'Cash', 'Cheque', 'Card'], 
    default: 'Bank Transfer' 
  },
  receiptRef: { 
    type: String, 
    default: '',
    trim: true 
  },
  addedBy: { 
    type: String, 
    default: 'Admin',
    trim: true 
  }
}, { timestamps: true });

expenseSchema.index({ pgId: 1, date: -1, category: 1 });

export default mongoose.models.Expense || mongoose.model('Expense', expenseSchema);

