import { z } from 'zod';
import { isValidCalendarDate } from '../utils/billing.js';

// Reusable custom validators - Strict MongoDB ObjectId validation
const objectIdRegex = /^[0-9a-fA-F]{24}$/;
export const zObjectId = z.string().regex(objectIdRegex, 'Invalid MongoDB ObjectId format');
export const idParamsSchema = z.object({ id: zObjectId });

const timeStringRegex = /^(([01]\d|2[0-3]):[0-5]\d|(0?[1-9]|1[0-2]):[0-5]\d\s?[AP]M)$/i;
const safeImageOrHttpsRegex = /^(https:\/\/[^\s]+|data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+)$/i;

const finiteNumber = (schema = z.number()) =>
  z.preprocess((val) => {
    if (val === '' || val === null || val === undefined || typeof val === 'boolean') return val;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed === '') return NaN;
      return Number(trimmed);
    }
    return val;
  }, schema.finite());

// AUTH
const pgCodeRegex = /^[A-Za-z0-9-]{3,20}$/;

export const registerPgSchema = z.object({
  pgName: z.string().trim().min(2, 'PG name must be at least 2 characters').max(120),
  pgCode: z.string().trim().regex(pgCodeRegex, 'PG code must be 3-20 letters, numbers, or hyphens').optional().or(z.literal('')),
  address: z.string().trim().max(300).optional().default(''),
  name: z.string().trim().min(2, 'Owner name must be at least 2 characters').max(100),
  email: z.string().trim().email('Invalid email address').max(150),
  password: z.string().min(6, 'Password must be at least 6 characters').max(72, 'Password cannot exceed 72 characters'),
  phone: z.string().trim().max(25).optional().default('')
});

export const registerSchema = z.object({
  pgCode: z.string().trim().regex(pgCodeRegex, 'Enter a valid PG code (3-20 letters, numbers, or hyphens)'),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Invalid email address').max(150),
  password: z.string().min(6, 'Password must be at least 6 characters').max(72, 'Password cannot exceed 72 characters'),
  phone: z.string().trim().max(25).optional().default(''),
  emergencyContact: z.object({
    name: z.string().trim().max(100).optional().default(''),
    phone: z.string().trim().max(25).optional().default(''),
    relation: z.string().trim().max(50).optional().default('')
  }).optional()
});

export const loginSchema = z.object({
  email: z.string().trim().min(2, 'Email or Member ID is required').max(150).optional(),
  identifier: z.string().trim().min(2, 'Email or Member ID is required').max(150).optional(),
  pgCode: z.string().trim().regex(pgCodeRegex, 'Invalid PG code format').optional().or(z.literal('')),
  password: z.string().min(1, 'Password is required').max(72)
}).refine((data) => Boolean((data.identifier || data.email || '').trim()), {
  message: 'Email address or Member ID is required',
  path: ['email']
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(72),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(72, 'Password cannot exceed 72 characters')
}).refine((data) => data.newPassword !== data.currentPassword, {
  message: 'New password must be different from current password',
  path: ['newPassword']
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Invalid email address').max(150),
  password: z.string().min(6, 'Password must be at least 6 characters').max(72, 'Password cannot exceed 72 characters').optional(),
  role: z.enum(['admin', 'staff']),
  phone: z.string().trim().max(25).optional().default(''),
  emergencyContact: z.object({
    name: z.string().trim().max(100).optional().default(''),
    phone: z.string().trim().max(25).optional().default(''),
    relation: z.string().trim().max(50).optional().default('')
  }).optional()
});

export const updateStaffStatusSchema = z.object({
  isActive: z.boolean()
});

// ROOMS
export const createRoomSchema = z.object({
  roomNumber: z.string().trim().min(1, 'Room number is required').max(30),
  floor: finiteNumber(z.number().int('Floor must be a whole number').min(0, 'Floor must be 0 or higher').max(100)),
  type: z.enum(['single', 'double', 'triple', 'dormitory']),
  capacity: finiteNumber(z.number().int('Capacity must be a whole number').min(1, 'Capacity must be at least 1').max(50)),
  rent: finiteNumber(z.number().min(0, 'Rent cannot be negative').max(1_000_000)),
  amenities: z.array(z.string().trim().max(60)).max(30).optional().default([])
});

