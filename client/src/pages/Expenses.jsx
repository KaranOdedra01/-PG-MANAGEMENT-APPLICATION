import React, { useState, useEffect, useCallback } from 'react';
import { useToast } from '../context/ToastContext';
import { downloadCSV } from '../utils/csvExport';
import { DEFAULT_TIMEZONE, formatCurrency, formatDate } from '../config/brand';
import api from '../api/axios';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { CategoryBreakdownChart } from '../components/Charts';
import { Pagination } from '../components/Pagination';
import {
  Card,
  CardHeader,
  StatCard,
  PageHeader,
  Button,
  Badge,
  Modal,
  FormField,
  Input,
  Select,
  MonthPicker,
  ListSkeleton,
  EmptyState,
  ErrorState,
} from '../components/ui';
import {
  DollarSign,
  Plus,
  Search,
  Download,
  Zap,
  Droplet,
  Users,
  Wrench,
  Wifi,
  ShoppingBag,
  MoreHorizontal,
  Edit3,
  Trash2,
  AlertCircle,
  RefreshCw,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Wallet,
} from 'lucide-react';

const PAGE_SIZE = 15;

const toPropertyDateKey = (value) => {
  if (!value) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: DEFAULT_TIMEZONE }).format(new Date(value));
};

const CATEGORY_META = {
  electricity: { label: 'Electricity', icon: Zap, tone: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400' },
  salary: { label: 'Staff Salary', icon: Users, tone: 'bg-accent-soft text-accent' },
  water: { label: 'Water & RO', icon: Droplet, tone: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400' },
  maintenance: { label: 'Maintenance', icon: Wrench, tone: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-400' },
  cleaning: { label: 'Housekeeping', icon: Sparkles, tone: 'bg-brand-soft text-brand-text' },
  repairs: { label: 'Repairs', icon: Wrench, tone: 'bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-400' },
  internet: { label: 'WiFi & Net', icon: Wifi, tone: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-500/15 dark:text-cyan-400' },
  groceries: { label: 'Groceries', icon: ShoppingBag, tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400' },
  other: { label: 'Misc', icon: MoreHorizontal, tone: 'bg-surface-muted text-ink-muted' },
};

export const Expenses = () => {
  const toast = useToast();
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [formData, setFormData] = useState({
    category: 'electricity',
    amount: '',
    description: '',
    date: toPropertyDateKey(new Date()),
    paymentMode: 'Bank Transfer',
    receiptRef: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [expRes, sumRes] = await Promise.all([api.getAll('/expenses'), api.get('/expenses/summary')]);
      if (expRes.data?.success) setExpenses(expRes.data.data || []);
      if (sumRes.data?.success) setSummary(sumRes.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load expenses.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredExpenses = expenses.filter((e) => {
    const q = search.toLowerCase();
    const matchesSearch =
      (e.description || '').toLowerCase().includes(q) ||
      (e.category || '').toLowerCase().includes(q) ||
      (e.receiptRef && e.receiptRef.toLowerCase().includes(q));
    const matchesCategory = categoryFilter === 'all' || (e.category || '').toLowerCase() === categoryFilter.toLowerCase();
    const matchesMonth = monthFilter === 'all' || (e.date && toPropertyDateKey(e.date).startsWith(monthFilter));
    return matchesSearch && matchesCategory && matchesMonth;
  });

  const safePage = Math.min(currentPage, Math.max(1, Math.ceil(filteredExpenses.length / PAGE_SIZE)));
  const pageItems = filteredExpenses.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openAddModal = () => {
    setEditingExpense(null);
    setFormData({
      category: 'electricity',
      amount: '',
      description: '',
      date: toPropertyDateKey(new Date()),
      paymentMode: 'Bank Transfer',
      receiptRef: '',
    });
    setModalError('');
    setIsModalOpen(true);
  };

  const openEditModal = (exp) => {
    setEditingExpense(exp);
    setFormData({
      category: exp.category,
      amount: exp.amount,
      description: exp.description,
      date: toPropertyDateKey(exp.date),
      paymentMode: exp.paymentMode || 'Bank Transfer',
      receiptRef: exp.receiptRef || '',
    });
    setModalError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      if (editingExpense) {
        await api.put(`/expenses/${editingExpense._id}`, formData);
        toast.success('Expense updated');
      } else {
        await api.post('/expenses', formData);
        toast.success('Expense recorded');
      }
      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      setModalError(err.response?.data?.message || err.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTargetId) return;
    setDeleteLoading(true);
    try {
      await api.delete(`/expenses/${deleteTargetId}`);
      setDeleteTargetId(null);
      toast.success('Expense deleted');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete expense');
    } finally {
      setDeleteLoading(false);
    }
  };

  const exportToCSV = () => {
    if (filteredExpenses.length === 0) return toast.warning('No expenses available to export');
    const headers = ['Date', 'Category', 'Description', 'Amount (INR)', 'Payment Mode', 'Receipt Ref', 'Added By'];
    const rows = filteredExpenses.map((e) => [
      formatDate(e.date),
      e.category,
      e.description || '',
      e.amount,
      e.paymentMode,
      e.receiptRef || 'N/A',
      e.addedBy || 'Admin',
    ]);
    downloadCSV(`StayDesk_Expenses_${toPropertyDateKey(new Date())}.csv`, headers, rows);
  };

  const chartData = Object.entries(summary?.categoryTotals || {})
    .filter(([, val]) => Number(val) > 0)
    .map(([key, value]) => ({
      name: CATEGORY_META[key]?.label || key,
      value: Number(value) || 0,
    }))
    .sort((a, b) => b.value - a.value);

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Finance & P&L"
        title="Expense Tracker"
        subtitle="Categorized operating costs with live all-time profit and margin visibility."
        actions={
          <>
            <Button variant="secondary" onClick={exportToCSV}>
              <Download className="w-4 h-4" />
              Export CSV
            </Button>
            <Button onClick={openAddModal}>
              <Plus className="w-4 h-4" />
              Log Expense
            </Button>
          </>
        }
      />

      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="All-Time Revenue" value={formatCurrency(summary.totalRevenue)} icon={TrendingUp} tone="success" />
          <StatCard label="All-Time Expenses" value={formatCurrency(summary.totalExpenses)} hint={`${summary.expenseCount || 0} entries`} icon={TrendingDown} tone="danger" />
          <StatCard
            label="Net Profit"
            value={formatCurrency(summary.netProfit)}
            hint={`${summary.profitMargin || 0}% margin`}
            icon={Wallet}
            tone={summary.netProfit >= 0 ? 'brand' : 'danger'}
          />
          <StatCard
            label="Filtered Total"
            value={formatCurrency(filteredExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0))}
            hint={`${filteredExpenses.length} matching records`}
            icon={DollarSign}
            tone="warning"
          />
        </div>
      )}

      {error && <ErrorState message={error} onRetry={fetchData} />}

      {/* Interactive Category Tiles + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        <Card className="lg:col-span-3 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-ink">Filter by Category</h2>
            {categoryFilter !== 'all' && (
              <button type="button" onClick={() => setCategoryFilter('all')} className="text-xs font-semibold text-brand hover:underline">
                Clear
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {Object.entries(CATEGORY_META).map(([key, meta]) => {
              const Icon = meta.icon;
              const amount = summary?.categoryTotals?.[key] || 0;
              const active = categoryFilter === key;
              return (
                <button
                  type="button"
                  key={key}
                  onClick={() => { setCategoryFilter(active ? 'all' : key); setCurrentPage(1); }}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    active ? 'bg-brand-soft border-brand/40 shadow-sm' : 'bg-surface-muted/50 border-line hover:border-line-strong'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${meta.tone}`}>
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-bold text-ink tabular-nums">{formatCurrency(amount)}</span>
                  </div>
                  <p className="text-[11px] font-semibold text-ink-muted mt-2 truncate">{meta.label}</p>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Spend Breakdown" subtitle="By category (all-time)" />
          <div className="p-4">
            <CategoryBreakdownChart data={chartData} height={240} />
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
          <Input
            type="text"
            aria-label="Search expenses"
            placeholder="Search description, category, ref..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
            className="pl-10 py-2 text-xs"
          />
        </div>
        <div className="flex items-center gap-2">
          <MonthPicker
            ariaLabel="Filter by month"
            placeholder="All months"
            align="right"
            value={monthFilter === 'all' ? '' : monthFilter}
            onChange={(ym) => { setMonthFilter(ym || 'all'); setCurrentPage(1); }}
          />
          <Button variant="secondary" size="icon" onClick={fetchData} aria-label="Reload expenses">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </Card>

      {loading ? (
        <ListSkeleton rows={6} />
      ) : filteredExpenses.length === 0 ? (
        <EmptyState
          icon={DollarSign}
          title="No expenses found"
          description="Log your first operating cost or adjust the active filters."
          action={<Button onClick={openAddModal}><Plus className="w-4 h-4" /> Log Expense</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-line">
            {pageItems.map((exp) => {
              const meta = CATEGORY_META[exp.category] || CATEGORY_META.other;
              const Icon = meta.icon;
              return (
                <div key={exp._id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-muted/40 transition-colors">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${meta.tone}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-ink truncate">{exp.description}</h3>
                        <Badge tone="neutral" dot={false}>{meta.label}</Badge>
                      </div>
                      <p className="text-xs text-ink-subtle mt-1">
                        {formatDate(exp.date)} • {exp.paymentMode || 'Bank Transfer'}
                        {exp.receiptRef ? ` • Ref: ${exp.receiptRef}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <span className="font-display text-lg font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                      -{formatCurrency(exp.amount || 0)}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon-sm" onClick={() => openEditModal(exp)} aria-label="Edit expense">
                        <Edit3 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeleteTargetId(exp._id)}
                        aria-label="Delete expense"
                        className="hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="px-5 pb-4">
            <Pagination currentPage={safePage} totalItems={filteredExpenses.length} pageSize={PAGE_SIZE} onPageChange={setCurrentPage} />
          </div>
        </Card>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        busy={submitting}
        icon={DollarSign}
        title={editingExpense ? 'Edit Expense' : 'Log Operating Expense'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsModalOpen(false)} disabled={submitting}>Cancel</Button>
            <Button type="submit" form="expense-form" loading={submitting}>
              {editingExpense ? 'Save Changes' : 'Record Expense'}
            </Button>
          </>
        }
      >
        <form id="expense-form" onSubmit={handleSubmit} className="space-y-4">
          {modalError && (
            <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Category" required>
              <Select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })}>
                {Object.entries(CATEGORY_META).map(([key, meta]) => (
                  <option key={key} value={key}>{meta.label}</option>
                ))}
              </Select>
            </FormField>

            <FormField label="Amount (₹)" required>
              <Input type="number" required min={0} step="0.01" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} placeholder="5000" />
            </FormField>
          </div>

          <FormField label="Description" required>
            <Input required value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} placeholder="e.g. Monthly electricity bill" />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Date" required>
              <Input type="date" required value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} />
            </FormField>

            <FormField label="Payment Mode">
              <Select value={formData.paymentMode} onChange={(e) => setFormData({ ...formData, paymentMode: e.target.value })}>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Cheque">Cheque</option>
                <option value="Card">Card</option>
              </Select>
            </FormField>
          </div>

          <FormField label="Receipt / Bill Reference">
            <Input value={formData.receiptRef} onChange={(e) => setFormData({ ...formData, receiptRef: e.target.value })} placeholder="Optional bill # or UTR" />
          </FormField>
        </form>
      </Modal>

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTargetId)}
        title="Delete Expense Record"
        message="This permanently removes the expense entry from your P&L ledger."
        confirmLabel="Delete Expense"
        loading={deleteLoading}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTargetId(null)}
      />
    </div>
  );
};

export default Expenses;
