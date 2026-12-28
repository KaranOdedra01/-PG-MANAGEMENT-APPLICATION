import express from 'express';
import { getSettings, updateSettings } from '../controllers/settingsController.js';
import { protect, authorize } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { updateSettingsSchema } from '../validators/index.js';

const router = express.Router();
router.get('/', protect, getSettings);
router.put('/', protect, authorize('admin'), validate(updateSettingsSchema), updateSettings);
export default router;