export const updateRoomSchema = z.object({
  roomNumber: z.string().trim().min(1).max(30).optional(),
  floor: finiteNumber(z.number().int().min(0).max(100)).optional(),
  type: z.enum(['single', 'double', 'triple', 'dormitory']).optional(),
  capacity: finiteNumber(z.number().int().min(1).max(50)).optional(),
  rent: finiteNumber(z.number().min(0).max(1_000_000)).optional(),
  status: z.enum(['available', 'occupied', 'maintenance']).optional(),
  amenities: z.array(z.string().trim().max(60)).max(30).optional()
});

export const toggleRoomStatusSchema = z.object({
  status: z.enum(['available', 'occupied', 'maintenance'])
});

// TENANTS
export const onboardTenantSchema = z.object({
  name: z.string().trim().min(2, 'Tenant name is required').max(100),
  email: z.string().trim().email('Invalid email address').max(150),
  phone: z.string().trim().min(5, 'Phone number is required').max(25),
  roomId: zObjectId,
  password: z.string().min(6, 'Password must be at least 6 characters').max(72).optional(),
  securityDeposit: finiteNumber(z.number().min(0).max(10_000_000)).optional().default(10000),
  idProofType: z.enum(['Aadhaar', 'Passport', 'Driving License', 'College ID', 'Voter ID', 'Other']).optional().default('Aadhaar'),
  idProofNumber: z.string().trim().max(60).optional().default(''),
  checkInDate: z.string().or(z.date()).optional(),
  emergencyContact: z.object({
    name: z.string().trim().max(100).optional().default(''),
    phone: z.string().trim().max(25).optional().default(''),
    relation: z.string().trim().max(50).optional().default('')
  }).optional()
});

export const updateTenantSchema = z.object({
  phone: z.string().trim().min(5).max(25).optional(),
  securityDeposit: finiteNumber(z.number().min(0).max(10_000_000)).optional(),
  idProofType: z.enum(['Aadhaar', 'Passport', 'Driving License', 'College ID', 'Voter ID', 'Other']).optional(),
  idProofNumber: z.string().trim().max(60).optional(),
  emergencyContact: z.object({
    name: z.string().trim().max(100).optional(),
    phone: z.string().trim().max(25).optional(),
    relation: z.string().trim().max(50).optional()
  }).optional(),
  status: z.enum(['notice-period']).optional()
});

// INVOICES
export const createInvoiceSchema = z.object({
  tenantId: zObjectId,
  month: z.string().trim().min(1, 'Month is required').max(40),
  baseRent: finiteNumber(z.number().min(0, 'Base rent cannot be negative').max(10_000_000)),
  electricityCharge: finiteNumber(z.number().min(0).max(1_000_000)).optional().default(0),
  maintenanceFee: finiteNumber(z.number().min(0).max(1_000_000)).optional().default(0),
  messFee: finiteNumber(z.number().min(0).max(1_000_000)).optional().default(0),
  lateFee: finiteNumber(z.number().min(0).max(1_000_000)).optional().default(0),
  discount: finiteNumber(z.number().min(0).max(10_000_000)).optional().default(0),
  dueDate: z.string().or(z.date())
});

export const generateMonthlyInvoicesSchema = z.object({
  month: z.string().trim().max(40).optional().default('Current Month'),
  electricityCharge: finiteNumber(z.number().min(0).max(1_000_000)).optional().default(500),
  maintenanceFee: finiteNumber(z.number().min(0).max(1_000_000)).optional().default(200),
  messFee: finiteNumber(z.number().min(0).max(1_000_000)).optional().default(0),
  dueDate: z.string().or(z.date()).optional()
});

export const recordPaymentSchema = z.object({
  paymentMode: z.enum(['UPI', 'Bank Transfer', 'Cash', 'Cheque', 'Card', 'Other']).optional().default('UPI'),
  requestId: z.string().trim().max(100).optional(),
  transactionId: z.string().trim().max(120).optional().default(''),
  amountPaid: finiteNumber(z.number().positive().max(10_000_000)).optional()
});

export const submitPaymentProofSchema = z.object({
  paymentMode: z.enum(['UPI', 'Bank Transfer', 'Cheque', 'Card', 'Other']).default('UPI'),
  transactionId: z.string().trim().min(1, 'Transaction ID / Reference is required').max(120),
  screenshotUrl: z.string()
    .min(1, 'Payment screenshot / receipt proof is required')
    .max(5_000_000, 'Screenshot payload is too large')
    .refine(
      (val) => safeImageOrHttpsRegex.test(val),
      'Screenshot must be a valid HTTPS URL or base64 image (PNG, JPG, WEBP)'
    ),
  amountPaid: finiteNumber(z.number().positive('Amount paid must be greater than 0').max(10_000_000)).optional(),
  notes: z.string().trim().max(500).optional().default('')
});

