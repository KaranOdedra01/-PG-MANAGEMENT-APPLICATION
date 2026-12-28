import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import PG, { normalizePgCode, generateUniquePgCode, allocateMemberId } from '../models/PG.js';
import PGSettings from '../models/PGSettings.js';
import { getJwtSecret, config } from '../config/env.js';
import { logActivity } from '../utils/activityLogger.js';
import { withTransaction } from '../utils/transaction.js';
import { isValidObjectId, handleControllerError, AppError } from '../utils/sanitize.js';

const generateToken = (user) => {
  const secret = getJwtSecret();
  return jwt.sign(
    {
      id: user._id,
      role: user.role,
      pgId: user.pgId,
      pgCode: user.pgCode || ''
    },
    secret,
    { expiresIn: config.jwtExpiresIn || '7d' }
  );
};

const formatAuthUser = (user, pgDoc = null) => ({
  _id: user._id,
  pgId: user.pgId,
  pgCode: pgDoc?.code || user.pgCode || '',
  pgName: pgDoc?.name || '',
  memberId: user.memberId || '',
  name: user.name,
  email: user.email,
  role: user.role,
  phone: user.phone,
  avatar: user.avatar,
  roomId: user.roomId,
  roomNumber: user.roomNumber,
  mustChangePassword: user.mustChangePassword || false,
  emergencyContact: user.emergencyContact
});

// @desc    Public safe lookup of a PG property by its invite code (name + code only)
// @route   GET /api/auth/pg/:code
// @access  Public
export const lookupPgByCode = async (req, res) => {
  try {
    const code = normalizePgCode(req.params.code);
    if (!code || code.length < 3) {
      return res.status(400).json({ success: false, message: 'Enter a valid PG code.' });
    }
    const pg = await PG.findOne({ code, isActive: true }).select('name code').lean();
    if (!pg) {
      return res.status(404).json({ success: false, message: `No active PG found with code "${code}".` });
    }
    return res.json({
      success: true,
      data: { code: pg.code, name: pg.name }
    });
  } catch (error) {
    return handleControllerError(res, error, 'looking up PG code');
  }
};

