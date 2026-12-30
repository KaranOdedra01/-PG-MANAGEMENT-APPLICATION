import mongoose from 'mongoose';
import { summary, collected, monthBoundary, dayBoundary, isValidCalendarDate, receivedPaise, PG_TIMEZONE } from '../utils/billing.js';
import Room from '../models/Room.js';
import Invoice from '../models/Invoice.js';
import Expense from '../models/Expense.js';
import Complaint from '../models/Complaint.js';
import Tenant from '../models/Tenant.js';
import Visitor from '../models/Visitor.js';
import { handleControllerError } from '../utils/sanitize.js';

// @desc    Get Consolidated Executive Summary (Pure MongoDB Aggregations)
// @route   GET /api/reports/summary
// @access  Private (Admin Only)
export const getExecutiveSummary = async (req, res) => {
  try {
    const pgId = req.pgId;
    const pgObjectId = new mongoose.Types.ObjectId(pgId);
    // 1. Room Occupancy Aggregation Pipeline
    const [roomAgg] = await Room.aggregate([
      { $match: { pgId: pgObjectId } },
      {
        $group: {
          _id: null,
          totalRooms: { $sum: 1 },
          totalBeds: { $sum: '$capacity' },
          occupiedBeds: { $sum: '$occupiedBeds' }
        }
      }
    ]);

    const totalRooms = roomAgg?.totalRooms || 0;
    const totalBeds = roomAgg?.totalBeds || 0;
    const occupiedBeds = roomAgg?.occupiedBeds || 0;
    const availableBeds = Math.max(0, totalBeds - occupiedBeds);
    const occupancyRate = totalBeds > 0 ? Number(((occupiedBeds / totalBeds) * 100).toFixed(1)) : 0;

    // 2. Invoices Financial Aggregation Pipeline
    const [totals] = await Invoice.aggregate([{ $match: { pgId: pgObjectId } }, ...summary]);
    const totalRevenue = totals?.revenue ?? 0;
    const pendingDues = totals?.dues ?? 0;

    // 3. Expenses Aggregation Pipeline
    const [expenseAgg] = await Expense.aggregate([
      { $match: { pgId: pgObjectId } },
      {
        $group: {
          _id: null,
          totalExpenses: { $sum: '$amount' }
        }
      }
    ]);

    const totalExpenses = expenseAgg?.totalExpenses || 0;
    const netProfit = totalRevenue - totalExpenses;
    const profitMargin = totalRevenue > 0 ? Number(((netProfit / totalRevenue) * 100).toFixed(1)) : 0;

    // 4. Complaints Aggregation Pipeline
    const complaintAgg = await Complaint.aggregate([
      { $match: { pgId: pgObjectId } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    let totalComplaints = 0;
    let resolvedComplaints = 0;
    complaintAgg.forEach(c => {
      totalComplaints += c.count;
      if (c._id === 'resolved' || c._id === 'closed') {
        resolvedComplaints += c.count;
      }
    });
    const resolutionRate = totalComplaints > 0 ? Number(((resolvedComplaints / totalComplaints) * 100).toFixed(1)) : 100;

    // 5. Operations Count
    const activeTenants = await Tenant.countDocuments({ pgId, isActive: true, status: { $in: ['active','notice-period'] } });
    const totalVisitorsLogged = await Visitor.countDocuments({ pgId });

    return res.json({
      success: true,
      data: {
        occupancy: {
          totalRooms,
          totalBeds,
          occupiedBeds,
          availableBeds,
          occupancyRate
        },
        financials: {
          totalRevenue,
          pendingDues,
          totalExpenses,
          netProfit,
          profitMargin
        },
        operations: {
          activeTenants,
          totalComplaints,
          resolvedComplaints,
          resolutionRate,
          totalVisitorsLogged
        }
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'generating executive summary');
  }
};

// @desc    Get Detailed Financial P&L Statement (MongoDB Aggregations)
// @route   GET /api/reports/financial
// @access  Private (Admin Only)
export const getFinancialReport = async (req, res) => {
  try {
    const { startDate, endDate, limit } = req.query;
    const invDateFilter = {};
    const expDateFilter = {};

    if (startDate || endDate) {
      let start, end;
      if (startDate) {
        if (typeof startDate !== 'string') {
          return res.status(400).json({ success: false, message: 'Invalid startDate parameter' });
        }
        if (/^\d{4}-(0[1-9]|1[0-2])$/.test(startDate)) {
          const [y, m] = startDate.split('-').map(Number);
          start = monthBoundary(y, m - 1);
        } else if (isValidCalendarDate(startDate)) {
          start = dayBoundary(startDate, false);
        } else {
          return res.status(400).json({ success: false, message: 'Invalid startDate format. Use YYYY-MM or YYYY-MM-DD.' });
        }
      }
      if (endDate) {
        if (typeof endDate !== 'string') {
          return res.status(400).json({ success: false, message: 'Invalid endDate parameter' });
        }
        if (/^\d{4}-(0[1-9]|1[0-2])$/.test(endDate)) {
          const [y, m] = endDate.split('-').map(Number);
          end = new Date(monthBoundary(y, m).getTime() - 1);
        } else if (isValidCalendarDate(endDate)) {
          end = dayBoundary(endDate, true);
        } else {
          return res.status(400).json({ success: false, message: 'Invalid endDate format. Use YYYY-MM or YYYY-MM-DD.' });
        }
      }

      if (start && end && start > end) {
        return res.status(400).json({ success: false, message: 'startDate must be on or before endDate' });
      }

      if (start) {
        invDateFilter.$gte = start;
        expDateFilter.$gte = start;
      }
      if (end) {
        invDateFilter.$lte = end;
        expDateFilter.$lte = end;
      }
    }

    const pgObjectId = new mongoose.Types.ObjectId(req.pgId);
    const receipts = [
      { $match: { pgId: pgObjectId, status: { $ne: 'cancelled' } } },
      { $project: { entries: { $cond: [
        { $gt: [{ $size: { $ifNull: ['$payments', []] } }, 0] },
        '$payments',
        { $cond: [{ $gt: [collected,0] },
          [{ date: { $ifNull: ['$paidDate','$createdAt'] }, paise: { $multiply: [collected,100] } }], []] }
      ] } } },
      { $unwind: '$entries' },
      ...(Object.keys(invDateFilter).length ? [{ $match: { 'entries.date': invDateFilter } }] : [])
    ];

    const expenseMatch = { pgId: pgObjectId };
    if (Object.keys(expDateFilter).length > 0) {
      expenseMatch.date = expDateFilter;
    }

    // 1. Revenue & Expense Aggregations (parallel)
    const tz = PG_TIMEZONE();
    const dashboard = req.query.view === 'dashboard' && !startDate && !endDate;
    const [monthlyRevenue, monthlyExpenses, expensesByCategory, revTotal, expTotal, pending] = await Promise.all([
      Invoice.aggregate([
        ...receipts,
        {
          $group: {
            _id: { $dateToString: { date: '$entries.date', format: '%Y-%m', timezone: tz } },
            revenue: { $sum: { $divide: ['$entries.paise', 100] } },
            invoiceCount: { $sum: 1 }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      Expense.aggregate([
        ...(Object.keys(expenseMatch).length > 0 ? [{ $match: expenseMatch }] : []),
        {
          $group: {
            _id: { $dateToString: { date: '$date', format: '%Y-%m', timezone: tz } },
            expenses: { $sum: '$amount' }
          }
        },
        { $sort: { _id: 1 } }
      ]),
      dashboard ? null : Expense.aggregate([
        { $match: expenseMatch },
        {
          $group: {
            _id: '$category',
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 }
          }
        },
        { $sort: { totalAmount: -1 } }
      ]),
      dashboard ? null : Invoice.aggregate([
        ...receipts,
        { $group: { _id: null, total: { $sum: { $divide: ['$entries.paise', 100] } } } }
      ]),
      dashboard ? null : Expense.aggregate([
        { $match: expenseMatch },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      dashboard ? Invoice.aggregate([
        { $match: { pgId: pgObjectId, status: { $nin: ['paid','cancelled'] }, period: /^\d{4}-(0[1-9]|1[0-2])$/ } },
        { $group: { _id: '$period', due: { $sum: { $max: [0, { $subtract: ['$totalAmount', collected] }] } } } }
      ]) : null
    ]);

    const monthMap = new Map();
    for (const row of monthlyRevenue) {
      monthMap.set(row._id, { month: row._id, revenue: Math.round((row.revenue || 0) * 100) / 100, expenses: 0, invoiceCount: row.invoiceCount });
    }
    for (const row of monthlyExpenses) {
      const existing = monthMap.get(row._id) || { month: row._id, revenue: 0, expenses: 0, invoiceCount: 0 };
      existing.expenses = Math.round((row.expenses || 0) * 100) / 100;
      monthMap.set(row._id, existing);
    }
    if (dashboard) {
      // Include periods with unpaid bills even if no money has changed hands.
      for (const row of pending) {
        if (row.due <= 0) continue;
        const month = monthMap.get(row._id) || { month: row._id, revenue: 0, expenses: 0, invoiceCount: 0 };
        month.pending = Math.round(row.due * 100) / 100;
        monthMap.set(row._id, month);
      }
    }
    const monthlyBreakdown = [...monthMap.values()].sort((a, b) => a.month.localeCompare(b.month));

    if (dashboard) return res.json({ success: true, data: { monthlyBreakdown } });

    const totalRevenue = Math.round((revTotal[0]?.total || 0) * 100) / 100;
    const totalExpenses = Math.round((expTotal[0]?.total || 0) * 100) / 100;
    const netProfit = Math.round((totalRevenue - totalExpenses) * 100) / 100;

    const dataLimit = limit ? Math.min(1000, Math.max(1, parseInt(limit, 10) || 200)) : 1000;
    const page = Number(req.query.page ?? 1);
    if (!Number.isSafeInteger(page) || page < 1 || page > 10000000)
      return res.status(400).json({ success: false, message: 'Invalid report page' });
    const offset = (page - 1) * dataLimit;
    const invQuery = {
      pgId: req.pgId,
      ...(Object.keys(invDateFilter).length > 0 ? { $or: [{ createdAt: invDateFilter }, { 'payments.date': invDateFilter }, { paidDate: invDateFilter }] } : {})
    };
    const expQuery = {
      pgId: req.pgId,
      ...(Object.keys(expDateFilter).length > 0 ? { date: expDateFilter } : {})
    };

    const [invoiceRows, expenses, invoiceCount, expenseCount] = await Promise.all([
      Invoice.find(invQuery).select('-paymentProof.screenshotUrl').sort({ createdAt: -1, _id: -1 }).skip(offset).limit(dataLimit),
      Expense.find(expQuery).sort({ date: -1, _id: -1 }).skip(offset).limit(dataLimit).lean(),
      Invoice.countDocuments(invQuery), Expense.countDocuments(expQuery)
    ]);
    const invoices = invoiceRows.map(row => {
      const invoice = row.toJSON();
      let entries = invoice.payments || [];
      const paidVal = receivedPaise(invoice);
      if (!entries.length && (invoice.status === 'paid' || paidVal > 0)) {
        entries = [{ date: invoice.paidDate || invoice.createdAt, paise: invoice.status === 'paid' ? Math.round(invoice.totalAmount * 100) : paidVal }];
      }
      const received = invoice.status === 'cancelled' ? 0 : entries.reduce((sum, entry) => {
        if ((invDateFilter.$gte && entry.date < invDateFilter.$gte) || (invDateFilter.$lte && entry.date > invDateFilter.$lte)) return sum;
        return sum + entry.paise;
      }, 0) / 100;
      delete invoice.payments;
      return { ...invoice, received };
    });

    return res.json({
      success: true,
      data: {
        totalRevenue,
        totalExpenses,
        netProfit,
        monthlyRevenue,
        monthlyBreakdown,
        pagination: { page, limit: dataLimit, invoiceCount, expenseCount, pages: Math.ceil(Math.max(invoiceCount, expenseCount) / dataLimit) },
        expensesByCategory,
        invoices,
        expenses
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'generating financial report');
  }
};

// @desc    Get Occupancy & Bed Utilization Audit (MongoDB Aggregations)
// @route   GET /api/reports/occupancy
// @access  Private (Admin Only)
export const getOccupancyReport = async (req, res) => {
  try {
    const pgObjectId = new mongoose.Types.ObjectId(req.pgId);
    // Floor-wise Occupancy Pipeline
    const floorOccupancy = await Room.aggregate([
      { $match: { pgId: pgObjectId } },
      {
        $group: {
          _id: '$floor',
          totalRooms: { $sum: 1 },
          totalCapacity: { $sum: '$capacity' },
          occupiedBeds: { $sum: '$occupiedBeds' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    const [rooms, tenants] = await Promise.all([
      Room.find({ pgId: req.pgId }).sort({ floor: 1, roomNumber: 1 }).lean(),
      Tenant.find({ pgId: req.pgId, isActive: true, status: { $in: ['active', 'notice-period'] } })
        .select('-idProofNumber')
        .populate('roomId', 'roomNumber type')
        .lean()
    ]);

    const roomBreakdown = rooms.map(r => {
      const rate = r.capacity > 0 ? Math.round(((r.occupiedBeds || 0) / r.capacity) * 100) : 0;
      return {
        roomNumber: r.roomNumber,
        floor: r.floor,
        type: r.type,
        capacity: r.capacity,
        occupiedBeds: r.occupiedBeds || 0,
        availableBeds: Math.max(0, r.capacity - (r.occupiedBeds || 0)),
        occupancyRate: rate,
        rent: r.rent,
        status: r.status
      };
    });

    return res.json({
      success: true,
      data: {
        floorOccupancy,
        rooms: roomBreakdown,
        tenants
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'generating occupancy report');
  }
};
