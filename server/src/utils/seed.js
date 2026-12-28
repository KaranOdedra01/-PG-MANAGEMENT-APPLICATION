import mongoose from 'mongoose';
import dotenv from 'dotenv';

import PG from '../models/PG.js';
import User from '../models/User.js';
import Room from '../models/Room.js';
import Tenant from '../models/Tenant.js';
import Invoice from '../models/Invoice.js';
import Expense from '../models/Expense.js';
import Complaint from '../models/Complaint.js';
import Notice from '../models/Notice.js';
import { MessMenu, MealSubscription, MealAttendance } from '../models/Mess.js';
import PGSettings from '../models/PGSettings.js';
import Visitor from '../models/Visitor.js';
import ActivityLog from '../models/ActivityLog.js';
import Notification from '../models/Notification.js';
import { STARTER_WEEKLY_MENU } from '../controllers/messController.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || (process.env.NODE_ENV === 'test' ? 'mongodb://127.0.0.1:27017/pg_management_test' : '');

const getTodayDateString = (offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getRelativeMonth = (offsetMonths = 0) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.PG_TIMEZONE || 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const baseYear = Number(parts.find((p) => p.type === 'year').value);
  const baseMonthIdx = Number(parts.find((p) => p.type === 'month').value) - 1;
  const baseDay = Number(parts.find((p) => p.type === 'day').value);

  const d = new Date(Date.UTC(baseYear, baseMonthIdx + offsetMonths, 1));
  const year = d.getUTCFullYear();
  const monthIdx = d.getUTCMonth();
  const maxDay = new Date(Date.UTC(year, monthIdx + 1, 0)).getUTCDate();
  const mm = String(monthIdx + 1).padStart(2, '0');
  const period = `${year}-${mm}`;
  const label = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d);
  const shortMonth = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(d);
  const code = `${mm}${String(year).slice(-2)}`;
  const dateOn = (day) => {
    const safeDay = offsetMonths === 0 ? Math.max(1, Math.min(day, baseDay, maxDay)) : Math.min(day, maxDay);
    return `${period}-${String(safeDay).padStart(2, '0')}`;
  };
  return { year, monthIdx, period, label, shortMonth, code, compact: `${year}${mm}`, dateOn };
};