// @desc    Register a Brand-New PG Workspace + Owner Admin Account
// @route   POST /api/auth/register-pg
// @access  Public
export const registerPg = async (req, res) => {
  try {
    const { pgName, pgCode, address = '', name, email, password, phone = '' } = req.body;
    const normalizedEmail = email.toLowerCase().trim();
    const requestedCode = normalizePgCode(pgCode || '');

    const result = await withTransaction(async (session) => {
      let finalCode = requestedCode;
      if (finalCode) {
        const existsQuery = PG.exists({ code: finalCode });
        if (session) existsQuery.session(session);
        const taken = await existsQuery;
        if (taken) {
          throw new AppError(`PG code "${finalCode}" is already taken. Choose another code or leave blank to auto-generate.`, 409);
        }
      } else {
        finalCode = await generateUniquePgCode(pgName, session);
      }

      const [pg] = await PG.create([{
        name: pgName.trim(),
        code: finalCode,
        address: address.trim(),
        phone: phone.trim(),
        email: normalizedEmail,
        memberSeq: 1,
        isActive: true
      }], { session });

      const memberId = `${finalCode}-A001`;

      const [adminUser] = await User.create([{
        pgId: pg._id,
        pgCode: finalCode,
        memberId,
        name: name.trim(),
        email: normalizedEmail,
        password,
        role: 'admin',
        phone: phone.trim(),
        mustChangePassword: false
      }], { session });

      pg.ownerId = adminUser._id;
      await pg.save({ session });

      await PGSettings.create([{
        pgId: pg._id,
        hostelName: pg.name,
        address: pg.address,
        phone: pg.phone,
        email: pg.email
      }], { session });

      return { pg, adminUser };
    });

    const token = generateToken(result.adminUser);

    await logActivity({
      user: result.adminUser,
      pgId: result.pg._id,
      action: 'CREATE_PG',
      entity: 'PG',
      entityId: result.pg._id,
      description: `Created PG workspace ${result.pg.name} (${result.pg.code}) with owner ${result.adminUser.name}`
    });

    return res.status(201).json({
      success: true,
      message: `PG workspace "${result.pg.name}" created! Share code ${result.pg.code} with your staff and residents.`,
      data: {
        ...formatAuthUser(result.adminUser, result.pg),
        token
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'creating PG workspace');
  }
};

// @desc    Public Tenant Registration (Requires PG Code, enforces tenant role)
// @route   POST /api/auth/register
// @access  Public
export const register = async (req, res) => {
  try {
    const { pgCode, name, email, password, phone, emergencyContact } = req.body;

    if (!name || !email || !password || !pgCode) {
      return res.status(400).json({
        success: false,
        message: 'PG code, name, email, and password are required'
      });
    }

    const code = normalizePgCode(pgCode);
    const pg = await PG.findOne({ code, isActive: true });
    if (!pg) {
      return res.status(404).json({
        success: false,
        message: `No active PG found with code "${code}". Ask your PG admin for the exact code.`
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const userExists = await User.exists({ pgId: pg._id, email: normalizedEmail });
    if (userExists) {
      return res.status(409).json({
        success: false,
        message: `An account with this email is already registered under ${pg.name} (${pg.code}).`
      });
    }

    const memberId = await allocateMemberId(pg._id, 'tenant');

    // Security: Public registration always forces role = 'tenant'
    const user = await User.create({
      pgId: pg._id,
      pgCode: pg.code,
      memberId,
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'tenant',
      phone: phone || '',
      emergencyContact: emergencyContact || {},
      mustChangePassword: false
    });

    const token = generateToken(user);

    await logActivity({
      user,
      pgId: pg._id,
      action: 'REGISTER',
      entity: 'User',
      entityId: user._id,
      description: `New resident registered: ${user.name} (${memberId})`
    });

    return res.status(201).json({
      success: true,
      message: `Registration successful! Your Resident ID is ${memberId}.`,
      data: {
        ...formatAuthUser(user, pg),
        token
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'user registration');
  }
};

// @desc    Multi-PG Safe Login (supports Member ID, PG Code + Email, or Email with password-first disambiguation)
// @route   POST /api/auth/login
// @access  Public
export const login = async (req, res) => {
  try {
    const rawIdentifier = String(req.body.identifier || req.body.email || '').trim();
    const { password, pgCode } = req.body;

    if (!rawIdentifier || !password) {
      return res.status(400).json({ success: false, message: 'Email or Member ID and password are required' });
    }

    const isMemberId = !rawIdentifier.includes('@');

    // Case 1: Globally unique Member ID (e.g., STAY01-T001) -> 100% unambiguous
    if (isMemberId) {
      const normalizedMemberId = rawIdentifier.toUpperCase();
      const user = await User.findOne({ memberId: normalizedMemberId }).select('+password');
      if (!user) {
        return res.status(401).json({ success: false, message: 'Invalid Member ID or password' });
      }
      if (!user.isActive) {
        return res.status(401).json({ success: false, message: 'Account is deactivated. Please contact administration.' });
      }
      const isMatch = await user.matchPassword(password);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: 'Invalid Member ID or password' });
      }
      const pg = await PG.findById(user.pgId).select('name code isActive').lean();
      if (!pg || !pg.isActive) {
        return res.status(401).json({ success: false, message: 'This PG workspace is currently inactive.' });
      }
      const token = generateToken(user);
      return res.json({
        success: true,
        message: 'Login successful',
        data: { ...formatAuthUser(user, pg), token }
      });
    }

    const normalizedEmail = rawIdentifier.toLowerCase();
    const normalizedCode = normalizePgCode(pgCode || '');

    // Case 2: PG Code + Email -> strictly scoped to that single PG
    if (normalizedCode) {
      const pg = await PG.findOne({ code: normalizedCode, isActive: true }).select('name code isActive').lean();
      if (!pg) {
        return res.status(401).json({ success: false, message: 'Invalid PG code, email, or password' });
      }
      const user = await User.findOne({ pgId: pg._id, email: normalizedEmail }).select('+password');
      if (!user) {
        return res.status(401).json({ success: false, message: 'Invalid PG code, email, or password' });
      }
      if (!user.isActive) {
        return res.status(401).json({ success: false, message: 'Account is deactivated. Please contact administration.' });
      }
      const isMatch = await user.matchPassword(password);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: 'Invalid PG code, email, or password' });
      }
      const token = generateToken(user);
      return res.json({
        success: true,
        message: 'Login successful',
        data: { ...formatAuthUser(user, pg), token }
      });
    }

    // Case 3: Email only (no PG code) -> password-first check prevents leaking which PGs exist for wrong passwords
    const candidates = await User.find({ email: normalizedEmail, isActive: true })
      .select('+password')
      .limit(20);

    if (candidates.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const matchedUsers = [];
    for (const candidate of candidates) {
      const ok = await candidate.matchPassword(password);
      if (ok) matchedUsers.push(candidate);
    }

    if (matchedUsers.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const pgDocs = await PG.find({
      _id: { $in: matchedUsers.map((u) => u.pgId) },
      isActive: true
    }).select('name code isActive').lean();
    const pgMap = new Map(pgDocs.map((p) => [String(p._id), p]));

    const activeMatches = matchedUsers.filter((u) => pgMap.has(String(u.pgId)));
    if (activeMatches.length === 0) {
      return res.status(401).json({ success: false, message: 'Your PG workspace is currently inactive.' });
    }

    // Exactly one matching PG -> log straight in
    if (activeMatches.length === 1) {
      const user = activeMatches[0];
      const pg = pgMap.get(String(user.pgId));
      const token = generateToken(user);
      return res.json({
        success: true,
        message: 'Login successful',
        data: { ...formatAuthUser(user, pg), token }
      });
    }

    // Multiple PGs matched the SAME email & password -> ask user to pick their PG workspace
    return res.status(409).json({
      success: false,
      code: 'PG_SELECTION_REQUIRED',
      message: 'Multiple PG accounts match this email and password. Select your PG property to continue.',
      matches: activeMatches.map((u) => {
        const pg = pgMap.get(String(u.pgId));
        return {
          pgCode: pg.code,
          pgName: pg.name,
          memberId: u.memberId || '',
          name: u.name,
          role: u.role,
          roomNumber: u.roomNumber || ''
        };
      })
    });
  } catch (error) {
    return handleControllerError(res, error, 'login');
  }
};

// @desc    Change Password (for mandatory password change or user preference)
// @route   POST /api/auth/change-password
// @access  Private
export const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!req.user || !isValidObjectId(req.user._id)) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    const user = await User.findOne({ _id: req.user._id, pgId: req.pgId }).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isMatch = await user.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }

    user.password = newPassword;
    user.passwordChangedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
    user.mustChangePassword = false;
    await user.save();

    const token = generateToken(user);

    await logActivity({
      user: req.user,
      pgId: req.pgId,
      action: 'PASSWORD_CHANGE',
      entity: 'User',
      entityId: user._id,
      description: `User ${user.name} changed their password`
    });

    return res.json({
      success: true,
      message: 'Password changed successfully',
      data: { token }
    });
  } catch (error) {
    return handleControllerError(res, error, 'changing password');
  }
};

