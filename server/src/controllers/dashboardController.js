import mongoose from 'mongoose';
import { summary, PG_TIMEZONE } from '../utils/billing.js';
import Room from '../models/Room.js';
import Invoice from '../models/Invoice.js';
import Complaint from '../models/Complaint.js';
import Expense from '../models/Expense.js';
import Notice from '../models/Notice.js';
import User from '../models/User.js';
import Tenant from '../models/Tenant.js';
import ActivityLog from '../models/ActivityLog.js';
import { handleControllerError } from '../utils/sanitize.js';

// @desc    Get Role-Tailored Dashboard Metrics (Optimized MongoDB Aggregations)
// @route   GET /api/dashboard/stats
// @access  Private
export const getDashboardStats = async (req, res) => {
  try {
    const role = req.user.role;
    const userId = req.user._id;
    const pgId = req.pgId;
    const pgObjectId = new mongoose.Types.ObjectId(pgId);

    if (role === 'admin') {
      // 1. Rooms & Occupancy Pipeline
      const [roomAgg] = await Room.aggregate([
        { $match: { pgId: pgObjectId } },
        {
          $group: {
            _id: null,
            totalRooms: { $sum: 1 },
            totalBeds: { $sum: '$capacity' },
            occupiedBeds: { $sum: '$occupiedBeds' },
            single: { $sum: { $cond: [{ $eq: ['$type', 'single'] }, 1, 0] } },
            double: { $sum: { $cond: [{ $eq: ['$type', 'double'] }, 1, 0] } },
            triple: { $sum: { $cond: [{ $eq: ['$type', 'triple'] }, 1, 0] } },
            dormitory: { $sum: { $cond: [{ $eq: ['$type', 'dormitory'] }, 1, 0] } }
          }
        }
      ]);

      const totalRooms = roomAgg?.totalRooms || 0;
      const totalBeds = roomAgg?.totalBeds || 0;
      const occupiedBeds = roomAgg?.occupiedBeds || 0;
      const availableBeds = Math.max(0, totalBeds - occupiedBeds);
      const occupancyRate = totalBeds > 0 ? Number(((occupiedBeds / totalBeds) * 100).toFixed(1)) : 0;

      const roomTypes = {
        single: roomAgg?.single || 0,
        double: roomAgg?.double || 0,
        triple: roomAgg?.triple || 0,
        dormitory: roomAgg?.dormitory || 0
      };

      // 2. Financials Pipelines
      const [totals] = await Invoice.aggregate([{ $match: { pgId: pgObjectId } }, ...summary]);
      const totalRevenueCollected = totals?.revenue ?? 0;
      const totalPendingDues = totals?.dues ?? 0;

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
      const netProfit = totalRevenueCollected - totalExpenses;

      // 3. Complaints & Counts (Parallel countDocuments)
      const [
        totalComplaints,
        openComplaints,
        highPriorityComplaints,
        totalTenants,
        totalStaff
      ] = await Promise.all([
        Complaint.countDocuments({ pgId }),
        Complaint.countDocuments({ pgId, status: { $nin: ['resolved', 'closed'] } }),
        Complaint.countDocuments({ pgId, priority: { $in: ['high', 'urgent'] }, status: { $nin: ['resolved', 'closed'] } }),
        Tenant.countDocuments({ pgId, status: { $in: ['active','notice-period'] }, isActive: true }),
        User.countDocuments({ pgId, role: 'staff', isActive: true })
      ]);

      return res.json({
        success: true,
        data: {
          role: 'admin',
          occupancy: {
            totalRooms,
            totalBeds,
            occupiedBeds,
            availableBeds,
            occupancyRate
          },
          financials: {
            revenueCollected: totalRevenueCollected,
            pendingDues: totalPendingDues,
            totalExpenses,
            netProfit,
            currency: '₹'
          },
          complaints: {
            total: totalComplaints,
            open: openComplaints,
            highPriority: highPriorityComplaints
          },
          roomTypes,
          totalTenants,
          totalStaff
        }
      });
    }

    if (role === 'tenant') {
      const [tenant, latestInvoice, invoiceTotals, totalComplaints, activeCount, latestNotices, invoiceCount] = await Promise.all([
        Tenant.findOne({ pgId, userId, isActive: true, status: { $in: ['active', 'notice-period'] } }).select('roomId').lean(),
        Invoice.findOne({ pgId, tenantId: userId, status: { $ne: 'cancelled' } })
          .select('-paymentProof.screenshotUrl')
          .sort({ dueDate: -1, createdAt: -1 }),
        Invoice.aggregate([{ $match: { pgId: pgObjectId, tenantId: userId } }, ...summary]),
        Complaint.countDocuments({ pgId, tenantId: userId }),
        Complaint.countDocuments({ pgId, tenantId: userId, status: { $nin: ['resolved', 'closed'] } }),
        Notice.find({ pgId, targetRoles: { $in: ['all', 'tenant'] } })
          .select('-readBy')
          .sort({ isPinned: -1, createdAt: -1 })
          .limit(3)
          .lean(),
        Invoice.countDocuments({ pgId, tenantId: userId, status: { $ne: 'cancelled' } })
      ]);

      const totalPending = Math.round((invoiceTotals[0]?.dues ?? 0) * 100) / 100;

      let myRoom = null;
      const roomId = tenant?.roomId || req.user.roomId;
      if (roomId) {
        myRoom = await Room.findOne({ _id: roomId, pgId }).select('roomNumber type floor rent amenities').lean();
      }

      return res.json({
        success: true,
        data: {
          role: 'tenant',
          room: myRoom ? {
            roomNumber: myRoom.roomNumber,
            type: myRoom.type,
            floor: myRoom.floor,
            rent: myRoom.rent,
            amenities: myRoom.amenities
          } : null,
          invoiceSummary: {
            latestInvoice,
            totalPending,
            allPaid: invoiceCount > 0 && totalPending === 0
          },
          complaints: {
            totalRaised: totalComplaints,
            activeCount
          },
          latestNotices
        }
      });
    }

    if (role === 'staff') {
      const openFilter = { pgId, status: { $nin: ['resolved', 'closed'] } };
      const staffFilter = {
        ...openFilter,
        $or: [{ assignedStaffId: userId }, { assignedStaffId: null }]
      };
      const [assignedTasks, myAssignedCount, highPriorityCount, roomsUnderMaintenance, totalRooms] = await Promise.all([
        Complaint.find(staffFilter)
          .select('-attachments')
          .sort({ priorityRank: -1, createdAt: -1 })
          .limit(5)
          .lean(),
        Complaint.countDocuments({ assignedStaffId: userId, ...openFilter }),
        Complaint.countDocuments({ ...staffFilter, priority: { $in: ['high', 'urgent'] } }),
        Room.countDocuments({ pgId, status: 'maintenance' }),
        Room.countDocuments({ pgId })
      ]);

      return res.json({
        success: true,
        data: {
          role: 'staff',
          maintenance: {
            assignedTasks: myAssignedCount,
            highPriority: highPriorityCount,
            pendingTasks: assignedTasks
          },
          roomsUnderMaintenance,
          totalRooms
        }
      });
    }

    return res.status(400).json({ success: false, message: 'Invalid user role' });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch dashboard statistics');
  }
};

