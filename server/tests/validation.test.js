import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { isValidObjectId } from '../src/utils/sanitize.js';
import {
  registerSchema,
  loginSchema,
  createUserSchema,
  createRoomSchema,
  updateRoomSchema,
  onboardTenantSchema,
  updateTenantSchema,
  createInvoiceSchema,
  submitPaymentProofSchema,
  reviewPaymentProofSchema,
  createExpenseSchema,
  createComplaintSchema,
  assignComplaintSchema,
  updateComplaintPrioritySchema,
  updateSettingsSchema,
  updateProfileSchema,
  changePasswordSchema,
  createNoticeSchema,
  checkinVisitorSchema,
  aiChatSchema,
  zObjectId
} from '../src/validators/index.js';

describe('Validation Schemas (Zod)', () => {
  describe('Auth Validation', () => {
    it('should validate valid registration payload with PG code', () => {
      const valid = {
        pgCode: 'STAY01',
        name: 'Rahul Sharma',
        email: 'rahul@test.com',
        password: 'Password@123',
        phone: '+91 9876543210'
      };
      const result = registerSchema.parse(valid);
      assert.equal(result.pgCode, 'STAY01');
      assert.equal(result.email, 'rahul@test.com');
      assert.equal(result.name, 'Rahul Sharma');
    });

    it('should reject registration without a valid PG code', () => {
      assert.throws(() => registerSchema.parse({
        name: 'Rahul Sharma',
        email: 'rahul@test.com',
        password: 'Password@123'
      }));
    });

    it('should reject registration with invalid email', () => {
      const invalid = {
        pgCode: 'STAY01',
        name: 'Rahul Sharma',
        email: 'not-an-email',
        password: 'Password@123'
      };
      assert.throws(() => registerSchema.parse(invalid));
    });

    it('should reject registration with short password (< 6 chars)', () => {
      const invalid = {
        pgCode: 'STAY01',
        name: 'Rahul Sharma',
        email: 'rahul@test.com',
        password: '123'
      };
      assert.throws(() => registerSchema.parse(invalid));
    });

    it('should validate login credentials with email, PG code, or Member ID', () => {
      const valid = { email: 'admin@pg.com', password: 'Password@123' };
      const result = loginSchema.parse(valid);
      assert.equal(result.email, 'admin@pg.com');

      const withCode = loginSchema.parse({ identifier: 'rahul@pg.com', pgCode: 'LEAF02', password: 'Password@123' });
      assert.equal(withCode.pgCode, 'LEAF02');

      const withMemberId = loginSchema.parse({ identifier: 'STAY01-T003', password: 'Password@123' });
      assert.equal(withMemberId.identifier, 'STAY01-T003');
    });

    it('should reject privileged user creation with invalid role', () => {
      const invalid = {
        name: 'Test Staff',
        email: 'staff@test.com',
        password: 'Password@123',
        role: 'superhero' // Invalid role
      };
      assert.throws(() => createUserSchema.parse(invalid));
    });
  });

  describe('Room Validation', () => {
    it('should validate valid room creation', () => {
      const valid = {
        roomNumber: '101',
        floor: 1,
        type: 'single',
        capacity: 1,
        rent: 9500,
        amenities: ['AC', 'WiFi']
      };
      const result = createRoomSchema.parse(valid);
      assert.equal(result.roomNumber, '101');
      assert.equal(result.capacity, 1);
      assert.equal(result.rent, 9500);
    });

    it('should reject room with negative rent', () => {
      const invalid = {
        roomNumber: '102',
        floor: 1,
        type: 'double',
        capacity: 2,
        rent: -500
      };
      assert.throws(() => createRoomSchema.parse(invalid));
    });

    it('should reject room with 0 capacity', () => {
      const invalid = {
        roomNumber: '103',
        floor: 1,
        type: 'single',
        capacity: 0,
        rent: 5000
      };
      assert.throws(() => createRoomSchema.parse(invalid));
    });

    it('should reject room with invalid room type', () => {
      const invalid = {
        roomNumber: '104',
        floor: 1,
        type: 'penthouse',
        capacity: 2,
        rent: 15000
      };
      assert.throws(() => createRoomSchema.parse(invalid));
    });
  });

  describe('Tenant Validation', () => {
    it('should validate valid tenant onboarding payload', () => {
      const valid = {
        name: 'Priya Patel',
        email: 'priya@test.com',
        phone: '+91 98222 33445',
        roomId: '66c1b0010000000000000001',
        securityDeposit: 15000,
        idProofType: 'Aadhaar'
      };
      const result = onboardTenantSchema.parse(valid);
      assert.equal(result.name, 'Priya Patel');
      assert.equal(result.securityDeposit, 15000);
    });

    it('should reject tenant with negative security deposit', () => {
      const invalid = {
        name: 'Priya Patel',
        email: 'priya@test.com',
        phone: '+91 98222 33445',
        roomId: '66c1b0010000000000000001',
        securityDeposit: -1000
      };
      assert.throws(() => onboardTenantSchema.parse(invalid));
    });
  });

  describe('Invoice Validation', () => {
    it('should validate invoice creation payload', () => {
      const valid = {
        tenantId: '66c1a0010000000000000002',
        month: 'August 2026',
        baseRent: 7500,
        electricityCharge: 450,
        maintenanceFee: 200,
        dueDate: '2026-08-10'
      };
      const result = createInvoiceSchema.parse(valid);
      assert.equal(result.baseRent, 7500);
      assert.equal(result.electricityCharge, 450);
    });

    it('should reject invoice with negative base rent', () => {
      const invalid = {
        tenantId: '66c1a0010000000000000002',
        month: 'August 2026',
        baseRent: -5000,
        dueDate: '2026-08-10'
      };
      assert.throws(() => createInvoiceSchema.parse(invalid));
    });

    it('should validate valid submit payment proof payload', () => {
      const validProof = {
        paymentMode: 'UPI',
        transactionId: 'UPI-REF-9876543210',
        screenshotUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        amountPaid: 8100,
        notes: 'Paid via Google Pay'
      };
      const result = submitPaymentProofSchema.parse(validProof);
      assert.equal(result.paymentMode, 'UPI');
      assert.equal(result.transactionId, 'UPI-REF-9876543210');
      assert.equal(result.amountPaid, 8100);
    });

    it('should reject payment proof without transactionId or screenshotUrl', () => {
      const invalidProof = {
        paymentMode: 'UPI',
        transactionId: '',
        screenshotUrl: ''
      };
      assert.throws(() => submitPaymentProofSchema.parse(invalidProof));
    });

    it('should validate review payment proof approval and rejection payloads', () => {
      const approvePayload = { action: 'approve' };
      const rejectPayload = { action: 'reject', rejectionReason: 'Screenshot unreadable' };
      const invalidPayload = { action: 'pending' };

      assert.equal(reviewPaymentProofSchema.parse(approvePayload).action, 'approve');
      assert.equal(reviewPaymentProofSchema.parse(rejectPayload).rejectionReason, 'Screenshot unreadable');
      assert.throws(() => reviewPaymentProofSchema.parse(invalidPayload));
    });
  });

  describe('Expense Validation', () => {
    it('should validate valid expense creation', () => {
      const valid = {
        category: 'electricity',
        amount: 14200,
        description: 'Monthly electricity bill'
      };
      const result = createExpenseSchema.parse(valid);
      assert.equal(result.category, 'electricity');
      assert.equal(result.amount, 14200);
    });

    it('should reject expense with invalid category', () => {
      const invalid = {
        category: 'cryptocurrency_mining',
        amount: 5000,
        description: 'Illegal expense'
      };
      assert.throws(() => createExpenseSchema.parse(invalid));
    });
  });

  describe('Complaint Validation', () => {
    it('should validate complaint creation', () => {
      const valid = {
        title: 'AC cooling issue',
        description: 'AC is blowing normal air and not cooling the room.',
        category: 'electrical',
        priority: 'high'
      };
      const result = createComplaintSchema.parse(valid);
      assert.equal(result.category, 'electrical');
      assert.equal(result.priority, 'high');
    });

    it('should reject complaint with too short description', () => {
      const invalid = {
        title: 'AC broken',
        description: 'bad' // < 5 characters
      };
      assert.throws(() => createComplaintSchema.parse(invalid));
    });
  });

  describe('Visitor Validation', () => {
    it('should validate visitor check-in', () => {
      const valid = {
        name: 'Sunil Sharma',
        phone: '+91 98111 99999',
        visitorType: 'Family',
        roomNumber: '102',
        purpose: 'Weekend visit'
      };
      const result = checkinVisitorSchema.parse(valid);
      assert.equal(result.name, 'Sunil Sharma');
      assert.equal(result.roomNumber, '102');
    });

    it('should reject visitor check-in without roomNumber', () => {
      const invalid = {
        name: 'Sunil Sharma',
        phone: '+91 98111 99999'
      };
      assert.throws(() => checkinVisitorSchema.parse(invalid));
    });
  });

  describe('ObjectId & Complaint Assignment Validation', () => {
    it('should accept valid 24-character hex MongoDB ObjectId', () => {
      const validId = '66c1a0010000000000000001';
      assert.doesNotThrow(() => zObjectId.parse(validId));
      assert.equal(isValidObjectId(validId), true);
      assert.equal(isValidObjectId(new mongoose.Types.ObjectId(validId)), true);
    });

    it('should reject fake prefixed IDs like usr_123 or mem_456', () => {
      assert.throws(() => zObjectId.parse('usr_123'));
      assert.throws(() => zObjectId.parse('mem_456'));
      assert.throws(() => zObjectId.parse('room_789'));
    });

    it('should validate assignComplaintSchema with valid assignedStaffId', () => {
      const valid = { assignedStaffId: '66c1a0010000000000000001' };
      const parsed = assignComplaintSchema.parse(valid);
      assert.equal(parsed.assignedStaffId, valid.assignedStaffId);
    });

    it('should reject assignComplaintSchema with invalid or missing assignedStaffId', () => {
      assert.throws(() => assignComplaintSchema.parse({}));
      assert.throws(() => assignComplaintSchema.parse({ assignedStaffId: 'invalid-id' }));
    });
  });

  describe('AI Validation', () => {
    it('should validate AI chat request', () => {
      const valid = {
        message: 'What is today lunch menu?',
        conversationHistory: []
      };
      const result = aiChatSchema.parse(valid);
      assert.equal(result.message, 'What is today lunch menu?');
    });

    it('should reject empty AI message', () => {
      const invalid = { message: '' };
      assert.throws(() => aiChatSchema.parse(invalid));
    });

    it('should reject AI message exceeding 2000 characters', () => {
      const invalid = { message: 'a'.repeat(2001) };
      assert.throws(() => aiChatSchema.parse(invalid));
    });
  });

  describe('Security Hardening Schemas', () => {
    it('should block direct checked-out or active status in updateTenantSchema', () => {
      assert.equal(updateTenantSchema.parse({ status: 'notice-period' }).status, 'notice-period');
      assert.throws(() => updateTenantSchema.parse({ status: 'checked-out' }));
      assert.throws(() => updateTenantSchema.parse({ status: 'active' }));
    });

    it('should reject javascript: URI in submitPaymentProofSchema screenshotUrl', () => {
      assert.throws(() =>
        submitPaymentProofSchema.parse({
          paymentMode: 'UPI',
          transactionId: 'UTR123456',
          screenshotUrl: 'javascript:alert(1)'
        })
      );
    });

    it('should validate updateSettingsSchema, updateProfileSchema, and updateComplaintPrioritySchema', () => {
      assert.equal(updateSettingsSchema.parse({ hostelName: 'Greenwood PG', dueDayOfMonth: 5, gateClosingTime: '22:30' }).dueDayOfMonth, 5);
      assert.throws(() => updateSettingsSchema.parse({ dueDayOfMonth: 31 }));
      assert.throws(() => updateSettingsSchema.parse({ unknownPhantomField: true }));
      assert.throws(() => updateSettingsSchema.parse({ generalRules: [12345] }));

      assert.equal(updateProfileSchema.parse({ name: 'Amit Patel', phone: '9876543210' }).name, 'Amit Patel');
      assert.equal(updateProfileSchema.parse({ phone: '' }).phone, '');
      assert.throws(() => updateProfileSchema.parse({ name: 12345 }));

      assert.equal(updateComplaintPrioritySchema.parse({ priority: 'urgent' }).priority, 'urgent');
      assert.throws(() => updateComplaintPrioritySchema.parse({ priority: 'critical' }));
    });

    it('should enforce strict calendar dates, password caps, and safe complaint attachments', () => {
      assert.throws(() => createComplaintSchema.parse({
        title: 'Bad image',
        description: 'Testing script URI rejection',
        attachments: ['javascript:alert(1)']
      }));
      assert.throws(() => registerSchema.parse({
        name: 'Long Pass',
        email: 'long@test.com',
        password: 'a'.repeat(73)
      }));
      assert.throws(() => changePasswordSchema.parse({
        currentPassword: 'Password@123',
        newPassword: 'Password@123'
      }));
      assert.throws(() => createUserSchema.parse({
        name: 'Orphan Tenant',
        email: 'orphan@test.com',
        role: 'tenant'
      }));
      assert.throws(() => createNoticeSchema.parse({
        title: '   ',
        content: 'Valid notice content'
      }));
    });
  });
});