// @desc    Admin Create Staff / Admin User (Strictly scoped to current PG)
// @route   POST /api/auth/users
// @access  Private (Admin Only)
export const createPrivilegedUser = async (req, res) => {
  try {
    const { name, email, password, role, phone, emergencyContact } = req.body;
    if (!name || !email) {
      return res.status(400).json({ success: false, message: 'Name and email are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const userExists = await User.exists({ pgId: req.pgId, email: normalizedEmail });
    if (userExists) {
      return res.status(409).json({ success: false, message: 'A user with this email already exists in your PG' });
    }

    const generated = !password;
    const initialPassword = password || `PG@${crypto.randomBytes(9).toString('base64url')}`;
    const targetRole = role || 'staff';
    const memberId = await allocateMemberId(req.pgId, targetRole);

    const user = await User.create({
      pgId: req.pgId,
      pgCode: req.pg.code,
      memberId,
      name: name.trim(),
      email: normalizedEmail,
      password: initialPassword,
      role: targetRole,
      phone: phone || '',
      emergencyContact: emergencyContact || {},
      mustChangePassword: true
    });

    await logActivity({
      user: req.user,
      pgId: req.pgId,
      action: 'CREATE_USER',
      entity: 'User',
      entityId: user._id,
      description: `Admin created ${user.role} account: ${user.name} (${memberId})`
    });

    return res.status(201).json({
      success: true,
      message: `${user.role.toUpperCase()} account created successfully`,
      data: {
        _id: user._id,
        pgId: user.pgId,
        pgCode: req.pg.code,
        pgName: req.pg.name,
        memberId: user.memberId,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        isActive: user.isActive,
        mustChangePassword: user.mustChangePassword,
        ...(generated ? { temporaryPassword: initialPassword } : {})
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'creating user');
  }
};

// @desc    Get Current User Profile
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res) => {
  try {
    if (!req.user || !isValidObjectId(req.user._id)) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }
    const user = await User.findOne({ _id: req.user._id, pgId: req.pgId }).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({
      success: true,
      data: formatAuthUser(user, req.pg)
    });
  } catch (error) {
    return handleControllerError(res, error, 'fetching profile');
  }
};

// @desc    Get Demo Accounts Info (Disabled in Production unless DEMO_MODE=true)
// @route   GET /api/auth/demo-accounts
// @access  Public
export const getDemoAccounts = async (req, res) => {
  if (!config.demoMode) {
    return res.status(403).json({
      success: false,
      message: 'Demo accounts are disabled in production environment'
    });
  }

  res.json({
    success: true,
    data: [
      { role: 'admin', pgCode: 'STAY01', pgName: 'StayDesk Executive PG', email: 'admin@pg.com', memberId: 'STAY01-A001', password: 'Password@123', label: 'Admin · STAY01' },
      { role: 'staff', pgCode: 'STAY01', pgName: 'StayDesk Executive PG', email: 'staff@pg.com', memberId: 'STAY01-S002', password: 'Password@123', label: 'Staff · STAY01' },
      { role: 'tenant', pgCode: 'STAY01', pgName: 'StayDesk Executive PG', email: 'rahul@pg.com', memberId: 'STAY01-T003', password: 'Password@123', label: 'Rahul · STAY01' },
      { role: 'admin', pgCode: 'LEAF02', pgName: 'Greenleaf Residency', email: 'admin@greenleaf.app', memberId: 'LEAF02-A001', password: 'Password@123', label: 'Admin · LEAF02' },
      { role: 'tenant', pgCode: 'LEAF02', pgName: 'Greenleaf Residency', email: 'rahul@pg.com', memberId: 'LEAF02-T003', password: 'Password@123', label: 'Rahul · LEAF02' }
    ]
  });
};

// @desc    Get active Staff and Admin users for current PG only
// @route   GET /api/auth/staff
// @access  Private
export const getStaffList = async (req, res) => {
  try {
    const includeInactive = req.user.role === 'admin' && req.query.includeInactive === 'true';
    const filter = {
      pgId: req.pgId,
      role: { $in: ['staff', 'admin'] },
      ...(includeInactive ? {} : { isActive: true })
    };
    const staff = await User.find(filter)
      .select('name email role phone memberId pgCode isActive mustChangePassword createdAt')
      .sort({ isActive: -1, role: 1, name: 1 })
      .lean();
    return res.json({
      success: true,
      data: staff
    });
  } catch (error) {
    return handleControllerError(res, error, 'fetching staff list');
  }
};

// @desc    Update current user profile (name, phone, emergencyContact)
// @route   PATCH /api/auth/profile
// @access  Private (All roles)
export const updateProfile = async (req, res) => {
  try {
    if (!req.user || !isValidObjectId(req.user._id)) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }

    const { name, phone, emergencyContact } = req.body;

    if (name !== undefined && (!name || name.trim().length < 2)) {
      return res.status(400).json({ success: false, message: 'Name must be at least 2 characters' });
    }

    const user = await User.findOne({ _id: req.user._id, pgId: req.pgId });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name) user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (emergencyContact) {
      user.emergencyContact = {
        name: emergencyContact.name !== undefined ? emergencyContact.name.trim() : (user.emergencyContact?.name || ''),
        phone: emergencyContact.phone !== undefined ? emergencyContact.phone.trim() : (user.emergencyContact?.phone || ''),
        relation: emergencyContact.relation !== undefined ? emergencyContact.relation.trim() : (user.emergencyContact?.relation || '')
      };
    }

    await user.save();

    await logActivity({
      user: req.user,
      pgId: req.pgId,
      action: 'UPDATE_PROFILE',
      entity: 'User',
      entityId: user._id,
      description: `User ${user.name} updated their profile`
    });

    return res.json({
      success: true,
      message: 'Profile updated successfully',
      data: formatAuthUser(user, req.pg)
    });
  } catch (error) {
    return handleControllerError(res, error, 'updating profile');
  }
};

// @desc    Toggle staff/admin active status (Strictly scoped to current PG)
// @route   PATCH /api/auth/users/:id/status
// @access  Private (Admin only)
export const updateStaffStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (req.user._id.toString() === id.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot deactivate your own account' });
    }

    const targetUser = await User.findOne({ _id: id, pgId: req.pgId });
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (targetUser.role === 'tenant') {
      return res.status(400).json({ success: false, message: 'This endpoint is for staff and admin accounts only. Use tenant checkout/management for tenants.' });
    }

    const { isActive } = req.body;
    if (targetUser.role === 'admin' && isActive === false && targetUser.isActive) {
      const otherActiveAdmins = await User.countDocuments({
        pgId: req.pgId,
        role: 'admin',
        isActive: true,
        _id: { $ne: targetUser._id }
      });
      if (otherActiveAdmins === 0) {
        return res.status(409).json({
          success: false,
          message: 'Cannot deactivate the last active admin account in this PG'
        });
      }
    }

    targetUser.isActive = isActive;
    await targetUser.save();

    await logActivity({
      user: req.user,
      pgId: req.pgId,
      action: targetUser.isActive ? 'ACTIVATE_STAFF' : 'DEACTIVATE_STAFF',
      entity: 'User',
      entityId: targetUser._id,
      description: `Admin ${req.user.name} ${targetUser.isActive ? 'activated' : 'deactivated'} ${targetUser.role} account ${targetUser.name}`
    });

    return res.json({
      success: true,
      message: `Staff account ${targetUser.isActive ? 'activated' : 'deactivated'} successfully`,
      data: {
        _id: targetUser._id,
        name: targetUser.name,
        email: targetUser.email,
        memberId: targetUser.memberId,
        role: targetUser.role,
        isActive: targetUser.isActive
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'updating staff status');
  }
};
