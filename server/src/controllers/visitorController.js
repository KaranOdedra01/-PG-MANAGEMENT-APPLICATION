import Visitor from '../models/Visitor.js';
import Tenant from '../models/Tenant.js';
import Room from '../models/Room.js';
import { getPropertyHour } from '../utils/billing.js';
import { logActivity } from '../utils/activityLogger.js';
import { isValidObjectId, escapeRegex, handleControllerError } from '../utils/sanitize.js';

// @desc    Get all visitor logs with Pagination & Search
// @route   GET /api/visitors
// @access  Private (Admin & Staff)
export const getVisitors = async (req, res) => {
  try {
    const { status, type, search } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const query = { pgId: req.pgId };

    if (status && status !== 'all') {
      if (typeof status !== 'string' || !['inside', 'checked-out', 'expected'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid visitor status filter' });
      }
      query.status = status;
    }
    if (type && type !== 'all' && typeof type === 'string') {
      query.visitorType = { $regex: new RegExp(`^${escapeRegex(type.trim())}$`, 'i') };
    }
    if (search && typeof search === 'string') {
      const q = escapeRegex(search.trim());
      query.$or = [
        { name: { $regex: q, $options: 'i' } },
        { phone: { $regex: q, $options: 'i' } },
        { tenantName: { $regex: q, $options: 'i' } },
        { roomNumber: { $regex: q, $options: 'i' } },
        { vehicleNumber: { $regex: q, $options: 'i' } }
      ];
    }

    const [total, visitors] = await Promise.all([
      Visitor.countDocuments(query),
      Visitor.find(query)
        .sort({ entryTime: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
    ]);

    return res.json({
      success: true,
      data: visitors,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'fetching visitors');
  }
};

// @desc    Get Active Visitors currently inside
// @route   GET /api/visitors/active
// @access  Private
export const getActiveVisitors = async (req, res) => {
  try {
    const inside = await Visitor.find({ pgId: req.pgId, status: 'inside' }).sort({ entryTime: -1 });
    const lateNight = inside.filter(v => v.isLateNight);

    return res.json({
      success: true,
      data: {
        totalCurrentlyInside: inside.length,
        lateNightActive: lateNight.length,
        insideVisitors: inside
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'fetching active visitors');
  }
};

// @desc    Check-in New Visitor with Strict Host Verification
// @route   POST /api/visitors
// @access  Private (Admin & Staff)
export const checkinVisitor = async (req, res) => {
  try {
    const { name, phone, visitorType = 'Friend', tenantName, roomNumber, purpose = 'Visit', vehicleNumber = '' } = req.body;

    if (!name || !phone || !roomNumber) {
      return res.status(400).json({
        success: false,
        message: 'Name, phone number, and room number are required'
      });
    }

    const currentHour = getPropertyHour();
    const isLate = currentHour >= 21 || currentHour < 6; // 9:00 PM to 6:00 AM property time

    const normalizedRoom = roomNumber.trim().toUpperCase();
    // 1. Authoritative Room & Host Tenant Verification inside current PG
    const roomExists = await Room.findOne({ pgId: req.pgId, roomNumber: normalizedRoom });
    if (!roomExists) {
      return res.status(400).json({
        success: false,
        message: `Room #${roomNumber} does not exist in this hostel`
      });
    }

    // Verify active / notice-period tenant in that room (prefer matching tenantName if supplied)
    const hostCandidates = await Tenant.find({
      pgId: req.pgId,
      roomNumber: normalizedRoom,
      status: { $in: ['active', 'notice-period'] },
      isActive: true
    }).select('userId name').lean();

    const matchedHost = (tenantName && hostCandidates.find(h => h.name.toLowerCase() === tenantName.trim().toLowerCase())) || hostCandidates[0] || null;
    const hostTenantId = matchedHost ? matchedHost.userId : null;
    const resolvedHostName = matchedHost ? matchedHost.name : (tenantName || `Resident of Room #${normalizedRoom}`);

    const visitor = await Visitor.create({
      pgId: req.pgId,
      name: name.trim(),
      phone: phone.trim(),
      visitorType,
      tenantId: hostTenantId,
      tenantName: resolvedHostName,
      roomNumber: roomNumber.trim().toUpperCase(),
      purpose: purpose ? purpose.trim() : 'Visit',
      vehicleNumber: vehicleNumber ? vehicleNumber.trim() : '',
      entryTime: new Date(),
      exitTime: null,
      status: 'inside',
      isLateNight: isLate,
      loggedBy: req.user?.name || 'Security Guard'
    });

    await logActivity({
      user: req.user,
      action: 'CHECKIN_VISITOR',
      entity: 'Visitor',
      entityId: visitor._id,
      description: `Visitor ${visitor.name} checked in to visit Room #${visitor.roomNumber} (${resolvedHostName})`
    });

    return res.status(201).json({
      success: true,
      message: `Visitor ${visitor.name} checked in successfully to Room #${roomNumber}`,
      data: visitor
    });
  } catch (error) {
    return handleControllerError(res, error, 'checking in visitor');
  }
};

// @desc    Check-out Visitor
// @route   PATCH /api/visitors/:id/checkout
// @access  Private (Admin & Staff)
export const checkoutVisitor = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Visitor entry not found' });
    }

    const visitor = await Visitor.findOne({ _id: id, pgId: req.pgId });

    if (!visitor) {
      return res.status(404).json({ success: false, message: 'Visitor entry not found' });
    }

    if (visitor.status === 'checked-out') {
      return res.status(400).json({ success: false, message: 'Visitor is already checked out' });
    }

    visitor.status = 'checked-out';
    visitor.exitTime = new Date();
    await visitor.save();

    await logActivity({
      user: req.user,
      action: 'CHECKOUT_VISITOR',
      entity: 'Visitor',
      entityId: visitor._id,
      description: `Visitor ${visitor.name} checked out`
    });

    return res.json({
      success: true,
      message: `Visitor ${visitor.name} checked out successfully`,
      data: visitor
    });
  } catch (error) {
    return handleControllerError(res, error, 'checking out visitor');
  }
};

// @desc    Delete Visitor Log
// @route   DELETE /api/visitors/:id
// @access  Private (Admin Only)
export const deleteVisitor = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Visitor not found' });
    }

    const visitor = await Visitor.findOne({ _id: id, pgId: req.pgId });

    if (!visitor) {
      return res.status(404).json({ success: false, message: 'Visitor not found' });
    }

    visitor.archivedAt = new Date();
    visitor.archivedBy = req.user._id;
    await visitor.save();

    await logActivity({
      user: req.user,
      action: 'DELETE_VISITOR',
      entity: 'Visitor',
      entityId: id,
      description: `Deleted visitor log for ${visitor.name}`
    });

    return res.json({
      success: true,
      message: 'Visitor log deleted successfully'
    });
  } catch (error) {
    return handleControllerError(res, error, 'deleting visitor');
  }
};
