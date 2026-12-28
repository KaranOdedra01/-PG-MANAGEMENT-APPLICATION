import { MessMenu, MealSubscription, MealAttendance } from '../models/Mess.js';
import Tenant from '../models/Tenant.js';
import { getPropertyToday, isValidCalendarDate } from '../utils/billing.js';
import { logActivity } from '../utils/activityLogger.js';
import { handleControllerError } from '../utils/sanitize.js';

const defaultDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const STARTER_WEEKLY_MENU = [
  { day: 'Monday', breakfast: 'Poha, Boiled Eggs / Banana, Tea/Coffee', lunch: 'Dal Makhani, Mix Veg, Roti, Jeera Rice, Curd', snacks: 'Veg Sandwich & Ginger Chai', dinner: 'Aloo Gobi, Chana Dal, Chapati, Steamed Rice, Gulab Jamun', specialNote: 'Dessert Included' },
  { day: 'Tuesday', breakfast: 'Aloo Paratha with Curd & Pickle, Tea', lunch: 'Rajma Masala, Aloo Shimla Mirch, Roti, Basmati Rice, Salad', snacks: 'Samosa with Green & Tamarind Chutney', dinner: 'Kadhai Paneer / Egg Curry, Tarka Dal, Roti, Rice', specialNote: 'Special Paneer Day' },
  { day: 'Wednesday', breakfast: 'Idli Sambar & Coconut Chutney, Filter Coffee', lunch: 'Chole Masala, Bhature / Puri, Jeera Rice, Boondi Raita', snacks: 'White Sauce Pasta & Cold Coffee', dinner: 'Soyabean Curry, Moong Dal, Roti, Rice, Kheer', specialNote: 'South Indian Breakfast' },
  { day: 'Thursday', breakfast: 'Methi Thepla, Chhundo / Pickle, Masala Chai', lunch: 'Kadhi Pakoda, Aloo Bhindi Fry, Steamed Rice, Roti', snacks: 'Bhel Puri & Lemon Iced Tea', dinner: 'Matar Paneer, Yellow Dal Tadka, Butter Roti, Pulao', specialNote: 'Light Lunch' },
  { day: 'Friday', breakfast: 'Bread Omelette / Veg Cheese Toast, Tea/Coffee', lunch: 'Dal Fry, Sev Tameta, Rice, Phulka Roti, Salad', snacks: 'Vada Pav with Fried Green Chillies', dinner: 'Veg Biryani / Paneer Biryani, Veg Raita, Salan, Ice Cream', specialNote: 'Biryani Night' },
  { day: 'Saturday', breakfast: 'Masala Dosa with Sambar & Red Chutney', lunch: 'Baingan Bharta, Dal, Steamed Rice, Roti, Buttermilk', snacks: 'French Fries & Chai', dinner: 'Pav Bhaji with Extra Butter Pav, Pulao, Sweet Lassi', specialNote: 'Street Food Saturday' },
  { day: 'Sunday', breakfast: 'Poori Bhaji, Halwa, Special Tea', lunch: 'Dum Aloo, Dal Tadka, Ghee Rice, Roti, Roasted Papad', snacks: 'Pakodas & Masala Chai', dinner: 'Paneer Butter Masala, Butter Naan, Veg Pulao, Rasgulla', specialNote: 'Sunday Feast' }
];

const getTodayDateString = (dateObj = new Date()) => getPropertyToday(dateObj);

// @desc    Get Weekly Mess Timetable for current PG
// @route   GET /api/mess/menu
// @access  Private
export const getWeeklyMenu = async (req, res) => {
  try {
    const menu = await MessMenu.find({ pgId: req.pgId });
    menu.sort((a, b) => defaultDays.indexOf(a.day) - defaultDays.indexOf(b.day));

    return res.json({
      success: true,
      data: menu
    });
  } catch (error) {
    return handleControllerError(res, error, 'fetching mess menu');
  }
};

// @desc    Seed a starter 7-day mess menu template for a new PG
// @route   POST /api/mess/menu/seed-template
// @access  Private (Admin & Staff)
export const seedMenuTemplate = async (req, res) => {
  try {
    const ops = STARTER_WEEKLY_MENU.map((entry) => ({
      updateOne: {
        filter: { pgId: req.pgId, day: entry.day },
        update: { $setOnInsert: { ...entry, pgId: req.pgId } },
        upsert: true
      }
    }));
    await MessMenu.bulkWrite(ops);
    const menu = await MessMenu.find({ pgId: req.pgId });
    menu.sort((a, b) => defaultDays.indexOf(a.day) - defaultDays.indexOf(b.day));

    await logActivity({
      user: req.user,
      pgId: req.pgId,
      action: 'SEED_MESS_MENU',
      entity: 'MessMenu',
      description: 'Loaded starter 7-day mess menu template'
    });

    return res.status(201).json({
      success: true,
      message: 'Starter 7-day menu loaded. You can customize any day.',
      data: menu
    });
  } catch (error) {
    return handleControllerError(res, error, 'loading mess menu template');
  }
};

