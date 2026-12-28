import express from 'express';
import {
  register,
  registerPg,
  lookupPgByCode,
  login,
  getMe,
  getDemoAccounts,
  createPrivilegedUser,
  changePassword,
  getStaffList,
  updateProfile,
  updateStaffStatus
} from '../controllers/authController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  registerSchema,
  registerPgSchema,
  loginSchema,
  createUserSchema,
  changePasswordSchema,
  updateProfileSchema,
  updateStaffStatusSchema,
  idParamsSchema
} from '../validators/index.js';

const router = express.Router();

router.get('/pg/:code', lookupPgByCode);
router.post('/register-pg', validate(registerPgSchema), registerPg);
router.post('/register', validate(registerSchema), register);
router.post('/login', validate(loginSchema), login);
router.post('/change-password', protect, validate(changePasswordSchema), changePassword);
router.post('/users', protect, authorize('admin'), validate(createUserSchema), createPrivilegedUser);
router.patch('/users/:id/status', protect, authorize('admin'), validate(idParamsSchema, 'params'), validate(updateStaffStatusSchema), updateStaffStatus);
router.get('/staff', protect, authorize('admin', 'staff'), getStaffList);
router.get('/me', protect, getMe);
router.get('/demo-accounts', getDemoAccounts);
router.patch('/profile', protect, validate(updateProfileSchema), updateProfile);

export default router;
