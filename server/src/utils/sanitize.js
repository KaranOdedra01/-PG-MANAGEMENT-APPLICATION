import mongoose from 'mongoose';

/**
 * Safely escapes special regular expression characters from user search queries
 * and limits search string length to prevent ReDoS.
 * @param {string} str - Search string
 * @param {number} maxLen - Maximum length (default: 100)
 * @returns {string} - Escaped string safe for RegExp
 */
export const escapeRegex = (str, maxLen = 100) => {
  if (!str || typeof str !== 'string') return '';
  return str.trim().slice(0, maxLen).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

/**
 * Validates whether a given string is a valid MongoDB ObjectId.
 * @param {string} id
 * @returns {boolean}
 */
export const isValidObjectId = (id) => {
  if (id instanceof mongoose.Types.ObjectId) return true;
  if (!id || typeof id !== 'string') return false;
  return mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id;
};

/**
 * Intentional, user-facing application error whose message is safe to return in production.
 */
export class AppError extends Error {
  constructor(message, statusCode = 400, expose = true) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.expose = expose;
  }
}

/**
 * Formats a safe error response for controllers.
 * In production, returns generic server error message without exposing database/stack details,
 * unless the error is an explicit AppError with expose=true.
 * @param {object} res - Express response
 * @param {Error} error - Thrown error
 * @param {string} customMsg - Optional friendly message
 * @param {number} defaultStatus - Default HTTP status code (500)
 */
export const handleControllerError = (res, error, customMsg = '', defaultStatus = 500) => {
  if (error?.name === 'VersionError' || error?.code === 11000 || error?.code === 112)
    return res.status(409).json({ success:false, message:'Duplicate or concurrent change. Refresh before trying again.' });
  if (error?.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: Object.values(error.errors || {}).map(e => e.message).join(', ') || 'Validation failed'
    });
  }
  const isProd = process.env.NODE_ENV === 'production';
  console.error('Controller Error:', error?.stack || error?.message || error);

  if (error?.name === 'CastError' && error?.kind === 'ObjectId') {
    return res.status(400).json({
      success: false,
      message: 'Invalid ID format'
    });
  }

  if (error?.expose && error?.statusCode) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message
    });
  }

  const statusCode = error?.statusCode || defaultStatus;
  const message = isProd
    ? 'Internal server error. Please try again later.'
    : (error?.message || customMsg || 'Internal server error. Please try again later.');

  return res.status(statusCode).json({
    success: false,
    message
  });
};