export const reviewPaymentProofSchema = z.object({
  proofVersion: z.number().int().min(0).optional(),
  action: z.enum(['approve', 'reject']),
  rejectionReason: z.string().trim().max(500).optional().default('')
});

// EXPENSES
export const createExpenseSchema = z.object({
  category: z.enum(['electricity', 'water', 'salary', 'maintenance', 'internet', 'groceries', 'cleaning', 'repairs', 'other']),
  amount: finiteNumber(z.number().min(0, 'Expense amount cannot be negative').max(100_000_000)),
  description: z.string().trim().min(1, 'Description is required').max(500),
  date: z.string().or(z.date()).optional(),
  paymentMode: z.enum(['Bank Transfer', 'UPI', 'Cash', 'Cheque', 'Card']).optional().default('Bank Transfer'),
  receiptRef: z.string().trim().max(120).optional().default('')
});

export const updateExpenseSchema = z.object({
  category: z.enum(['electricity', 'water', 'salary', 'maintenance', 'internet', 'groceries', 'cleaning', 'repairs', 'other']).optional(),
  amount: finiteNumber(z.number().min(0).max(100_000_000)).optional(),
  description: z.string().trim().min(1).max(500).optional(),
  date: z.string().or(z.date()).optional(),
  paymentMode: z.enum(['Bank Transfer', 'UPI', 'Cash', 'Cheque', 'Card']).optional(),
  receiptRef: z.string().trim().max(120).optional()
});

// COMPLAINTS
export const createComplaintSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(150),
  description: z.string().trim().min(5, 'Detailed description is required').max(2000),
  category: z.enum(['plumbing', 'electrical', 'cleaning', 'internet', 'security', 'carpentry', 'appliance', 'other']).optional().default('other'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional().default('medium'),
  roomNumber: z.string().trim().max(30).optional(),
  attachments: z.array(
    z.string().max(2_000_000).refine(
      (val) => safeImageOrHttpsRegex.test(val),
      'Attachments must be valid HTTPS URLs or PNG/JPG/WEBP base64 images'
    )
  ).max(5, 'Maximum 5 attachments allowed').optional().default([])
});

export const updateComplaintStatusSchema = z.object({
  status: z.enum(['open', 'assigned', 'in-progress', 'waiting-for-parts', 'resolved', 'closed']),
  resolutionNote: z.string().trim().max(1000).optional(),
  actualCost: finiteNumber(z.number().min(0).max(10_000_000)).optional()
});

export const assignComplaintSchema = z.object({
  assignedStaffId: zObjectId
});

// NOTICES
export const createNoticeSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(200),
  content: z.string().trim().min(5, 'Content is required').max(5000),
  category: z.enum(['maintenance', 'rules', 'events', 'emergency', 'general']).optional().default('general'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional().default('medium'),
  targetRoles: z.array(z.enum(['all', 'tenant', 'staff', 'admin'])).min(1, 'Select at least one audience role').optional().default(['all']),
  isPinned: z.boolean().optional().default(false)
});

export const updateNoticeSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  content: z.string().trim().min(5).max(5000).optional(),
  category: z.enum(['maintenance', 'rules', 'events', 'emergency', 'general']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  targetRoles: z.array(z.enum(['all', 'tenant', 'staff', 'admin'])).min(1).optional(),
  isPinned: z.boolean().optional()
});

// VISITORS
export const checkinVisitorSchema = z.object({
  name: z.string().trim().min(2, 'Visitor name is required').max(100),
  phone: z.string().trim().min(5, 'Phone number is required').max(25),
  visitorType: z.enum(['Family', 'Friend', 'Delivery', 'Maintenance', 'Official', 'Other']).optional().default('Friend'),
  tenantName: z.string().trim().max(100).optional(),
  roomNumber: z.string().trim().min(1, 'Room number is required').max(30),
  purpose: z.string().trim().max(300).optional().default('Casual Visit'),
  vehicleNumber: z.string().trim().max(30).optional().default('')
});

