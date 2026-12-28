import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  pgId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PG',
    required: [true, 'PG workspace ID is required'],
    index: true
  },
  pgCode: {
    type: String,
    default: '',
    uppercase: true,
    trim: true,
    index: true
  },
  memberId: {
    type: String,
    unique: true,
    sparse: true,
    uppercase: true,
    trim: true
  },
  name: { 
    type: String, 
    required: [true, 'Name is required'], 
    trim: true,
    minlength: [2, 'Name must be at least 2 characters long'],
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  email: { 
    type: String, 
    required: [true, 'Email is required'], 
    lowercase: true, 
    trim: true,
    match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address']
  },
  password: { 
    type: String, 
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters long'],
    select: false
  },
  passwordChangedAt: {
    type: Date,
    default: null
  },
  role: { 
    type: String, 
    enum: ['admin', 'staff', 'tenant'], 
    default: 'tenant',
    index: true
  },
  phone: { 
    type: String, 
    default: '',
    trim: true
  },
  avatar: { 
    type: String, 
    default: ''
  },
  roomId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Room', 
    default: null,
    index: true
  },
  roomNumber: { 
    type: String, 
    default: '' 
  },
  isActive: { 
    type: Boolean, 
    default: true 
  },
  mustChangePassword: {
    type: Boolean,
    default: false
  },
  emergencyContact: {
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    relation: { type: String, default: '' }
  }
}, { 
  timestamps: true,
  toJSON: {
    transform: function(doc, ret) {
      delete ret.password;
      return ret;
    }
  },
  toObject: {
    transform: function(doc, ret) {
      delete ret.password;
      return ret;
    }
  }
});

userSchema.index({ pgId: 1, email: 1 }, { unique: true });
userSchema.index({ email: 1, isActive: 1 });
userSchema.index({ pgId: 1, role: 1, isActive: 1 });

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  if (!this.isNew && !this.isModified('passwordChangedAt')) {
    this.passwordChangedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
  }
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

export default mongoose.models.User || mongoose.model('User', userSchema);