// @desc    Update a Day's Mess Menu
// @route   PUT /api/mess/menu
// @access  Private (Admin & Staff)
export const updateWeeklyMenu = async (req, res) => {
  try {
    const { day, breakfast, lunch, snacks, dinner, specialNote } = req.body;

    let menuItem = await MessMenu.findOne({ pgId: req.pgId, day });
    if (!menuItem) {
      menuItem = new MessMenu({ pgId: req.pgId, day });
    }

    if (breakfast) menuItem.breakfast = breakfast.trim();
    if (lunch) menuItem.lunch = lunch.trim();
    if (snacks) menuItem.snacks = snacks.trim();
    if (dinner) menuItem.dinner = dinner.trim();
    if (specialNote !== undefined) menuItem.specialNote = specialNote.trim();

    await menuItem.save();

    await logActivity({
      user: req.user,
      pgId: req.pgId,
      action: 'UPDATE_MESS_MENU',
      entity: 'MessMenu',
      entityId: menuItem._id,
      description: `Updated mess menu for ${day}`
    });

    return res.json({
      success: true,
      message: `Mess menu for ${day} updated successfully`,
      data: menuItem
    });
  } catch (error) {
    return handleControllerError(res, error, 'updating mess menu');
  }
};

// @desc    Get Live Meal Headcount for Date (Defaults to Today)
// @route   GET /api/mess/headcount
// @access  Private
export const getMealHeadcount = async (req, res) => {
  try {
    const rawDate = req.query.date ? String(req.query.date).trim() : getTodayDateString();
    if (!isValidCalendarDate(rawDate)) {
      return res.status(400).json({ success: false, message: 'Date must be a valid calendar date in YYYY-MM-DD format' });
    }
    const targetDate = rawDate;

    const residents = await Tenant.distinct('userId', {
      pgId: req.pgId,
      isActive: true,
      status: { $in: ['active', 'notice-period'] }
    });
    const activeSubscribers = await MealSubscription.find({
      pgId: req.pgId,
      userId: { $in: residents },
      plan: { $ne: 'none' },
      isActive: true
    });

    const activeUserIds = activeSubscribers.map(s => s.userId);

    const attendances = await MealAttendance.find({
      pgId: req.pgId,
      date: targetDate,
      userId: { $in: activeUserIds }
    });

    const attendanceMap = new Map();
    attendances.forEach(a => {
      attendanceMap.set(a.userId.toString(), a);
    });

    let breakfastCount = 0;
    let lunchCount = 0;
    let dinnerCount = 0;

    activeSubscribers.forEach(sub => {
      const record = attendanceMap.get(sub.userId.toString());
      if (record) {
        if (record.breakfast) breakfastCount++;
        if (record.lunch) lunchCount++;
        if (record.dinner) dinnerCount++;
      } else {
        if (sub.plan === 'full') {
          breakfastCount++;
          lunchCount++;
          dinnerCount++;
        } else if (sub.plan === '2-meal') {
          breakfastCount++;
          dinnerCount++;
        }
      }
    });

    return res.json({
      success: true,
      data: {
        date: targetDate,
        totalSubscribers: activeSubscribers.length,
        headcount: {
          breakfast: breakfastCount,
          lunch: lunchCount,
          dinner: dinnerCount
        }
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'calculating meal headcount');
  }
};

// @desc    Get Current Tenant's Meal Subscription & Date-Specific Attendance
// @route   GET /api/mess/my-subscription
// @access  Private (Tenant)
export const getMySubscription = async (req, res) => {
  try {
    const userId = req.user._id;
    const rawDate = req.query.date ? String(req.query.date).trim() : getTodayDateString();
    if (!isValidCalendarDate(rawDate)) {
      return res.status(400).json({ success: false, message: 'Date must be a valid calendar date in YYYY-MM-DD format' });
    }
    const targetDate = rawDate;

    const [sub, attendanceRecord] = await Promise.all([
      MealSubscription.findOne({ pgId: req.pgId, userId }).lean(),
      MealAttendance.findOne({ pgId: req.pgId, userId, date: targetDate }).lean()
    ]);

    const effectivePlan = sub?.plan || 'full';
    const effectiveCharge = sub?.monthlyCharge ?? (effectivePlan === 'full' ? 3500 : effectivePlan === '2-meal' ? 2800 : 0);
    const effectiveDiet = sub?.diet || 'Vegetarian';
    const isSubscribed = effectivePlan !== 'none' && (sub ? sub.isActive : true);

    return res.json({
      success: true,
      data: {
        date: targetDate,
        subscription: {
          plan: effectivePlan,
          monthlyCharge: effectiveCharge,
          diet: effectiveDiet
        },
        todayAttendance: attendanceRecord ? {
          breakfast: attendanceRecord.breakfast,
          lunch: attendanceRecord.lunch,
          dinner: attendanceRecord.dinner
        } : {
          breakfast: isSubscribed,
          lunch: isSubscribed && effectivePlan === 'full',
          dinner: isSubscribed
        }
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'fetching subscription');
  }
};

// @desc    Toggle Date-Specific Meal Attendance (Opt-In or Skip a Meal)
// @route   PATCH /api/mess/attendance
// @access  Private (Tenant)
export const toggleMealAttendance = async (req, res) => {
  try {
    const { mealType, date, attending } = req.body;
    const userId = req.user._id;
    const targetDate = date ? date.trim() : getTodayDateString();

    if (!isValidCalendarDate(targetDate)) {
      return res.status(400).json({ success: false, message: 'Date must be a valid calendar date in YYYY-MM-DD format' });
    }

    if (!['breakfast', 'lunch', 'dinner'].includes(mealType)) {
      return res.status(400).json({ success: false, message: 'Invalid meal type. Choose breakfast, lunch, or dinner.' });
    }

    const sub = await MealSubscription.findOne({ pgId: req.pgId, userId }).lean();
    const effectivePlan = sub?.plan || 'full';
    if (effectivePlan === 'none' || (sub && !sub.isActive)) {
      return res.status(400).json({ success: false, message: 'You are not subscribed to a meal plan.' });
    }
    if (mealType === 'lunch' && effectivePlan === '2-meal') {
      return res.status(400).json({ success: false, message: 'Lunch is not included in the 2-meal plan.' });
    }

    let attendanceRecord = await MealAttendance.findOne({ pgId: req.pgId, userId, date: targetDate });
    if (!attendanceRecord) {
      attendanceRecord = new MealAttendance({
        pgId: req.pgId,
        userId,
        date: targetDate,
        breakfast: true,
        lunch: effectivePlan === 'full',
        dinner: true
      });
    }

    attendanceRecord[mealType] = typeof attending === 'boolean' ? attending : !attendanceRecord[mealType];
    await attendanceRecord.save();

    return res.json({
      success: true,
      message: attendanceRecord[mealType] ? `Opted in for ${mealType} on ${targetDate}` : `Marked skipping ${mealType} on ${targetDate}`,
      data: {
        date: targetDate,
        mealType,
        isAttending: attendanceRecord[mealType],
        attendance: {
          breakfast: attendanceRecord.breakfast,
          lunch: attendanceRecord.lunch,
          dinner: attendanceRecord.dinner
        }
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'toggling meal attendance');
  }
};

// @desc    Update Tenant Meal Plan
// @route   PATCH /api/mess/plan
// @access  Private (Tenant & Admin)
export const updateMealPlan = async (req, res) => {
  try {
    const { plan, diet } = req.body;
    const userId = req.user._id;

    let charge = 3500;
    if (plan === '2-meal') charge = 2800;
    if (plan === 'none') charge = 0;

    let sub = await MealSubscription.findOne({ pgId: req.pgId, userId });
    if (!sub) {
      sub = new MealSubscription({ pgId: req.pgId, userId });
    }

    if (plan) {
      sub.plan = plan;
      sub.monthlyCharge = charge;
    }
    if (diet) sub.diet = diet;

    sub.isActive = sub.plan !== 'none';
    await sub.save();

    const today = getTodayDateString();
    if (sub.plan === '2-meal') {
      await MealAttendance.updateMany({ pgId: req.pgId, userId, date: { $gte: today } }, { lunch: false });
    } else if (sub.plan === 'none') {
      await MealAttendance.updateMany({ pgId: req.pgId, userId, date: { $gte: today } }, { breakfast: false, lunch: false, dinner: false });
    }

    await logActivity({
      user: req.user,
      pgId: req.pgId,
      action: 'UPDATE_MEAL_PLAN',
      entity: 'MealSubscription',
      entityId: sub._id,
      description: `Updated meal plan to ${sub.plan} (${sub.diet})`
    });

    return res.json({
      success: true,
      message: `Meal subscription plan updated to ${sub.plan}`,
      data: sub
    });
  } catch (error) {
    return handleControllerError(res, error, 'updating meal plan');
  }
};
