import Complaint from '../models/Complaint.js';
import User from '../models/User.js';
import Tenant from '../models/Tenant.js';
import { saveAndNotify } from '../utils/outbox.js';
import { logActivity } from '../utils/activityLogger.js';
import { escapeRegex, isValidObjectId, handleControllerError } from '../utils/sanitize.js';

// Valid complaint lifecycle state transition matrix
const validTransitions = {
  'open': ['assigned', 'in-progress'],
  'assigned': ['in-progress', 'waiting-for-parts', 'open'],
  'in-progress': ['waiting-for-parts', 'resolved'],
  'waiting-for-parts': ['in-progress', 'resolved'],
  'resolved': ['closed', 'in-progress'],
  'closed': ['open'] // only re-openable
};

// @desc    Get complaints with Pagination, Search & Role Protection
// @route   GET /api/complaints
// @access  Private
export const getComplaints = async (req, res) => {
  try {
    const role = req.user.role;
    const { status, priority, category, search } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const query = { pgId: req.pgId };

    // IDOR Protection: Tenants only see their own complaints
    if (role === 'tenant') {
      query.tenantId = req.user._id;
    }

    if (status && status !== 'all') {
      const allowedStatus = ['open', 'assigned', 'in-progress', 'waiting-for-parts', 'resolved', 'closed'];
      if (typeof status !== 'string' || !allowedStatus.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status filter' });
      }
      query.status = status;
    }
    if (priority && priority !== 'all') {
      const allowedPriority = ['low', 'medium', 'high', 'urgent'];
      if (typeof priority !== 'string' || !allowedPriority.includes(priority)) {
        return res.status(400).json({ success: false, message: 'Invalid priority filter' });
      }
      query.priority = priority;
    }
    if (category && category !== 'all') {
      const allowedCategory = ['plumbing', 'electrical', 'cleaning', 'internet', 'security', 'carpentry', 'appliance', 'other'];
      if (typeof category !== 'string' || !allowedCategory.includes(category)) {
        return res.status(400).json({ success: false, message: 'Invalid category filter' });
      }
      query.category = category;
    }
    if (search && typeof search === 'string') {
      const q = escapeRegex(search);
      query.$or = [
        { title: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } },
        { roomNumber: { $regex: q, $options: 'i' } },
        { ticketNumber: { $regex: q, $options: 'i' } }
      ];
    }

    const [total, complaints] = await Promise.all([
      Complaint.countDocuments(query),
      Complaint.find(query)
        .populate('assignedStaffId', 'name email role phone')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
    ]);

    return res.json({
      success: true,
      data: complaints,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch complaints');
  }
};

// @desc    Get Single Complaint by ID
// @route   GET /api/complaints/:id
// @access  Private
export const getComplaintById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    const complaint = await Complaint.findOne({ _id: id, pgId: req.pgId }).populate('assignedStaffId', 'name email role phone');

    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    // IDOR Protection: Tenants can only view their own complaint
    if (req.user.role === 'tenant' && complaint.tenantId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You can only view your own complaints'
      });
    }

    return res.json({
      success: true,
      data: complaint
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch complaint');
  }
};

