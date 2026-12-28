import Notice from '../models/Notice.js';
import User from '../models/User.js';
import { saveAndNotify } from '../utils/outbox.js';
import { logActivity } from '../utils/activityLogger.js';
import { escapeRegex, isValidObjectId, handleControllerError } from '../utils/sanitize.js';

// @desc    Get all active notices (Role targeted)
// @route   GET /api/notices
// @access  Private (All Roles)
export const getNotices = async (req, res) => {
  try {
    const { category, priority, search } = req.query;
    const userRole = req.user.role;

    const query = {
      pgId: req.pgId,
      targetRoles: { $in: ['all', userRole] }
    };

    if (category && category !== 'all') {
      const allowed = ['maintenance', 'rules', 'events', 'emergency', 'general'];
      if (typeof category !== 'string' || !allowed.includes(category.toLowerCase())) {
        return res.status(400).json({ success: false, message: 'Invalid notice category filter' });
      }
      query.category = category.toLowerCase();
    }
    if (priority && priority !== 'all') {
      const allowed = ['low', 'medium', 'high', 'urgent'];
      if (typeof priority !== 'string' || !allowed.includes(priority.toLowerCase())) {
        return res.status(400).json({ success: false, message: 'Invalid notice priority filter' });
      }
      query.priority = priority.toLowerCase();
    }
    if (search && typeof search === 'string') {
      const q = escapeRegex(search);
      query.$or = [
        { title: { $regex: q, $options: 'i' } },
        { content: { $regex: q, $options: 'i' } }
      ];
    }

    // Pinned first, then newest (capped)
    const rawNotices = await Notice.find(query).sort({ isPinned: -1, createdAt: -1 }).limit(100).lean();
    const notices = userRole === 'tenant'
      ? rawNotices.map(({ readBy = [], ...rest }) => {
          const acknowledged = readBy.some(uid => String(uid) === String(req.user._id));
          return {
            ...rest,
            readCount: readBy.length,
            readBy: acknowledged ? [req.user._id] : []
          };
        })
      : rawNotices.map(n => ({ ...n, readCount: n.readBy?.length || 0 }));

    return res.json({
      success: true,
      count: notices.length,
      data: notices
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch notices');
  }
};

// @desc    Get Single Notice by ID
// @route   GET /api/notices/:id
// @access  Private
export const getNoticeById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Notice not found' });
    }

    const notice = await Notice.findOne({ _id: id, pgId: req.pgId });

    if (!notice) {
      return res.status(404).json({ success: false, message: 'Notice not found' });
    }

    const userRole = req.user.role;
    if (!notice.targetRoles.includes('all') && !notice.targetRoles.includes(userRole)) {
      return res.status(403).json({ success: false, message: 'Access denied to this notice' });
    }

    return res.json({
      success: true,
      data: notice
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch notice');
  }
};

// @desc    Broadcast a New Notice
// @route   POST /api/notices
// @access  Private (Admin & Staff)
export const createNotice = async (req, res) => {
  try {
    const { title, content, category = 'general', priority = 'medium', targetRoles = ['all'], isPinned = false } = req.body;

    const notice = new Notice({
      pgId: req.pgId,
      title: title.trim(),
      content: content.trim(),
      category: category.toLowerCase(),
      priority: priority.toLowerCase(),
      targetRoles: Array.isArray(targetRoles) ? targetRoles : ['all'],
      postedBy: req.user.name || 'Admin',
      createdBy: req.user._id,
      isPinned: Boolean(isPinned),
      readBy: []
    });

    // Send in-app notification to targeted users in THIS PG only
    const roleFilter = notice.targetRoles.includes('all') ? {} : { role: { $in: notice.targetRoles } };
    const recipients = await User.find({ pgId: req.pgId, ...roleFilter, isActive: true, _id: { $ne: req.user._id } }).select('_id');
    await saveAndNotify(notice, recipients.map(u => ({
      recipient:u._id, type:'notice', title:'Announcement: ' + notice.title,
      message:notice.content.substring(0,100), link:'/notices'
    })));

    await logActivity({
      user: req.user,
      action: 'CREATE_NOTICE',
      entity: 'Notice',
      entityId: notice._id,
      description: `Broadcasted notice: ${notice.title} (${notice.category})`
    });

    return res.status(201).json({
      success: true,
      message: 'Notice broadcasted successfully',
      data: notice
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to broadcast notice');
  }
};

// @desc    Update a Notice
// @route   PUT /api/notices/:id
// @access  Private (Admin & Staff)
export const updateNotice = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Notice not found' });
    }

    const { title, content, category, priority, targetRoles, isPinned } = req.body;

    const notice = await Notice.findOne({ _id: id, pgId: req.pgId });
    if (!notice) {
      return res.status(404).json({ success: false, message: 'Notice not found' });
    }

    if (title) notice.title = title.trim();
    if (content) notice.content = content.trim();
    if (category) notice.category = category.toLowerCase();
    if (priority) notice.priority = priority.toLowerCase();
    if (targetRoles) notice.targetRoles = Array.isArray(targetRoles) ? targetRoles : [targetRoles];
    if (isPinned !== undefined) notice.isPinned = Boolean(isPinned);

    await notice.save();

    await logActivity({
      user: req.user,
      action: 'UPDATE_NOTICE',
      entity: 'Notice',
      entityId: notice._id,
      description: `Updated notice: ${notice.title}`
    });

    return res.json({
      success: true,
      message: 'Notice updated successfully',
      data: notice
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to update notice');
  }
};

// @desc    Acknowledge / Mark Notice as Read
// @route   PATCH /api/notices/:id/acknowledge
// @access  Private (All Roles)
export const acknowledgeNotice = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Notice not found' });
    }

    const userId = req.user._id;

    const notice = await Notice.findOne({ _id: id, pgId: req.pgId });
    if (!notice) {
      return res.status(404).json({ success: false, message: 'Notice not found' });
    }

    if (!notice.targetRoles.includes('all') && !notice.targetRoles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Access denied to this notice' });
    }

    const updatedNotice = await Notice.findOneAndUpdate(
      { _id: id, pgId: req.pgId },
      { $addToSet: { readBy: userId } },
      { returnDocument: 'after' }
    );

    return res.json({
      success: true,
      message: 'Notice acknowledged',
      data: updatedNotice
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to acknowledge notice');
  }
};

// @desc    Delete a Notice
// @route   DELETE /api/notices/:id
// @access  Private (Admin Only)
export const deleteNotice = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Notice not found' });
    }

    const notice = await Notice.findOne({ _id: id, pgId: req.pgId });

    if (!notice) {
      return res.status(404).json({ success: false, message: 'Notice not found' });
    }

    await notice.deleteOne();

    await logActivity({
      user: req.user,
      action: 'DELETE_NOTICE',
      entity: 'Notice',
      entityId: id,
      description: `Deleted notice: ${notice.title}`
    });

    return res.json({
      success: true,
      message: 'Notice deleted successfully'
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to delete notice');
  }
};