export const seedDatabase = async (keepConnected = false) => {
  if (
    process.env.NODE_ENV === 'production' ||
    process.env.VERCEL ||
    process.env.VERCEL_ENV === 'production' ||
    process.env.RENDER
  ) {
    throw new Error('Seeding disabled in hosted environments');
  }
  const targetUri = mongoose.connection.readyState === 1 ? '' : MONGO_URI;
  const isLoopback = !targetUri || /^mongodb:\/\/(127\.0\.0\.1|localhost)(:|\/)/i.test(targetUri);
  if (!isLoopback && process.env.ALLOW_DESTRUCTIVE_SEED !== 'true') {
    throw new Error('Refusing to run destructive seed against a non-local MongoDB URI without ALLOW_DESTRUCTIVE_SEED=true');
  }
  try {
    if (mongoose.connection.readyState !== 1) {
      if (!MONGO_URI) {
        throw new Error('MONGO_URI is required for database seeding. Please set MONGO_URI in your environment.');
      }
      console.log('Connecting to MongoDB for seeding...');
      await mongoose.connect(MONGO_URI);
      console.log('Connected to MongoDB:', mongoose.connection.name);
    }

    console.log('Clearing existing collections...');
    await Promise.all([
      PG.deleteMany({}),
      User.deleteMany({}),
      Room.deleteMany({}),
      Tenant.deleteMany({}),
      Invoice.deleteMany({}),
      Expense.deleteMany({}),
      Complaint.deleteMany({}),
      Notice.deleteMany({}),
      MessMenu.deleteMany({}),
      MealSubscription.deleteMany({}),
      MealAttendance.deleteMany({}),
      PGSettings.deleteMany({}),
      Visitor.deleteMany({}),
      ActivityLog.deleteMany({}),
      Notification.deleteMany({})
    ]);

    const defaultPassword = 'Password@123';

    // ==================== PG 1: STAY01 ====================
    const pg1 = await PG.create({
      name: 'StayDesk Executive PG & Co-Living',
      code: 'STAY01',
      address: 'Plot 42, Infocity Road, Gandhinagar, Gujarat - 382007',
      phone: '+91 98765 43210',
      email: 'hello@staydesk.app',
      memberSeq: 5,
      isActive: true
    });

    await PGSettings.create({
      pgId: pg1._id,
      hostelName: pg1.name,
      tagline: 'Comfort-first co-living for students and professionals',
      address: pg1.address,
      phone: pg1.phone,
      email: pg1.email,
      upiId: 'staydesk@upi',
      upiName: 'StayDesk Executive PG',
      gateOpeningTime: '06:00',
      gateClosingTime: '22:30',
      visitingHoursStart: '10:00',
      visitingHoursEnd: '20:00',
      silentHoursStart: '23:00',
      silentHoursEnd: '06:00',
      wifiSsid: 'StayDesk_Fiber_5G',
      wifiDetails: 'High-speed 300 Mbps fiber internet. Credentials shared at check-in.',
      emergencyContacts: {
        police: '112',
        ambulance: '108',
        wardenPhone: '+91 98765 43210',
        nearestHospital: 'Apollo Hospital (1.2 km)'
      },
      generalRules: [
        'Main security gate closes strictly at 10:30 PM.',
        'Visitors must sign in at the gate and leave premises by 08:00 PM.',
        'Alcohol, smoking, and contraband items are strictly prohibited.',
        'Maintain silence in corridors during quiet hours (11:00 PM - 06:00 AM).',
        'Raise maintenance requests through the Complaints portal.'
      ]
    });

    const admin1 = await User.create({
      pgId: pg1._id,
      pgCode: 'STAY01',
      memberId: 'STAY01-A001',
      name: 'Karan Admin',
      email: 'admin@pg.com',
      password: defaultPassword,
      role: 'admin',
      phone: '+91 98765 43210',
      emergencyContact: { name: 'Emergency Admin', phone: '+91 99999 88888', relation: 'Partner' }
    });
    pg1.ownerId = admin1._id;
    await pg1.save();

    const staff1 = await User.create({
      pgId: pg1._id,
      pgCode: 'STAY01',
      memberId: 'STAY01-S002',
      name: 'Ramesh Caretaker',
      email: 'staff@pg.com',
      password: defaultPassword,
      role: 'staff',
      phone: '+91 98333 44455',
      emergencyContact: { name: 'Geeta', phone: '+91 98333 77777', relation: 'Spouse' }
    });

    // Note: Same name ("Rahul Sharma"), same email ("rahul@pg.com"), same password ("Password@123") exists in PG 2!
    const tenant1User = await User.create({
      pgId: pg1._id,
      pgCode: 'STAY01',
      memberId: 'STAY01-T003',
      name: 'Rahul Sharma',
      email: 'rahul@pg.com',
      password: defaultPassword,
      role: 'tenant',
      phone: '+91 98111 22233',
      emergencyContact: { name: 'Sunil Sharma', phone: '+91 98111 99999', relation: 'Father' }
    });

    const tenant2User = await User.create({
      pgId: pg1._id,
      pgCode: 'STAY01',
      memberId: 'STAY01-T004',
      name: 'Priya Patel',
      email: 'priya@gmail.com',
      password: defaultPassword,
      role: 'tenant',
      phone: '+91 98222 33445',
      emergencyContact: { name: 'Dinesh Patel', phone: '+91 98222 88888', relation: 'Father' }
    });

    const tenant3User = await User.create({
      pgId: pg1._id,
      pgCode: 'STAY01',
      memberId: 'STAY01-T005',
      name: 'Aman Verma',
      email: 'aman@gmail.com',
      password: defaultPassword,
      role: 'tenant',
      phone: '+91 98444 55667',
      emergencyContact: { name: 'Rajesh Verma', phone: '+91 98444 11111', relation: 'Father' }
    });

    const room101 = await Room.create({
      pgId: pg1._id,
      roomNumber: '101',
      floor: 1,
      type: 'double',
      capacity: 2,
      occupiedBeds: 1,
      rent: 7500,
      status: 'available',
      amenities: ['Attached Bathroom', 'Air Conditioner', 'Study Desk', 'High-Speed WiFi'],
      beds: [
        { bedNumber: 'Bed A', isOccupied: true, tenantId: tenant2User._id },
        { bedNumber: 'Bed B', isOccupied: false, tenantId: null }
      ],
      tenants: [tenant2User._id]
    });

    const room102 = await Room.create({
      pgId: pg1._id,
      roomNumber: '102',
      floor: 1,
      type: 'single',
      capacity: 1,
      occupiedBeds: 1,
      rent: 12000,
      status: 'occupied',
      amenities: ['Balcony', 'Air Conditioner', 'Attached Bathroom', 'Smart TV', 'WiFi'],
      beds: [{ bedNumber: 'Bed A', isOccupied: true, tenantId: tenant1User._id }],
      tenants: [tenant1User._id]
    });

    const room201 = await Room.create({
      pgId: pg1._id,
      roomNumber: '201',
      floor: 2,
      type: 'triple',
      capacity: 3,
      occupiedBeds: 1,
      rent: 6000,
      status: 'available',
      amenities: ['Attached Washroom', 'Study Desks', 'WiFi', 'Wardrobe'],
      beds: [
        { bedNumber: 'Bed A', isOccupied: true, tenantId: tenant3User._id },
        { bedNumber: 'Bed B', isOccupied: false, tenantId: null },
        { bedNumber: 'Bed C', isOccupied: false, tenantId: null }
      ],
      tenants: [tenant3User._id]
    });

    await Room.create({
      pgId: pg1._id,
      roomNumber: '202',
      floor: 2,
      type: 'double',
      capacity: 2,
      occupiedBeds: 0,
      rent: 7000,
      status: 'available',
      amenities: ['Attached Bathroom', 'Air Conditioner', 'WiFi'],
      beds: [
        { bedNumber: 'Bed A', isOccupied: false, tenantId: null },
        { bedNumber: 'Bed B', isOccupied: false, tenantId: null }
      ],
      tenants: []
    });

    await Room.create({
      pgId: pg1._id,
      roomNumber: '301',
      floor: 3,
      type: 'dormitory',
      capacity: 4,
      occupiedBeds: 0,
      rent: 4500,
      status: 'maintenance',
      amenities: ['Locker', 'Common Bath', 'Fan', 'WiFi'],
      beds: [
        { bedNumber: 'Bed A', isOccupied: false, tenantId: null },
        { bedNumber: 'Bed B', isOccupied: false, tenantId: null },
        { bedNumber: 'Bed C', isOccupied: false, tenantId: null },
        { bedNumber: 'Bed D', isOccupied: false, tenantId: null }
      ],
      tenants: []
    });

    tenant1User.roomId = room102._id;
    tenant1User.roomNumber = '102';
    await tenant1User.save();

    tenant2User.roomId = room101._id;
    tenant2User.roomNumber = '101';
    await tenant2User.save();

    tenant3User.roomId = room201._id;
    tenant3User.roomNumber = '201';
    await tenant3User.save();

    const mMinus8 = getRelativeMonth(-8);
    const mMinus7 = getRelativeMonth(-7);
    const mMinus6 = getRelativeMonth(-6);

    await Tenant.create([
      {
        pgId: pg1._id,
        userId: tenant1User._id,
        roomId: room102._id,
        roomNumber: '102',
        bedNumber: 'Bed A',
        name: tenant1User.name,
        email: tenant1User.email,
        phone: tenant1User.phone,
        checkInDate: new Date(mMinus8.dateOn(15)),
        securityDeposit: 12000,
        monthlyRent: 12000,
        idProofType: 'Aadhaar',
        idProofNumber: '8912-3456-7890',
        emergencyContact: tenant1User.emergencyContact,
        status: 'active',
        isActive: true
      },
      {
        pgId: pg1._id,
        userId: tenant2User._id,
        roomId: room101._id,
        roomNumber: '101',
        bedNumber: 'Bed A',
        name: tenant2User.name,
        email: tenant2User.email,
        phone: tenant2User.phone,
        checkInDate: new Date(mMinus7.dateOn(1)),
        securityDeposit: 10000,
        monthlyRent: 7500,
        idProofType: 'College ID',
        idProofNumber: 'DAIICT-2023-CS-042',
        emergencyContact: tenant2User.emergencyContact,
        status: 'active',
        isActive: true
      },
      {
        pgId: pg1._id,
        userId: tenant3User._id,
        roomId: room201._id,
        roomNumber: '201',
        bedNumber: 'Bed A',
        name: tenant3User.name,
        email: tenant3User.email,
        phone: tenant3User.phone,
        checkInDate: new Date(mMinus6.dateOn(10)),
        securityDeposit: 10000,
        monthlyRent: 6000,
        idProofType: 'Passport',
        idProofNumber: 'P7829103',
        emergencyContact: tenant3User.emergencyContact,
        status: 'active',
        isActive: true
      }
    ]);

    const m5 = getRelativeMonth(-5);
    const m4 = getRelativeMonth(-4);
    const m3 = getRelativeMonth(-3);
    const m2 = getRelativeMonth(-2);
    const m1 = getRelativeMonth(-1);
    const m0 = getRelativeMonth(0);

    const historicalMonths = [
      { ...m5, dayPaid: m5.dateOn(4), due: m5.dateOn(5) },
      { ...m4, dayPaid: m4.dateOn(3), due: m4.dateOn(5) },
      { ...m3, dayPaid: m3.dateOn(5), due: m3.dateOn(5) },
      { ...m2, dayPaid: m2.dateOn(4), due: m2.dateOn(5) },
    ];
    const tenantConfigs = [
      { user: tenant1User, room: '102', rent: 12000, elec: [520, 610, 690, 580], mess: 3500, mode: 'UPI', prefix: 'UPI-RH' },
      { user: tenant2User, room: '101', rent: 7500, elec: [410, 480, 520, 440], mess: 3500, mode: 'Bank Transfer', prefix: 'NEFT-PR' },
      { user: tenant3User, room: '201', rent: 6000, elec: [360, 420, 460, 390], mess: 2800, mode: 'UPI', prefix: 'UPI-AM' },
    ];

    for (let mi = 0; mi < historicalMonths.length; mi++) {
      const m = historicalMonths[mi];
      for (const tc of tenantConfigs) {
        const elec = tc.elec[mi];
        const total = tc.rent + elec + 200 + tc.mess;
        const paise = total * 100;
        const ref = `${tc.prefix}-${m.compact}`;
        await Invoice.create({
          pgId: pg1._id,
          tenantId: tc.user._id,
          tenantName: tc.user.name,
          roomNumber: tc.room,
          month: m.label,
          period: m.period,
          year: m.year,
          baseRent: tc.rent,
          electricityCharge: elec,
          maintenanceFee: 200,
          messFee: tc.mess,
          discount: 0,
          lateFee: 0,
          totalAmount: total,
          amountPaid: total,
          paidPaise: paise,
          payments: [{ paise, date: new Date(m.dayPaid), actor: admin1._id, reference: ref, mode: tc.mode, requestId: `seed-${ref}` }],
          status: 'paid',
          dueDate: new Date(m.due),
          paidDate: new Date(m.dayPaid),
          paymentMode: tc.mode,
          transactionId: ref
        });
      }
    }

    await Invoice.create([
      {
        pgId: pg1._id,
        tenantId: tenant1User._id,
        tenantName: tenant1User.name,
        roomNumber: '102',
        month: m1.label,
        period: m1.period,
        year: m1.year,
        baseRent: 12000,
        electricityCharge: 650,
        maintenanceFee: 200,
        messFee: 3500,
        totalAmount: 16350,
        amountPaid: 16350,
        paidPaise: 1635000,
        payments: [{ paise: 1635000, date: new Date(m1.dateOn(3)), actor: admin1._id, reference: 'UPI-8921-X992-01', mode: 'UPI', requestId: 'seed-inv-1' }],
        status: 'paid',
        dueDate: new Date(m1.dateOn(5)),
        paidDate: new Date(m1.dateOn(3)),
        paymentMode: 'UPI',
        transactionId: 'UPI-8921-X992-01'
      },
      {
        pgId: pg1._id,
        tenantId: tenant1User._id,
        tenantName: tenant1User.name,
        roomNumber: '102',
        month: m0.label,
        period: m0.period,
        year: m0.year,
        baseRent: 12000,
        electricityCharge: 550,
        maintenanceFee: 200,
        messFee: 3500,
        totalAmount: 16250,
        status: 'pending',
        dueDate: new Date(getTodayDateString(5)),
        paymentMode: 'Pending'
      },
      {
        pgId: pg1._id,
        tenantId: tenant2User._id,
        tenantName: tenant2User.name,
        roomNumber: '101',
        month: m1.label,
        period: m1.period,
        year: m1.year,
        baseRent: 7500,
        electricityCharge: 450,
        maintenanceFee: 200,
        messFee: 3500,
        discount: 500,
        totalAmount: 11150,
        amountPaid: 11150,
        paidPaise: 1115000,
        payments: [{ paise: 1115000, date: new Date(m1.dateOn(4)), actor: admin1._id, reference: `NEFT-AXIS-${m1.compact}04`, mode: 'Bank Transfer', requestId: 'seed-inv-2' }],
        status: 'paid',
        dueDate: new Date(m1.dateOn(5)),
        paidDate: new Date(m1.dateOn(4)),
        paymentMode: 'Bank Transfer',
        transactionId: `NEFT-AXIS-${m1.compact}04`
      },
      {
        pgId: pg1._id,
        tenantId: tenant3User._id,
        tenantName: tenant3User.name,
        roomNumber: '201',
        month: m1.label,
        period: m1.period,
        year: m1.year,
        baseRent: 6000,
        electricityCharge: 400,
        maintenanceFee: 200,
        messFee: 2800,
        lateFee: 250,
        totalAmount: 9650,
        status: 'overdue',
        dueDate: new Date(m1.dateOn(5)),
        paymentMode: 'Pending'
      }
    ]);

    const pg1Expenses = [
      { category: 'electricity', amount: 7200, description: `UGVCL Electric Meter Bill - ${m5.shortMonth}`, date: m5.dateOn(6), paymentMode: 'Bank Transfer', receiptRef: `EBILL-${m5.compact}`, addedBy: 'Karan Admin' },
      { category: 'groceries', amount: 12900, description: `Monthly mess ration & supplies - ${m5.shortMonth}`, date: m5.dateOn(3), paymentMode: 'UPI', receiptRef: `DMART-${m5.compact}`, addedBy: 'Ramesh Caretaker' },
      { category: 'internet', amount: 2499, description: `Airtel Broadband 300 Mbps - ${m5.shortMonth}`, date: m5.dateOn(1), paymentMode: 'Bank Transfer', receiptRef: `AIRTEL-${m5.code}`, addedBy: 'Karan Admin' },
      { category: 'salary', amount: 3000, description: `Housekeeping stipend - ${m5.shortMonth}`, date: m5.dateOn(28), paymentMode: 'UPI', receiptRef: `SAL-${m5.code}`, addedBy: 'Karan Admin' },
      { category: 'electricity', amount: 8100, description: `UGVCL Electric Meter Bill - ${m4.shortMonth}`, date: m4.dateOn(5), paymentMode: 'Bank Transfer', receiptRef: `EBILL-${m4.compact}`, addedBy: 'Karan Admin' },
      { category: 'groceries', amount: 13600, description: `Monthly mess ration & dairy - ${m4.shortMonth}`, date: m4.dateOn(4), paymentMode: 'UPI', receiptRef: `DMART-${m4.compact}`, addedBy: 'Ramesh Caretaker' },
      { category: 'cleaning', amount: 2200, description: `Deep housekeeping & sanitization - ${m4.shortMonth}`, date: m4.dateOn(14), paymentMode: 'Cash', receiptRef: `CLN-${m4.code}`, addedBy: 'Ramesh Caretaker' },
      { category: 'electricity', amount: 9400, description: `Peak AC Load Electric Bill - ${m3.shortMonth}`, date: m3.dateOn(5), paymentMode: 'Bank Transfer', receiptRef: `EBILL-${m3.compact}`, addedBy: 'Karan Admin' },
      { category: 'water', amount: 1650, description: `RO maintenance & water tanker - ${m3.shortMonth}`, date: m3.dateOn(18), paymentMode: 'Cash', receiptRef: `WTR-${m3.code}`, addedBy: 'Ramesh Caretaker' },
      { category: 'groceries', amount: 14100, description: `Monthly mess ration & spices - ${m2.shortMonth}`, date: m2.dateOn(3), paymentMode: 'UPI', receiptRef: `DMART-${m2.compact}`, addedBy: 'Ramesh Caretaker' },
      { category: 'repairs', amount: 2600, description: `AC capacitor servicing - ${m2.shortMonth}`, date: m2.dateOn(16), paymentMode: 'UPI', receiptRef: `REP-${m2.code}`, addedBy: 'Ramesh Caretaker' },
      { category: 'electricity', amount: 8500, description: `Hostel Main Electric Meter Bill - ${m1.shortMonth}`, date: m1.dateOn(2), paymentMode: 'Bank Transfer', receiptRef: `EBILL-${m1.compact}`, addedBy: 'Karan Admin' },
      { category: 'groceries', amount: 14200, description: 'Monthly ration, rice, pulses & cooking oil', date: m1.dateOn(4), paymentMode: 'UPI', receiptRef: `DMART-${m1.compact}`, addedBy: 'Ramesh Caretaker' },
      { category: 'maintenance', amount: 1800, description: 'Plumber fees for 2nd floor bathroom repair', date: m1.dateOn(8), paymentMode: 'Cash', receiptRef: `VOUCHER-${m1.code}`, addedBy: 'Ramesh Caretaker' },
      { category: 'other', amount: 1150, description: 'Duplicate room keys & stationery', date: m1.dateOn(19), paymentMode: 'Cash', receiptRef: `MISC-${m1.code}`, addedBy: 'Ramesh Caretaker' },
      { category: 'cleaning', amount: 2100, description: `Corridor & tank sanitation - ${m0.shortMonth}`, date: m0.dateOn(2), paymentMode: 'UPI', receiptRef: `CLN-${m0.code}`, addedBy: 'Ramesh Caretaker' },
    ];
    await Expense.insertMany(pg1Expenses.map((e) => ({ ...e, pgId: pg1._id, date: new Date(e.date) })));

    await Complaint.create([
      {
        pgId: pg1._id,
        tenantId: tenant1User._id,
        tenantName: tenant1User.name,
        roomNumber: '102',
        title: 'Geyser not heating properly',
        description: 'Bathroom geyser takes more than 30 minutes to warm water. Needs heating element check.',
        category: 'electrical',
        priority: 'high',
        status: 'assigned',
        assignedStaffId: staff1._id,
        assignedAt: new Date()
      },
      {
        pgId: pg1._id,
        tenantId: tenant2User._id,
        tenantName: tenant2User.name,
        roomNumber: '101',
        title: 'WiFi signal dropping in evening',
        description: 'WiFi speed on 1st floor drops below 2 Mbps around 9 PM.',
        category: 'internet',
        priority: 'medium',
        status: 'open',
        assignedStaffId: null
      }
    ]);

    await Notice.create([
      {
        pgId: pg1._id,
        title: 'Water Tank Cleaning Scheduled for Saturday',
        content: 'Water supply will be paused from 10:00 AM to 1:00 PM on Saturday for routine tank sanitation.',
        category: 'maintenance',
        priority: 'high',
        postedBy: 'Karan Admin',
        isPinned: true,
        targetRoles: ['all']
      },
      {
        pgId: pg1._id,
        title: 'Weekend Special Dinner at StayDesk Mess',
        content: 'Special Punjabi Thali & sweet dish will be served this Saturday from 8:00 PM onwards.',
        category: 'events',
        priority: 'medium',
        postedBy: 'Karan Admin',
        isPinned: false,
        targetRoles: ['all']
      }
    ]);

    await MessMenu.insertMany(STARTER_WEEKLY_MENU.map((m) => ({ ...m, pgId: pg1._id })));

    await MealSubscription.create([
      { pgId: pg1._id, userId: tenant1User._id, plan: 'full', monthlyCharge: 3500, diet: 'Vegetarian', isActive: true },
      { pgId: pg1._id, userId: tenant2User._id, plan: 'full', monthlyCharge: 3500, diet: 'Vegetarian', isActive: true },
      { pgId: pg1._id, userId: tenant3User._id, plan: '2-meal', monthlyCharge: 2800, diet: 'Eggetarian', isActive: true }
    ]);

    const todayStr = getTodayDateString(0);
    await MealAttendance.create([
      { pgId: pg1._id, userId: tenant1User._id, date: todayStr, breakfast: true, lunch: true, dinner: true },
      { pgId: pg1._id, userId: tenant2User._id, date: todayStr, breakfast: true, lunch: true, dinner: false },
      { pgId: pg1._id, userId: tenant3User._id, date: todayStr, breakfast: true, lunch: false, dinner: true }
    ]);

    await Visitor.create([
      {
        pgId: pg1._id,
        name: 'Sunil Sharma',
        phone: '+91 98111 99999',
        visitorType: 'Family',
        tenantId: tenant1User._id,
        tenantName: 'Rahul Sharma',
        roomNumber: '102',
        purpose: 'Parents visiting for the weekend',
        vehicleNumber: 'GJ-01-AB-1234',
        entryTime: new Date(Date.now() - 3 * 60 * 60 * 1000),
        status: 'inside',
        loggedBy: 'Ramesh Caretaker'
      },
      {
        pgId: pg1._id,
        name: 'Zomato Delivery Agent',
        phone: '+91 98777 44433',
        visitorType: 'Delivery',
        tenantId: tenant2User._id,
        tenantName: 'Priya Patel',
        roomNumber: '101',
        purpose: 'Food parcel handover at gate',
        entryTime: new Date(Date.now() - 45 * 60 * 1000),
        exitTime: new Date(Date.now() - 35 * 60 * 1000),
        status: 'checked-out',
        loggedBy: 'Security Guard'
      }
    ]);

    await ActivityLog.create([
      {
        pgId: pg1._id,
        actor: { userId: admin1._id, name: admin1.name, role: 'admin' },
        action: 'CREATE_PG',
        entity: 'PG',
        description: 'Initialized StayDesk Executive PG workspace (STAY01)',
        createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000)
      },
      {
        pgId: pg1._id,
        actor: { userId: admin1._id, name: admin1.name, role: 'admin' },
        action: 'ONBOARD_TENANT',
        entity: 'Tenant',
        description: 'Onboarded Rahul Sharma (STAY01-T003) into Room 102 (Bed A)',
        createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)
      },
      {
        pgId: pg1._id,
        actor: { userId: tenant1User._id, name: tenant1User.name, role: 'tenant' },
        action: 'RECORD_PAYMENT',
        entity: 'Invoice',
        description: `Rahul Sharma paid ₹16,350 for ${m1.label} rent via UPI`,
        createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)
      }
    ]);

    // ==================== PG 2: LEAF02 (Completely Isolated Second PG) ====================
    const pg2 = await PG.create({
      name: 'Greenleaf Residency',
      code: 'LEAF02',
      address: '14 SG Highway, Navrangpura, Ahmedabad, Gujarat - 380009',
      phone: '+91 97123 45678',
      email: 'desk@greenleaf.app',
      memberSeq: 4,
      isActive: true
    });

    await PGSettings.create({
      pgId: pg2._id,
      hostelName: pg2.name,
      tagline: 'Quiet botanical co-living near Navrangpura',
      address: pg2.address,
      phone: pg2.phone,
      email: pg2.email,
      upiId: 'greenleafpg@okaxis',
      upiName: 'Greenleaf Residency',
      gateOpeningTime: '05:30',
      gateClosingTime: '23:00',
      visitingHoursStart: '09:30',
      visitingHoursEnd: '20:30',
      silentHoursStart: '22:30',
      silentHoursEnd: '06:00',
      wifiSsid: 'Greenleaf_Mesh_5G',
      wifiDetails: 'Ask front desk for personal MAC access.',
      emergencyContacts: {
        police: '112',
        ambulance: '108',
        wardenPhone: '+91 97123 45678',
        nearestHospital: 'Sterling Hospital (2.1 km)'
      },
      generalRules: [
        'Biometric gate access locks at 11:00 PM.',
        'All guests must register at the reception desk.',
        'Separate dry and wet waste in corridor bins.'
      ]
    });

    const admin2 = await User.create({
      pgId: pg2._id,
      pgCode: 'LEAF02',
      memberId: 'LEAF02-A001',
      name: 'Meera Desai',
      email: 'admin@greenleaf.app',
      password: defaultPassword,
      role: 'admin',
      phone: '+91 97123 45678'
    });
    pg2.ownerId = admin2._id;
    await pg2.save();

    const staff2 = await User.create({
      pgId: pg2._id,
      pgCode: 'LEAF02',
      memberId: 'LEAF02-S002',
      name: 'Vikram Warden',
      email: 'staff@greenleaf.app',
      password: defaultPassword,
      role: 'staff',
      phone: '+91 97123 11122'
    });

    // INTENTIONAL COLLISION DEMO: Same Name, Same Email, Same Password as STAY01's Rahul Sharma!
    const pg2Rahul = await User.create({
      pgId: pg2._id,
      pgCode: 'LEAF02',
      memberId: 'LEAF02-T003',
      name: 'Rahul Sharma',
      email: 'rahul@pg.com',
      password: defaultPassword,
      role: 'tenant',
      phone: '+91 96555 44332'
    });

    const pg2Neha = await User.create({
      pgId: pg2._id,
      pgCode: 'LEAF02',
      memberId: 'LEAF02-T004',
      name: 'Neha Mehta',
      email: 'neha@greenleaf.app',
      password: defaultPassword,
      role: 'tenant',
      phone: '+91 96444 33221'
    });

    // Notice Room "101" exists independently in BOTH STAY01 and LEAF02!
    const gRoom101 = await Room.create({
      pgId: pg2._id,
      roomNumber: '101',
      floor: 1,
      type: 'single',
      capacity: 1,
      occupiedBeds: 1,
      rent: 14500,
      status: 'occupied',
      amenities: ['Balcony', 'Air Conditioner', 'Attached Bathroom', 'WiFi'],
      beds: [{ bedNumber: 'Bed A', isOccupied: true, tenantId: pg2Rahul._id }],
      tenants: [pg2Rahul._id]
    });

    const gRoom102 = await Room.create({
      pgId: pg2._id,
      roomNumber: '102',
      floor: 1,
      type: 'double',
      capacity: 2,
      occupiedBeds: 1,
      rent: 8800,
      status: 'available',
      amenities: ['Air Conditioner', 'Study Desk', 'WiFi'],
      beds: [
        { bedNumber: 'Bed A', isOccupied: true, tenantId: pg2Neha._id },
        { bedNumber: 'Bed B', isOccupied: false, tenantId: null }
      ],
      tenants: [pg2Neha._id]
    });

    await Room.create({
      pgId: pg2._id,
      roomNumber: '201',
      floor: 2,
      type: 'double',
      capacity: 2,
      occupiedBeds: 0,
      rent: 9200,
      status: 'available',
      amenities: ['Balcony', 'WiFi', 'Wardrobe'],
      beds: [
        { bedNumber: 'Bed A', isOccupied: false, tenantId: null },
        { bedNumber: 'Bed B', isOccupied: false, tenantId: null }
      ],
      tenants: []
    });

    pg2Rahul.roomId = gRoom101._id;
    pg2Rahul.roomNumber = '101';
    await pg2Rahul.save();

    pg2Neha.roomId = gRoom102._id;
    pg2Neha.roomNumber = '102';
    await pg2Neha.save();

    await Tenant.create([
      {
        pgId: pg2._id,
        userId: pg2Rahul._id,
        roomId: gRoom101._id,
        roomNumber: '101',
        bedNumber: 'Bed A',
        name: pg2Rahul.name,
        email: pg2Rahul.email,
        phone: pg2Rahul.phone,
        checkInDate: new Date(m2.dateOn(2)),
        securityDeposit: 15000,
        monthlyRent: 14500,
        idProofType: 'Aadhaar',
        idProofNumber: '4422-8811-9034',
        status: 'active',
        isActive: true
      },
      {
        pgId: pg2._id,
        userId: pg2Neha._id,
        roomId: gRoom102._id,
        roomNumber: '102',
        bedNumber: 'Bed A',
        name: pg2Neha.name,
        email: pg2Neha.email,
        phone: pg2Neha.phone,
        checkInDate: new Date(m2.dateOn(6)),
        securityDeposit: 12000,
        monthlyRent: 8800,
        idProofType: 'Passport',
        idProofNumber: 'Z9944120',
        status: 'active',
        isActive: true
      }
    ]);

    await Invoice.create([
      {
        pgId: pg2._id,
        tenantId: pg2Rahul._id,
        tenantName: pg2Rahul.name,
        roomNumber: '101',
        month: m1.label,
        period: m1.period,
        year: m1.year,
        baseRent: 14500,
        electricityCharge: 700,
        maintenanceFee: 300,
        messFee: 3500,
        totalAmount: 19000,
        amountPaid: 19000,
        paidPaise: 1900000,
        payments: [{ paise: 1900000, date: new Date(m1.dateOn(4)), actor: admin2._id, reference: 'GL-UPI-101', mode: 'UPI', requestId: 'gl-seed-1' }],
        status: 'paid',
        dueDate: new Date(m1.dateOn(5)),
        paidDate: new Date(m1.dateOn(4)),
        paymentMode: 'UPI',
        transactionId: 'GL-UPI-101'
      },
      {
        pgId: pg2._id,
        tenantId: pg2Neha._id,
        tenantName: pg2Neha.name,
        roomNumber: '102',
        month: m0.label,
        period: m0.period,
        year: m0.year,
        baseRent: 8800,
        electricityCharge: 450,
        maintenanceFee: 300,
        messFee: 0,
        totalAmount: 9550,
        status: 'pending',
        dueDate: new Date(getTodayDateString(6)),
        paymentMode: 'Pending'
      }
    ]);

    await Expense.create([
      {
        pgId: pg2._id,
        category: 'electricity',
        amount: 6400,
        description: `Torrent Power Bill - ${m1.shortMonth}`,
        date: new Date(m1.dateOn(6)),
        paymentMode: 'UPI',
        receiptRef: `TP-${m1.compact}`,
        addedBy: 'Meera Desai'
      },
      {
        pgId: pg2._id,
        category: 'cleaning',
        amount: 3200,
        description: 'Monthly courtyard & lobby upkeep',
        date: new Date(m0.dateOn(3)),
        paymentMode: 'Bank Transfer',
        receiptRef: `GL-CLN-${m0.code}`,
        addedBy: 'Vikram Warden'
      }
    ]);

    await Complaint.create({
      pgId: pg2._id,
      tenantId: pg2Rahul._id,
      tenantName: pg2Rahul.name,
      roomNumber: '101',
      title: 'Balcony door latch is loose',
      description: 'Latch screw needs tightening on the 1st floor balcony door.',
      category: 'carpentry',
      priority: 'medium',
      status: 'open',
      assignedStaffId: null
    });

    await Notice.create({
      pgId: pg2._id,
      title: 'Solar Heater Maintenance on Sunday',
      content: 'Hot water solar tank inspection from 11:00 AM to 12:30 PM at Greenleaf Residency.',
      category: 'maintenance',
      priority: 'medium',
      postedBy: 'Meera Desai',
      isPinned: true,
      targetRoles: ['all']
    });

    await MessMenu.insertMany(STARTER_WEEKLY_MENU.map((m) => ({ ...m, pgId: pg2._id })));
    await MealSubscription.create({ pgId: pg2._id, userId: pg2Rahul._id, plan: 'full', monthlyCharge: 3500, diet: 'Vegetarian', isActive: true });
    await ActivityLog.create({
      pgId: pg2._id,
      actor: { userId: admin2._id, name: admin2.name, role: 'admin' },
      action: 'CREATE_PG',
      entity: 'PG',
      description: 'Initialized Greenleaf Residency workspace (LEAF02)',
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)
    });

    console.log('\n=============================================');
    console.log('MULTI-PG DATABASE SEED COMPLETED!');
    console.log('PG 1 (STAY01): StayDesk Executive PG');
    console.log('  Admin:  admin@pg.com / Password@123 (STAY01-A001)');
    console.log('  Staff:  staff@pg.com / Password@123 (STAY01-S002)');
    console.log('  Tenant: rahul@pg.com / Password@123 (STAY01-T003)');
    console.log('PG 2 (LEAF02): Greenleaf Residency');
    console.log('  Admin:  admin@greenleaf.app / Password@123 (LEAF02-A001)');
    console.log('  Staff:  staff@greenleaf.app / Password@123 (LEAF02-S002)');
    console.log('  Tenant: rahul@pg.com / Password@123 (LEAF02-T003) <-- SAME NAME/EMAIL/PASSWORD');
    console.log('=============================================\n');

    if (!keepConnected && process.env.NODE_ENV !== 'test') {
      await mongoose.disconnect();
    }
    return true;
  } catch (error) {
    console.error('Seeding error:', error.message);
    if (!keepConnected && process.env.NODE_ENV !== 'test') {
      process.exit(1);
    }
    throw error;
  }
};

export const autoSeedIfEmpty = async () => {
  try {
    const isProd =
      process.env.NODE_ENV === 'production' ||
      process.env.VERCEL ||
      process.env.VERCEL_ENV === 'production' ||
      process.env.RENDER;
    if (isProd) {
      console.log('Production environment detected: auto-seeding is strictly disabled.');
      return;
    }
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      console.log('Database is empty. Auto-seeding initial multi-PG demo data...');
      await seedDatabase(true);
      console.log('Auto-seed completed successfully.');
    }
  } catch (err) {
    console.error('Auto-seed check failed:', err.message);
  }
};

if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  seedDatabase();
}
