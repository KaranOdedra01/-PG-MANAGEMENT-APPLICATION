import PGSettings from '../models/PGSettings.js';
import PG from '../models/PG.js';
import { logActivity } from '../utils/activityLogger.js';
import { handleControllerError } from '../utils/sanitize.js';

// @desc    Get PG Settings (strictly scoped to current PG)
// @route   GET /api/settings
// @access  Private (All roles)
export const getSettings = async (req, res) => {
  try {
    const settings = await PGSettings.getSettings(req.pgId, {
      hostelName: req.pg?.name || 'StayDesk PG & Co-Living'
    });
    const data = settings.toObject ? settings.toObject() : { ...settings };
    data.pgCode = req.pg?.code || '';
    data.pgName = req.pg?.name || data.hostelName;
    return res.json({ success: true, data });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch PG settings');
  }
};

// @desc    Update PG Settings (strictly scoped to current PG)
// @route   PUT /api/settings
// @access  Private (Admin only)
export const updateSettings = async (req, res) => {
  try {
    const {
      hostelName, tagline, address, phone, email,
      upiId, upiName, lateFeePerDay, dueDayOfMonth, gracePeriodDays,
      defaultElectricityFee, defaultMaintenanceFee,
      gateOpeningTime, gateClosingTime,
      visitingHoursStart, visitingHoursEnd, silentHoursStart, silentHoursEnd,
      wifiSsid, wifiDetails, emergencyContacts, generalRules
    } = req.body;
    const settings = await PGSettings.getSettings(req.pgId, {
      hostelName: req.pg?.name || 'StayDesk PG & Co-Living'
    });
    if (hostelName !== undefined) settings.hostelName = hostelName.trim();
    if (tagline !== undefined) settings.tagline = tagline.trim();
    if (address !== undefined) settings.address = address.trim();
    if (phone !== undefined) settings.phone = phone.trim();
    if (email !== undefined) settings.email = email.trim();
    if (upiId !== undefined) settings.upiId = upiId.trim();
    if (upiName !== undefined) settings.upiName = upiName.trim();
    if (lateFeePerDay !== undefined) settings.lateFeePerDay = lateFeePerDay;
    if (dueDayOfMonth !== undefined) settings.dueDayOfMonth = dueDayOfMonth;
    if (gracePeriodDays !== undefined) settings.gracePeriodDays = gracePeriodDays;
    if (defaultElectricityFee !== undefined) settings.defaultElectricityFee = defaultElectricityFee;
    if (defaultMaintenanceFee !== undefined) settings.defaultMaintenanceFee = defaultMaintenanceFee;
    if (gateOpeningTime !== undefined) settings.gateOpeningTime = gateOpeningTime;
    if (gateClosingTime !== undefined) settings.gateClosingTime = gateClosingTime;
    if (visitingHoursStart !== undefined) settings.visitingHoursStart = visitingHoursStart;
    if (visitingHoursEnd !== undefined) settings.visitingHoursEnd = visitingHoursEnd;
    if (silentHoursStart !== undefined) settings.silentHoursStart = silentHoursStart;
    if (silentHoursEnd !== undefined) settings.silentHoursEnd = silentHoursEnd;
    if (wifiSsid !== undefined) settings.wifiSsid = wifiSsid.trim();
    if (wifiDetails !== undefined) settings.wifiDetails = wifiDetails.trim();
    if (emergencyContacts) {
      settings.emergencyContacts = {
        ambulance: emergencyContacts.ambulance !== undefined ? emergencyContacts.ambulance.trim() : (settings.emergencyContacts?.ambulance || ''),
        police: emergencyContacts.police !== undefined ? emergencyContacts.police.trim() : (settings.emergencyContacts?.police || ''),
        wardenPhone: emergencyContacts.wardenPhone !== undefined ? emergencyContacts.wardenPhone.trim() : (settings.emergencyContacts?.wardenPhone || ''),
        nearestHospital: emergencyContacts.nearestHospital !== undefined ? emergencyContacts.nearestHospital.trim() : (settings.emergencyContacts?.nearestHospital || '')
      };
    }
    if (generalRules && Array.isArray(generalRules)) {
      settings.generalRules = generalRules.filter(r => typeof r === 'string' && r.trim()).map(r => r.trim());
    }
    await settings.save();

    if (hostelName !== undefined && settings.hostelName) {
      await PG.findByIdAndUpdate(req.pgId, { name: settings.hostelName });
    }

    await logActivity({
      user: req.user,
      pgId: req.pgId,
      action: 'UPDATE_PG_SETTINGS',
      entity: 'PGSettings',
      entityId: settings._id,
      description: 'Admin updated PG settings'
    });

    const data = settings.toObject ? settings.toObject() : { ...settings };
    data.pgCode = req.pg?.code || '';
    data.pgName = settings.hostelName || req.pg?.name || '';
    return res.json({ success: true, message: 'PG settings updated successfully', data });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to update PG settings');
  }
};
