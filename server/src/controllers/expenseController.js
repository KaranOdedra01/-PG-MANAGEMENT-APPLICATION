import mongoose from 'mongoose';
import { summary, monthBoundary } from '../utils/billing.js';
import Expense from '../models/Expense.js';
import Invoice from '../models/Invoice.js';
import { logActivity } from '../utils/activityLogger.js';
import { escapeRegex, isValidObjectId, handleControllerError } from '../utils/sanitize.js';

// @desc    Get all expenses with Pagination, Filters & Search
// @route   GET /api/expenses
// @access  Private (Admin & Staff)
export const getExpenses = async (req, res) => {
  try {
    const { category, search, month } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const query = { pgId: req.pgId };

    if (category && category !== 'all') {
      const allowed = ['electricity', 'water', 'salary', 'maintenance', 'internet', 'groceries', 'cleaning', 'repairs', 'other'];
      if (typeof category !== 'string' || !allowed.includes(category.toLowerCase())) {
        return res.status(400).json({ success: false, message: 'Invalid expense category filter' });
      }
      query.category = category.toLowerCase();
    }

    if (search && typeof search === 'string') {
      const q = escapeRegex(search);
      query.$or = [
        { description: { $regex: q, $options: 'i' } },
        { category: { $regex: q, $options: 'i' } },
        { receiptRef: { $regex: q, $options: 'i' } }
      ];
    }

    if (month && month !== 'all') {
      if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
        return res.status(400).json({ success: false, message: 'Invalid month filter. Use YYYY-MM.' });
      }
      const [year, m] = month.split('-').map(Number);
      const start = monthBoundary(year, m - 1);
      const end = new Date(monthBoundary(year, m).getTime() - 1);
      query.date = { $gte: start, $lte: end };
    }

    const [total, expenses] = await Promise.all([
      Expense.countDocuments(query),
      Expense.find(query)
        .sort({ date: -1, createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean()
    ]);

    return res.json({
      success: true,
      data: expenses,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch expenses');
  }
};

// @desc    Get P&L Financial Summary (MongoDB Aggregations)
// @route   GET /api/expenses/summary
// @access  Private (Admin Only)
export const getExpenseSummary = async (req, res) => {
  try {
    const pgObjectId = new mongoose.Types.ObjectId(req.pgId);
    // 1. Revenue Aggregation
    const [totals] = await Invoice.aggregate([{ $match: { pgId: pgObjectId } }, ...summary]);
    const totalRevenue = totals?.revenue ?? 0;

    // 2. Expense Category Aggregation
    const categoryAgg = await Expense.aggregate([
      { $match: { pgId: pgObjectId } },
      {
        $group: {
          _id: '$category',
          totalAmount: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      }
    ]);

    let totalExpenses = 0;
    let expenseCount = 0;
    const categoryTotals = {
      electricity: 0,
      water: 0,
      salary: 0,
      maintenance: 0,
      internet: 0,
      groceries: 0,
      cleaning: 0,
      repairs: 0,
      other: 0
    };

    categoryAgg.forEach(item => {
      const cat = item._id?.toLowerCase() || 'other';
      totalExpenses += item.totalAmount;
      expenseCount += item.count || 0;
      if (categoryTotals[cat] !== undefined) {
        categoryTotals[cat] += item.totalAmount;
      } else {
        categoryTotals.other = (categoryTotals.other || 0) + item.totalAmount;
      }
    });

    const netProfit = Math.round((totalRevenue - totalExpenses) * 100) / 100;
    const profitMargin = totalRevenue > 0 ? Number(((netProfit / totalRevenue) * 100).toFixed(1)) : 0;

    return res.json({
      success: true,
      data: {
        totalRevenue,
        totalExpenses,
        netProfit,
        profitMargin,
        categoryTotals,
        expenseCount
      }
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to fetch expense summary');
  }
};

// @desc    Log a new expense
// @route   POST /api/expenses
// @access  Private (Admin Only)
export const createExpense = async (req, res) => {
  try {
    const { category, amount, description, date, paymentMode, receiptRef } = req.body;

    const expense = await Expense.create({
      pgId: req.pgId,
      category: category.toLowerCase(),
      amount: Number(amount),
      description: description.trim(),
      date: date ? new Date(date) : new Date(),
      paymentMode: paymentMode || 'Bank Transfer',
      receiptRef: receiptRef ? receiptRef.trim() : '',
      addedBy: req.user?.name || 'Admin'
    });

    await logActivity({
      user: req.user,
      action: 'CREATE_EXPENSE',
      entity: 'Expense',
      entityId: expense._id,
      description: `Logged expense of ₹${expense.amount} for ${expense.category}: ${expense.description}`
    });

    return res.status(201).json({
      success: true,
      message: 'Expense recorded successfully',
      data: expense
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to create expense');
  }
};

// @desc    Update an expense
// @route   PUT /api/expenses/:id
// @access  Private (Admin Only)
export const updateExpense = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Expense not found' });
    }

    const { category, amount, description, date, paymentMode, receiptRef } = req.body;

    const expense = await Expense.findOne({ _id: id, pgId: req.pgId });
    if (!expense) {
      return res.status(404).json({ success: false, message: 'Expense not found' });
    }

    if (category) expense.category = category.toLowerCase();
    if (amount !== undefined) expense.amount = Number(amount);
    if (description) expense.description = description.trim();
    if (date) expense.date = new Date(date);
    if (paymentMode) expense.paymentMode = paymentMode;
    if (receiptRef !== undefined) expense.receiptRef = receiptRef.trim();

    await expense.save();

    await logActivity({
      user: req.user,
      action: 'UPDATE_EXPENSE',
      entity: 'Expense',
      entityId: expense._id,
      description: `Updated expense record #${expense._id}`
    });

    return res.json({
      success: true,
      message: 'Expense updated successfully',
      data: expense
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to update expense');
  }
};

// @desc    Delete an expense
// @route   DELETE /api/expenses/:id
// @access  Private (Admin Only)
export const deleteExpense = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(404).json({ success: false, message: 'Expense not found' });
    }

    const expense = await Expense.findOne({ _id: id, pgId: req.pgId });

    if (!expense) {
      return res.status(404).json({ success: false, message: 'Expense not found' });
    }

    await expense.deleteOne();

    await logActivity({
      user: req.user,
      action: 'DELETE_EXPENSE',
      entity: 'Expense',
      entityId: id,
      description: `Deleted expense record of ₹${expense.amount} (${expense.category})`
    });

    return res.json({
      success: true,
      message: 'Expense record deleted successfully'
    });
  } catch (error) {
    return handleControllerError(res, error, 'Failed to delete expense');
  }
};