// @desc    Raise a New Complaint
// @route   POST /api/complaints
// @access  Private (Tenants, Admin, Staff)
export const createComplaint = async (req, res) => {
  try {
    const { title, description, category = 'other', priority = 'medium', roomNumber, attachments = [] } = req.body;

    let assignedRoom = req.user.role === 'tenant' ? '' : (roomNumber || '');
    if (!assignedRoom) {
      const tenant = await Tenant.findOne({
        pgId: req.pgId,
        userId: req.user._id,
        isActive: true,
        status: { $in: ['active', 'notice-period'] }
      }).select('roomNumber').lean();
      assignedRoom = tenant?.roomNumber || req.user.roomNumber || 'General';
    }

    // Priority policy: Tenants cannot set complaint priority. It defaults to 'medium' and is set by Admin.
    const effectivePriority = req.user.role === 'tenant' ? 'medium' : (priority?.toLowerCase() || 'medium');

    const complaint = await Complaint.create({
      pgId: req.pgId,
      tenantId: req.user._id,
      tenantName: req.user.name,
      roomNumber: assignedRoom,
      title: title.trim(),
      description: description.trim(),
      category: category.toLowerCase(),
      priority: effectivePriority,
      status: 'open',
      attachments,
      assignedStaffId: null
    });

    await logActivity({
      user: req.user,
      action: 'RAISE_COMPLAINT',
      entity: 'Complaint',
      entityId: complaint._id,
      description: `Raised complaint ticket #${complaint.ticketNumber || complaint._id}: ${complaint.title}`
    });

    return res.status(201).json({
      success: true,
      message: `Maintenance complaint ticket #${complaint.ticketNumber || complaint._id} logged successfully`,
      data: complaint
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to create complaint');
  }
};

// @desc    Update Complaint Status with Valid Lifecycle Transitions
// @route   PATCH /api/complaints/:id/status
// @access  Private (Admin & Staff)
export const updateComplaintStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    const { status, resolutionNote, actualCost } = req.body;

    const complaint = await Complaint.findOne({ _id: id, pgId: req.pgId });
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    // Enforce valid lifecycle transitions (Admin can override)
    if (req.user.role !== 'admin') {
      const allowedNext = validTransitions[complaint.status] || [];
      if (!allowedNext.includes(status) && complaint.status !== status) {
        return res.status(400).json({
          success: false,
          message: `Invalid status transition from '${complaint.status}' to '${status}'. Allowed transitions: ${allowedNext.join(', ')}`
        });
      }
    }

    complaint.status = status;
    if (resolutionNote !== undefined && resolutionNote !== '') complaint.resolutionNote = resolutionNote.trim();
    if (actualCost !== undefined) complaint.actualCost = Number(actualCost);

    if (status === 'resolved') {
      complaint.resolvedAt = new Date();
    } else if (status === 'closed') {
      complaint.closedAt = new Date();
    } else {
      complaint.resolvedAt = null;
      complaint.closedAt = null;
      complaint.tenantConfirmed = false;
    }

    await saveAndNotify(complaint, [{
      recipient: complaint.tenantId,
      type: 'complaint',
      title: `Complaint Status Update: ${status.toUpperCase()}`,
      message: `Your complaint #${complaint.ticketNumber || complaint._id} is now ${status}. ${resolutionNote ? `Note: ${resolutionNote}` : ''}`,
      link: '/complaints'
    }]);

    await logActivity({
      user: req.user,
      action: 'UPDATE_COMPLAINT_STATUS',
      entity: 'Complaint',
      entityId: complaint._id,
      description: `Updated complaint #${complaint.ticketNumber || complaint._id} status to ${status}`
    });

    return res.json({
      success: true,
      message: `Complaint status updated to ${status}`,
      data: complaint
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to update complaint status');
  }
};

// @desc    Assign Staff to Complaint with Strict User Verification
// @route   PATCH /api/complaints/:id/assign
// @access  Private (Admin & Staff)
export const assignComplaint = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    const { assignedStaffId } = req.body;

    if (!assignedStaffId || !isValidObjectId(assignedStaffId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid assignedStaffId is required'
      });
    }

    const complaint = await Complaint.findOne({ _id: id, pgId: req.pgId });
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    if (['resolved', 'closed'].includes(complaint.status)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot assign a resolved or closed complaint. Reopen it first.'
      });
    }

    const staffUser = await User.findOne({ _id: assignedStaffId, pgId: req.pgId });
    if (!staffUser || (staffUser.role !== 'staff' && staffUser.role !== 'admin') || !staffUser.isActive) {
      return res.status(400).json({
        success: false,
        message: 'Assigned user must be an active staff or administrator of this PG'
      });
    }

    complaint.assignedStaffId = staffUser._id;
    complaint.assignedAt = new Date();
    if (complaint.status === 'open') {
      complaint.status = 'assigned';
    }

    await saveAndNotify(complaint, [{
      recipient: complaint.tenantId,
      type: 'complaint',
      title: 'Complaint Assigned',
      message: `Your complaint #${complaint.ticketNumber || complaint._id} has been assigned to ${staffUser.name}.`,
      link: '/complaints'
    }]);

    await logActivity({
      user: req.user,
      action: 'ASSIGN_COMPLAINT',
      entity: 'Complaint',
      entityId: complaint._id,
      description: `Assigned complaint #${complaint.ticketNumber || complaint._id} to ${staffUser.name}`
    });

    return res.json({
      success: true,
      message: `Complaint assigned to ${staffUser.name}`,
      data: complaint
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to assign complaint');
  }
};

// @desc    Delete Complaint
// @route   DELETE /api/complaints/:id
// @access  Private (Admin Only)
export const deleteComplaint = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    const complaint = await Complaint.findOne({ _id: id, pgId: req.pgId });

    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    complaint.archivedAt = new Date();
    complaint.archivedBy = req.user._id;
    await complaint.save();

    await logActivity({
      user: req.user,
      action: 'DELETE_COMPLAINT',
      entity: 'Complaint',
      entityId: id,
      description: `Deleted complaint #${complaint.ticketNumber || id}`
    });

    return res.json({
      success: true,
      message: 'Complaint deleted successfully'
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to delete complaint');
  }
};

