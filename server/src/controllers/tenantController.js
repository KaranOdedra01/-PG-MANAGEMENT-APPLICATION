import mongoose from 'mongoose';
import crypto from 'crypto';
import User from '../models/User.js';
import { allocateMemberId } from '../models/PG.js';
import Room from '../models/Room.js';
import { MealSubscription } from '../models/Mess.js';
import Tenant from '../models/Tenant.js';
import Notification from '../models/Notification.js';
import { logActivity } from '../utils/activityLogger.js';
import { withTransaction } from '../utils/transaction.js';
import { escapeRegex, isValidObjectId, handleControllerError, AppError } from '../utils/sanitize.js';

const maskIdProof = (value) => {
  if (!value || typeof value !== 'string') return '';
  if (value.length <= 4) return '•'.repeat(value.length);
  return `${'•'.repeat(Math.min(8, value.length - 4))}${value.slice(-4)}`;
};

// @desc    Get all tenants with search, pagination & filters
// @route   GET /api/tenants
// @access  Private (Admin & Staff)
export const getTenants = async (req, res) => {
  try {
    const { status, roomNumber, search } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const query = { pgId: req.pgId, isActive: { $ne: false } };

    if (status && status !== 'all') {
      const allowedStatuses = ['active', 'notice-period', 'checked-out'];
      if (typeof status !== 'string' || !allowedStatuses.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid tenant status filter' });
      }
      query.status = status;
    }
    if (roomNumber && roomNumber !== 'all' && typeof roomNumber === 'string') {
      query.roomNumber = roomNumber.trim().toUpperCase();
    }
    if (search && typeof search === 'string') {
      const q = escapeRegex(search);
      const matchingUsers = await User.find({
        pgId: req.pgId,
        memberId: { $regex: q, $options: 'i' }
      }).select('_id').lean();
      query.$or = [
        { name: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
        { phone: { $regex: q, $options: 'i' } },
        { roomNumber: { $regex: q, $options: 'i' } },
        ...(matchingUsers.length ? [{ userId: { $in: matchingUsers.map(u => u._id) } }] : [])
      ];
    }

    const [total, rawTenants] = await Promise.all([
      Tenant.countDocuments(query),
      Tenant.find(query)
        .populate('roomId', 'roomNumber floor type rent status')
        .populate('userId', 'name email phone avatar memberId pgCode isActive mustChangePassword')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
    ]);

    const tenants = req.user.role === 'staff'
      ? rawTenants.map(t => ({ ...t, idProofNumber: maskIdProof(t.idProofNumber) }))
      : rawTenants;

    return res.json({
      success: true,
      data: tenants,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch tenants');
  }
};

// @desc    Get single tenant by ID (with IDOR protection)
// @route   GET /api/tenants/:id
// @access  Private
export const getTenantById = async (req, res) => {
  try {
    const { id } = req.params;
    let tenant = null;

    if (isValidObjectId(id)) {
      tenant = await Tenant.findOne({ _id: id, pgId: req.pgId })
        .populate('roomId', 'roomNumber floor type rent amenities')
        .populate('userId', 'name email phone avatar memberId pgCode isActive');
    }

    if (!tenant && isValidObjectId(id)) {
      // Fallback search by userId
      tenant = await Tenant.findOne({ pgId: req.pgId, userId: id, isActive:true, status:{$in:['active','notice-period']} })
        .populate('roomId', 'roomNumber floor type rent amenities')
        .populate('userId', 'name email phone avatar memberId pgCode isActive');
    }

    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Tenant record not found' });
    }

    // IDOR Protection: Tenant can only view their own record
    if (req.user.role === 'tenant' && tenant.userId?._id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You can only view your own tenant profile'
      });
    }

    return res.json({
      success: true,
      data: tenant
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch tenant profile');
  }
};

// @desc    Onboard a new tenant to a room (Transactional & Secure Password)
// @route   POST /api/tenants/onboard
// @access  Private (Admin & Staff)
export const onboardTenant = async (req, res) => {
  try {
    const { 
      name, 
      email, 
      phone, 
      password, 
      roomId, 
      securityDeposit = 10000, 
      idProofType = 'Aadhaar',
      idProofNumber = '',
      checkInDate,
      emergencyContact 
    } = req.body;

    if (!roomId || !isValidObjectId(roomId)) {
      return res.status(400).json({ success: false, message: 'Valid target roomId is required' });
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Generate secure temporary password if none supplied
    const isGeneratedPassword = !password;
    const initialPassword = password || `Temp@${crypto.randomBytes(9).toString('base64url')}`;

    const result = await withTransaction(async (session) => {
      // 1. Verify Target Room belongs to this PG
      const roomQuery = Room.findOne({ _id: roomId, pgId: req.pgId });
      if (session) roomQuery.session(session);
      const room = await roomQuery;

      if (!room) {
        throw new AppError('Target room not found', 404);
      }

      if (room.status === 'maintenance') {
        throw new AppError(`Room ${room.roomNumber} is currently under maintenance.`, 400);
      }

      if (room.occupiedBeds >= room.capacity) {
        throw new AppError(`Room ${room.roomNumber} is at full capacity (${room.capacity}/${room.capacity} beds occupied)`, 409);
      }

      // 2. Find or Create User Account scoped strictly to this PG
      const userQuery = User.findOne({ pgId: req.pgId, email: normalizedEmail });
      if (session) userQuery.session(session);
      let user = await userQuery;

      if (user) {
        if (user.role !== 'tenant') throw new AppError('Use a resident account for this stay.', 400);
        // Check if user is already an active tenant
        const activeTenantQuery = Tenant.findOne({ pgId: req.pgId, userId: user._id, status: { $in: ['active', 'notice-period'] }, isActive: true });
        if (session) activeTenantQuery.session(session);
        const activeTenant = await activeTenantQuery;

        if (activeTenant) {
          throw new AppError(`User with email ${normalizedEmail} is already active in Room #${activeTenant.roomNumber}`, 409);
        }
        user.name = name.trim();
        user.roomId = room._id;
        user.roomNumber = room.roomNumber;
        user.phone = phone || user.phone;
        user.isActive = true;
        if (!user.memberId) {
          user.memberId = await allocateMemberId(req.pgId, 'tenant', session);
        }
        if (isGeneratedPassword) {
          user.password = initialPassword;
          user.mustChangePassword = true;
        }
        if (emergencyContact) {
          user.emergencyContact = {
            name: emergencyContact.name !== undefined ? emergencyContact.name : (user.emergencyContact?.name || ''),
            phone: emergencyContact.phone !== undefined ? emergencyContact.phone : (user.emergencyContact?.phone || ''),
            relation: emergencyContact.relation !== undefined ? emergencyContact.relation : (user.emergencyContact?.relation || '')
          };
        }
        await user.save({ session });
      } else {
        const memberId = await allocateMemberId(req.pgId, 'tenant', session);
        const createdUsers = await User.create([{
          pgId: req.pgId,
          pgCode: req.pg.code,
          memberId,
          name: name.trim(),
          email: normalizedEmail,
          password: initialPassword,
          role: 'tenant',
          phone: phone.trim(),
          roomId: room._id,
          roomNumber: room.roomNumber,
          isActive: true,
          mustChangePassword: isGeneratedPassword,
          emergencyContact: emergencyContact || { name: '', phone: '', relation: '' }
        }], { session });
        user = createdUsers[0];
      }

      // 3. Find available bed in room (Strict Consistency Guard: Real bed slot required)
      if (!room.beds || room.beds.length === 0) {
        throw new AppError(`Room #${room.roomNumber} has no configured beds.`, 400);
      }

      const freeBed = room.beds.find(b => !b.isOccupied);
      if (!freeBed) {
        throw new AppError(`Room #${room.roomNumber} has no available bed slots.`, 409);
      }

      freeBed.isOccupied = true;
      freeBed.tenantId = user._id;
      const assignedBed = freeBed.bedNumber;

      // 4. Create Tenant Document
      const createdTenants = await Tenant.create([{
        pgId: req.pgId,
        userId: user._id,
        roomId: room._id,
        roomNumber: room.roomNumber,
        bedNumber: assignedBed,
        name: name.trim(),
        email: normalizedEmail,
        phone: phone.trim(),
        checkInDate: checkInDate ? new Date(checkInDate) : new Date(),
        checkOutDate: null,
        securityDeposit: Number(securityDeposit),
        monthlyRent: Number(room.rent),
        idProofType,
        idProofNumber: idProofNumber || '',
        emergencyContact: emergencyContact || { name: 'Guardian', phone: phone, relation: 'Parent' },
        status: 'active',
        isActive: true
      }], { session });
      const newTenant = createdTenants[0];

      // 5. Update Room occupancy & bed links (pre-save syncs occupiedBeds and status)
      await room.save({ session });

      // 6. Create in-app Notification
      await Notification.create([{
        pgId: req.pgId,
        recipient: user._id,
        type: 'room',
        title: `Welcome to ${req.pg.name}!`,
        message: `You have been assigned to Room #${room.roomNumber} (${assignedBed}). PG Code: ${req.pg.code} · Member ID: ${user.memberId}. Monthly rent: ₹${room.rent.toLocaleString()}.`,
        link: '/dashboard'
      }], { session });

      return { newTenant, room, assignedBed, user, temporaryPassword: isGeneratedPassword ? initialPassword : null };
    });

    await logActivity({
      user: req.user,
      pgId: req.pgId,
      action: 'ONBOARD_TENANT',
      entity: 'Tenant',
      entityId: result.newTenant._id,
      description: `Onboarded tenant ${result.newTenant.name} (${result.user.memberId}) into Room ${result.room.roomNumber} (${result.assignedBed})`
    });

    return res.status(201).json({
      success: true,
      message: `Tenant ${name} onboarded successfully to Room #${result.room.roomNumber} (${result.assignedBed})`,
      data: {
        ...result.newTenant.toObject(),
        memberId: result.user.memberId,
        pgCode: req.pg.code,
        pgName: req.pg.name,
        temporaryPassword: result.temporaryPassword
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to onboard tenant');
  }
};

// @desc    Update tenant details
// @route   PUT /api/tenants/:id
// @access  Private (Admin & Staff)
export const updateTenant = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }

    const { phone, securityDeposit, emergencyContact, idProofType, idProofNumber, status } = req.body;

    const tenant = await Tenant.findOne({ _id: id, pgId: req.pgId });
    if (!tenant || tenant.isActive === false) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }

    if (tenant.status === 'checked-out' || status === 'checked-out')
      return res.status(409).json({success:false, message:'Use the checkout action for current stays.'});
    if (phone) tenant.phone = phone.trim();
    if (securityDeposit !== undefined && req.user.role === 'admin') {
      tenant.securityDeposit = Number(securityDeposit);
    }
    if (emergencyContact) {
      tenant.emergencyContact = {
        name: emergencyContact.name !== undefined ? emergencyContact.name.trim() : (tenant.emergencyContact?.name || ''),
        phone: emergencyContact.phone !== undefined ? emergencyContact.phone.trim() : (tenant.emergencyContact?.phone || ''),
        relation: emergencyContact.relation !== undefined ? emergencyContact.relation.trim() : (tenant.emergencyContact?.relation || '')
      };
    }
    if (idProofType) tenant.idProofType = idProofType;
    if (idProofNumber !== undefined) tenant.idProofNumber = idProofNumber.trim();
    if (status) {
      if (status !== 'notice-period') {
        return res.status(400).json({
          success: false,
          message: 'Direct status change is only allowed for notice-period. Use the checkout endpoint to check out a tenant.'
        });
      }
      tenant.status = status;
    }

    await withTransaction(async (session) => {
      await tenant.save({ session });
      if (phone && tenant.userId) {
        await User.findOneAndUpdate({ _id: tenant.userId, pgId: req.pgId }, { phone: phone.trim() }, { session });
      }
    });

    await logActivity({
      user: req.user,
      action: 'UPDATE_TENANT',
      entity: 'Tenant',
      entityId: tenant._id,
      description: `Updated profile details for tenant ${tenant.name}`
    });

    return res.json({
      success: true,
      message: 'Tenant details updated successfully',
      data: tenant
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to update tenant');
  }
};

// @desc    Check-out tenant and free room bed (Transactional)
// @route   POST /api/tenants/:id/checkout
// @access  Private (Admin & Staff)
export const checkoutTenant = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }

    const tenant = await withTransaction(async (session) => {
      const tenantQuery = Tenant.findOne({ _id: id, pgId: req.pgId });
      if (session) tenantQuery.session(session);
      const t = await tenantQuery;

      if (!t) {
        throw new AppError('Tenant not found', 404);
      }

      if (t.status !== 'checked-out') await endStay(t, session, false);
      return t;
    });

    await logActivity({
      user: req.user,
      action: 'CHECKOUT_TENANT',
      entity: 'Tenant',
      entityId: tenant._id,
      description: `Checked out tenant ${tenant.name} from Room #${tenant.roomNumber}`
    });

    return res.json({
      success: true,
      message: `Tenant ${tenant.name} checked out successfully. Room #${tenant.roomNumber} bed slot is now available.`,
      data: tenant
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to checkout tenant');
  }
};

// @desc    Soft Delete Tenant Record (Preserves Financial & Historical Records)
// @route   DELETE /api/tenants/:id
// @access  Private (Admin Only)
export const deleteTenant = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }

    const tenant = await Tenant.findOne({ _id: id, pgId: req.pgId });

    if (!tenant) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }

    await withTransaction(async (session) => {
      const current = await Tenant.findOne({ _id: id, pgId: req.pgId }).session(session);
      if (!current || !current.isActive) return;
      await endStay(current, session, true);
    });

    await logActivity({
      user: req.user,
      action: 'SOFT_DELETE_TENANT',
      entity: 'Tenant',
      entityId: id,
      description: `Archived/soft-deleted tenant record for ${tenant.name}`
    });

    return res.json({
      success: true,
      message: `Tenant record for ${tenant.name} archived successfully`
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to delete tenant');
  }
};


// A historical stay must never clear a later resident assignment.
async function endStay(stay, session, archive) {
  if (stay.status !== 'checked-out') {
    const room = await Room.findOne({ _id: stay.roomId, pgId: stay.pgId }).session(session);
    const bed = room?.beds?.find(b => String(b.tenantId) === String(stay.userId));
    if (!bed) throw new Error('Room assignment mismatch. Reconcile this stay before checkout.');
    bed.isOccupied = false;
    bed.tenantId = null;
    await room.save({session});
    const user = await User.findOneAndUpdate(
      { _id: stay.userId, pgId: stay.pgId, roomId: stay.roomId },
      { roomId: null, roomNumber: '', ...(archive && { isActive: false }) }, {session});
    if (!user) throw new Error('Account assignment has changed. Refresh and try again.');
    await MealSubscription.updateOne({pgId:stay.pgId,userId:stay.userId}, {isActive:false}, {session});
    stay.status = 'checked-out';
    stay.checkOutDate = new Date();
  }
  if (archive) {
    if (stay.status === 'checked-out') {
      const otherCurrentStay = await Tenant.exists({
        pgId: stay.pgId, userId: stay.userId,
        isActive: true,
        status: { $in: ['active', 'notice-period'] },
        _id: { $ne: stay._id }
      }).session(session);
      if (!otherCurrentStay) {
        await User.findOneAndUpdate({ _id: stay.userId, pgId: stay.pgId }, { isActive: false }, { session });
      }
    }
    stay.isActive = false;
    stay.deletedAt = new Date();
  }
  await stay.save({session});
}
