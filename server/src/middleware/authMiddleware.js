import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import PG from '../models/PG.js';
import { getJwtSecret } from '../config/env.js';

export const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const secret = getJwtSecret();
      const decoded = jwt.verify(token, secret);
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        return res.status(401).json({ 
          success: false, 
          message: 'Not authorized: User account no longer exists' 
        });
      }

      if (!user.isActive) {
        return res.status(401).json({ 
          success: false, 
          message: 'Not authorized: Account is deactivated. Please contact administration.' 
        });
      }

      if (user.passwordChangedAt && decoded.iat && decoded.iat * 1000 < new Date(user.passwordChangedAt).getTime()) {
        return res.status(401).json({
          success: false,
          message: 'Password was recently changed. Please login again.'
        });
      }

      if (!user.pgId) {
        return res.status(401).json({
          success: false,
          message: 'Not authorized: Account is not linked to a PG workspace'
        });
      }

      if (decoded.pgId && String(decoded.pgId) !== String(user.pgId)) {
        return res.status(401).json({
          success: false,
          message: 'Not authorized: PG workspace session mismatch. Please login again.'
        });
      }

      const pg = await PG.findById(user.pgId).select('name code isActive').lean();
      if (!pg || !pg.isActive) {
        return res.status(401).json({
          success: false,
          message: 'Not authorized: This PG workspace is inactive or no longer exists'
        });
      }

      req.user = user;
      req.pgId = pg._id;
      req.pg = pg;
      return next();
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        return res.status(401).json({ 
          success: false, 
          message: 'Session expired, please login again' 
        });
      }
      return res.status(401).json({ 
        success: false, 
        message: 'Not authorized: Invalid or malformed authentication token' 
      });
    }
  }

  return res.status(401).json({ 
    success: false, 
    message: 'Not authorized: No authentication token provided' 
  });
};

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied: Role '${req.user ? req.user.role : 'unauthenticated'}' is not authorized to access this resource`
      });
    }
    next();
  };
};