// @desc    Tenant Confirms Resolution
// @route   PATCH /api/complaints/:id/confirm
// @access  Private (Tenant only - must own the complaint)
export const confirmComplaintResolution = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    const complaint = await Complaint.findOne({ _id: id, pgId: req.pgId });
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    if (complaint.tenantId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied: You can only confirm your own complaints' });
    }

    if (complaint.status !== 'resolved') {
      return res.status(400).json({ success: false, message: 'Only resolved complaints can be confirmed' });
    }

    complaint.tenantConfirmed = true;
    complaint.status = 'closed';
    complaint.closedAt = new Date();
    await saveAndNotify(complaint, [complaint.assignedStaffId && {
        recipient: complaint.assignedStaffId,
        type: 'complaint',
        title: 'Resolution Confirmed',
        message: `Tenant confirmed resolution of complaint #${complaint.ticketNumber || complaint._id}.`,
        link: '/complaints'
      }]);

    return res.json({ success: true, message: 'Resolution confirmed. Complaint closed.', data: complaint });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to confirm resolution');
  }
};

// @desc    Tenant Reopens a Resolved Complaint
// @route   PATCH /api/complaints/:id/reopen
// @access  Private (Tenant only - must own the complaint)
export const reopenComplaint = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    const complaint = await Complaint.findOne({ _id: id, pgId: req.pgId });
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    if (complaint.tenantId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied: You can only reopen your own complaints' });
    }

    if (!['resolved', 'closed'].includes(complaint.status)) {
      return res.status(400).json({ success: false, message: 'Only resolved or closed complaints can be reopened' });
    }

    complaint.status = 'in-progress';
    complaint.tenantConfirmed = false;
    complaint.resolvedAt = null;
    complaint.closedAt = null;
    await saveAndNotify(complaint, [complaint.assignedStaffId && {
        recipient: complaint.assignedStaffId,
        type: 'complaint',
        title: 'Complaint Reopened',
        message: `Tenant reopened complaint #${complaint.ticketNumber || complaint._id}. Please review.`,
        link: '/complaints'
      }]);

    return res.json({ success: true, message: 'Complaint reopened successfully', data: complaint });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to reopen complaint');
  }
};

// @desc    Get complaints assigned to the logged-in staff/admin (My Tasks)
// @route   GET /api/complaints/my-tasks
// @access  Private (Staff & Admin)
export const getMyTasks = async (req, res) => {
  try {
    const userId = req.user._id;
    const { status } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const query = {
      pgId: req.pgId,
      assignedStaffId: userId,
      status: { $nin: ['resolved', 'closed'] }
    };

    if (status && status !== 'all') {
      const allowedStatus = ['open', 'assigned', 'in-progress', 'waiting-for-parts', 'resolved', 'closed'];
      if (typeof status !== 'string' || !allowedStatus.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status filter' });
      }
      query.status = status;
    }

    const [total, complaints] = await Promise.all([
      Complaint.countDocuments(query),
      Complaint.find(query)
        .sort({ priorityRank: -1, createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
    ]);

    return res.json({
      success: true,
      data: complaints,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 }
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch tasks');
  }
};

// @desc    Update Complaint Priority (Admin & Staff Only)
// @route   PATCH /api/complaints/:id/priority
// @access  Private (Admin & Staff)
export const updateComplaintPriority = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    const { priority } = req.body;
    const allowed = ['low', 'medium', 'high', 'urgent'];
    if (!priority || !allowed.includes(priority.toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: `Priority must be one of: ${allowed.join(', ')}`
      });
    }

    const complaint = await Complaint.findOne({ _id: id, pgId: req.pgId });
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    const prevPriority = complaint.priority;
    complaint.priority = priority.toLowerCase();
    await complaint.save();

    await logActivity({
      user: req.user,
      action: 'UPDATE_COMPLAINT_PRIORITY',
      entity: 'Complaint',
      entityId: complaint._id,
      description: `Updated complaint #${complaint.ticketNumber || complaint._id} priority from ${prevPriority} to ${complaint.priority}`
    });

    return res.json({
      success: true,
      message: `Priority updated to ${complaint.priority}`,
      data: complaint
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to update complaint priority');
  }
};


