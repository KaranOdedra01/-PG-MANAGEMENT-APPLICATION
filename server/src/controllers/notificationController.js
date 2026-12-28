import { isOutboxWorkerRunning, triggerOutboxSweep } from '../utils/outbox.js';
import Notification from '../models/Notification.js';
import { isValidObjectId, handleControllerError } from '../utils/sanitize.js';

// @desc    Get user notifications
// @route   GET /api/notifications
// @access  Private
export const getNotifications = async (req, res) => {
  try {
    // Only drain on read when the background worker is not running (e.g., serverless/test).
    if (!isOutboxWorkerRunning()) {
      await triggerOutboxSweep();
    }
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 30));
    const unreadOnly = req.query.unreadOnly === 'true';
    const filter = { pgId: req.pgId, recipient: req.user._id, ...(unreadOnly ? { isRead: false } : {}) };
    const [totalAll, total, notifications, unreadCount] = await Promise.all([
      Notification.countDocuments({ pgId: req.pgId, recipient: req.user._id }),
      Notification.countDocuments(filter),
      Notification.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Notification.countDocuments({
        pgId: req.pgId,
        recipient: req.user._id,
        isRead: false
      })
    ]);

    return res.json({
      success: true,
      unreadCount,
      totalAll,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
      data: notifications
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch notifications');
  }
};

// @desc    Mark single notification as read
// @route   PATCH /api/notifications/:id/read
// @access  Private
export const markNotificationAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: id, pgId: req.pgId, recipient: req.user._id },
      { isRead: true },
      { returnDocument: 'after' }
    );

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    return res.json({
      success: true,
      data: notification
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to mark notification as read');
  }
};

// @desc    Mark all notifications as read
// @route   PATCH /api/notifications/read-all
// @access  Private
export const markAllNotificationsAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { pgId: req.pgId, recipient: req.user._id, isRead: false },
      { isRead: true }
    );

    return res.json({
      success: true,
      message: 'All notifications marked as read'
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to mark all notifications as read');
  }
};