// @desc    Get Real Recent Activities from MongoDB ActivityLog
// @route   GET /api/dashboard/activities
// @access  Private (Admin & Staff; Tenants receive isolated safe empty feed)
export const getRecentActivities = async (req, res) => {
  try {
    // Privacy Guard: Tenants cannot see global activity logs (financials, onboarding, other tenant complaints)
    if (req.user.role === 'tenant') {
      return res.json({
        success: true,
        data: []
      });
    }

    const activityQuery = {
      pgId: req.pgId,
      ...(req.user.role === 'staff'
        ? { action: { $nin: ['CREATE_USER', 'ACTIVATE_STAFF', 'DEACTIVATE_STAFF', 'UPDATE_PG_SETTINGS', 'REGISTER', 'DELETE_EXPENSE'] } }
        : {})
    };
    const logs = await ActivityLog.find(activityQuery).sort({ createdAt: -1 }).limit(req.query.view === 'dashboard' ? 12 : 50).lean();

    if (logs && logs.length > 0) {
      const tz = PG_TIMEZONE();
      const formatted = logs.map(l => {
        let tag = 'General';
        let type = 'system';

        if (l.action.includes('PAYMENT') || l.entity === 'Invoice') {
          tag = 'Finance';
          type = 'payment';
        } else if (l.entity === 'Complaint') {
          tag = 'Maintenance';
          type = 'complaint';
        } else if (l.entity === 'Notice') {
          tag = 'Announcement';
          type = 'notice';
        } else if (l.action.includes('ONBOARD') || l.action.includes('TENANT') || l.entity === 'Room') {
          tag = 'Occupancy';
          type = 'checkin';
        }

        return {
          id: l._id.toString(),
          type,
          title: l.description,
          description: `By ${l.actor?.name || 'System'} (${l.actor?.role || 'system'})`,
          timestamp: new Date(l.createdAt).toLocaleString('en-IN', { timeZone: tz }),
          tag
        };
      });

      return res.json({
        success: true,
        data: formatted
      });
    }

    return res.json({
      success: true,
      data: []
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch recent activities');
  }
};