// MESS
export const updateMessMenuSchema = z.object({
  day: z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']),
  breakfast: z.string().trim().min(1, 'Breakfast menu is required').max(500),
  lunch: z.string().trim().min(1, 'Lunch menu is required').max(500),
  snacks: z.string().trim().min(1, 'Snacks menu is required').max(500),
  dinner: z.string().trim().min(1, 'Dinner menu is required').max(500),
  specialNote: z.string().trim().max(300).optional().default('')
});

export const toggleMealAttendanceSchema = z.object({
  mealType: z.enum(['breakfast', 'lunch', 'dinner']),
  date: z.string().refine(isValidCalendarDate, 'Date must be a valid calendar date in YYYY-MM-DD format').optional(),
  attending: z.boolean().optional()
});

export const updateMealPlanSchema = z.object({
  plan: z.enum(['full', '2-meal', 'none']),
  diet: z.enum(['Vegetarian', 'Non-Vegetarian', 'Eggetarian', 'Jain']).optional()
});

// AI
export const aiChatSchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(2000, 'Message cannot exceed 2000 characters'),
  conversationHistory: z.array(z.object({
    role: z.string().max(30),
    content: z.string().max(2000).optional(),
    text: z.string().max(2000).optional(),
    sender: z.string().max(30).optional()
  })).max(20, 'Conversation history cannot exceed 20 messages').optional().default([])
});

export const aiClassifyComplaintSchema = z.object({
  title: z.string().trim().max(200).optional().default(''),
  description: z.string().trim().min(3, 'Description is required').max(2000, 'Description cannot exceed 2000 characters')
});

export const aiComposeReminderSchema = z.object({
  tenantName: z.string().trim().max(120).optional(),
  roomNumber: z.string().trim().max(30).optional(),
  amount: finiteNumber(z.number().min(0).max(10_000_000)).optional(),
  month: z.string().trim().max(60).optional(),
  dueDate: z.string().or(z.date()).optional(),
  tone: z.enum(['polite', 'friendly', 'firm', 'urgent']).optional().default('polite')
});

// SETTINGS / PROFILE / PRIORITY
export const updateSettingsSchema = z.object({
  hostelName: z.string().trim().min(1).max(120).optional(),
  tagline: z.string().trim().max(200).optional(),
  address: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().email().optional().or(z.literal('')),
  upiId: z.string().trim().max(100).optional(),
  upiName: z.string().trim().max(100).optional(),
  lateFeePerDay: finiteNumber(z.number().min(0).max(10000)).optional(),
  dueDayOfMonth: finiteNumber(z.number().int().min(1).max(28)).optional(),
  gracePeriodDays: finiteNumber(z.number().int().min(0).max(30)).optional(),
  defaultElectricityFee: finiteNumber(z.number().min(0).max(50000)).optional(),
  defaultMaintenanceFee: finiteNumber(z.number().min(0).max(50000)).optional(),
  gateOpeningTime: z.string().trim().regex(timeStringRegex, 'Invalid time format').optional(),
  gateClosingTime: z.string().trim().regex(timeStringRegex, 'Invalid time format').optional(),
  visitingHoursStart: z.string().trim().regex(timeStringRegex, 'Invalid time format').optional(),
  visitingHoursEnd: z.string().trim().regex(timeStringRegex, 'Invalid time format').optional(),
  silentHoursStart: z.string().trim().regex(timeStringRegex, 'Invalid time format').optional(),
  silentHoursEnd: z.string().trim().regex(timeStringRegex, 'Invalid time format').optional(),
  wifiSsid: z.string().trim().max(100).optional(),
  wifiDetails: z.string().trim().max(500).optional(),
  emergencyContacts: z.object({
    ambulance: z.string().trim().max(40).optional(),
    police: z.string().trim().max(40).optional(),
    wardenPhone: z.string().trim().max(40).optional(),
    nearestHospital: z.string().trim().max(200).optional()
  }).strict().optional(),
  generalRules: z.array(z.string().trim().min(1).max(300)).max(50).optional()
}).strict();

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(25).optional(),
  emergencyContact: z.object({
    name: z.string().trim().max(100).optional(),
    phone: z.string().trim().max(25).optional(),
    relation: z.string().trim().max(50).optional()
  }).strict().optional()
}).strict();

export const updateComplaintPrioritySchema = z.object({
  priority: z.enum(['low', 'medium', 'high', 'urgent'])
}).strict();
