import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../api/axios';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Pagination } from '../components/Pagination';
import {
  PageHeader,
  StatCard,
  Card,
  Button,
  Badge,
  StatusBadge,
  Input,
  Select,
  ListSkeleton,
  EmptyState,
  ErrorState,
  GlidingTabs,
  EASE_OUT,
} from '../components/ui';
import { ComplaintKanban } from '../features/complaints/ComplaintKanban';
import {
  RaiseComplaintModal,
  AssignStaffModal,
  ResolveTicketModal,
} from '../features/complaints/ComplaintModals';
import { formatCurrency, formatDate } from '../config/brand';
import {
  Wrench,
  CheckCircle2,
  Clock,
  Plus,
  Search,
  Zap,
  Droplet,
  Wifi,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  RefreshCw,
  Check,
  RotateCcw,
  AlertCircle,
  ClipboardList,
  LayoutList,
  Columns3,
} from 'lucide-react';

const CATEGORY_META = {
  electrical: {
    label: 'Electrical',
    icon: Zap,
    tone: 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  },
  plumbing: {
    label: 'Plumbing',
    icon: Droplet,
    tone: 'bg-sky-50 text-sky-600 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30',
  },
  cleaning: {
    label: 'Cleaning',
    icon: Sparkles,
    tone: 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30',
  },
  internet: {
    label: 'WiFi / Internet',
    icon: Wifi,
    tone: 'bg-cyan-50 text-cyan-600 border-cyan-200 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-500/30',
  },
  security: {
    label: 'Security',
    icon: ShieldAlert,
    tone: 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30',
  },
  carpentry: {
    label: 'Carpentry',
    icon: Wrench,
    tone: 'bg-orange-50 text-orange-600 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/30',
  },
  appliance: {
    label: 'Appliance',
    icon: Zap,
    tone: 'bg-accent-soft text-accent border-accent/25',
  },
  other: {
    label: 'General',
    icon: Wrench,
    tone: 'bg-surface-muted text-ink-muted border-line',
  },
};

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'assigned', label: 'Assigned' },
  { id: 'in-progress', label: 'In Progress' },
  { id: 'waiting-for-parts', label: 'Waiting Parts' },
  { id: 'resolved', label: 'Resolved' },
  { id: 'closed', label: 'Closed' },
];

const PAGE_SIZE = 10;

export const Complaints = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAdmin = user?.role === 'admin';
  const isStaff = user?.role === 'staff';
  const isTenant = user?.role === 'tenant';

  const [complaints, setComplaints] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || 'all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [viewMode, setViewMode] = useState('list');
  const [page, setPage] = useState(1);

  // Modals
  const [isRaiseOpen, setIsRaiseOpen] = useState(false);
  useEffect(() => {
    if (!isTenant || searchParams.get('raise') !== 'true') return;
    setIsRaiseOpen(true);
    const next = new URLSearchParams(searchParams);
    next.delete('raise');
    setSearchParams(next, { replace: true });
  }, [isTenant, searchParams, setSearchParams]);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [isResolveOpen, setIsResolveOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [modalError, setModalError] = useState('');

  const fetchComplaints = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.getAll('/complaints');
      if (res.data?.success) {
        setComplaints(res.data.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load maintenance tickets.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStaffList = useCallback(async () => {
    try {
      const res = await api.get('/auth/staff');
      if (res.data?.success) {
        setStaffList(res.data.data || []);
      }
    } catch (err) {
      console.error('Failed to load staff list:', err);
    }
  }, []);

  useEffect(() => {
    fetchComplaints();
    if (isAdmin || isStaff) {
      fetchStaffList();
    }
  }, [fetchComplaints, fetchStaffList, isAdmin, isStaff]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, priorityFilter, categoryFilter]);

  const counts = useMemo(() => {
    const open = complaints.filter((c) => c.status === 'open').length;
    const active = complaints.filter((c) =>
      ['assigned', 'in-progress', 'waiting-for-parts'].includes(c.status)
    ).length;
    const done = complaints.filter((c) =>
      ['resolved', 'closed'].includes(c.status)
    ).length;
    return { total: complaints.length, open, active, done };
  }, [complaints]);

  const boardTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      const matchesSearch =
        !q ||
        (c.title || '').toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q) ||
        String(c.roomNumber || '').toLowerCase().includes(q) ||
        (c.tenantName || '').toLowerCase().includes(q) ||
        String(c.ticketNumber || '').toLowerCase().includes(q);
      const matchesPriority = priorityFilter === 'all' || c.priority === priorityFilter;
      const matchesCategory = categoryFilter === 'all' || c.category === categoryFilter;
      return matchesSearch && matchesPriority && matchesCategory;
    });
  }, [complaints, search, priorityFilter, categoryFilter]);

  const filteredComplaints = useMemo(
    () => boardTickets.filter((c) => statusFilter === 'all' || c.status === statusFilter),
    [boardTickets, statusFilter]
  );

  const pagedComplaints = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredComplaints.slice(start, start + PAGE_SIZE);
  }, [filteredComplaints, page]);

  const hasFilters =
    search.trim() !== '' ||
    statusFilter !== 'all' ||
    priorityFilter !== 'all' ||
    categoryFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setCategoryFilter('all');
  };

  const handleRaiseSubmit = async (payload) => {
    setModalError('');
    setSubmitting(true);
    try {
      await api.post('/complaints', payload);
      setIsRaiseOpen(false);
      toast.success('Maintenance ticket submitted');
      fetchComplaints();
    } catch (err) {
      setModalError(err.response?.data?.message || err.message || 'Failed to raise complaint');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePriorityChange = async (ticketId, newPriority) => {
    try {
      await api.patch(`/complaints/${ticketId}/priority`, { priority: newPriority });
      toast.success('Priority updated');
      fetchComplaints();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update priority');
    }
  };

  const handleAssignSubmit = async (assignedStaffId) => {
    if (!selectedTicket) return;
    setModalError('');
    setSubmitting(true);
    try {
      await api.patch(`/complaints/${selectedTicket._id}/assign`, { assignedStaffId });
      setIsAssignOpen(false);
      setSelectedTicket(null);
      toast.success('Staff assigned to ticket');
      fetchComplaints();
    } catch (err) {
      setModalError(err.response?.data?.message || 'Failed to assign staff');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveSubmit = async ({ resolutionNote, actualCost }) => {
    if (!selectedTicket) return;
    setModalError('');
    setSubmitting(true);
    try {
      await api.patch(`/complaints/${selectedTicket._id}/status`, {
        status: 'resolved',
        resolutionNote,
        actualCost,
      });
      setIsResolveOpen(false);
      setSelectedTicket(null);
      toast.success('Ticket marked as resolved');
      fetchComplaints();
    } catch (err) {
      setModalError(err.response?.data?.message || 'Failed to resolve ticket');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickStatus = async (ticket, nextStatus) => {
    try {
      await api.patch(`/complaints/${ticket._id}/status`, { status: nextStatus });
      toast.success(`Ticket moved to ${nextStatus.replaceAll('-', ' ')}`);
      fetchComplaints();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update ticket status');
    }
  };

  const handleConfirmResolution = async (ticketId) => {
    try {
      await api.patch(`/complaints/${ticketId}/confirm`);
      toast.success('Resolution confirmed and ticket closed');
      fetchComplaints();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to confirm resolution');
    }
  };

  const handleReopenComplaint = async (ticketId) => {
    try {
      await api.patch(`/complaints/${ticketId}/reopen`);
      toast.info('Ticket reopened for review');
      fetchComplaints();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reopen ticket');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    try {
      await api.delete(`/complaints/${deleteTargetId}`);
      setDeleteTargetId(null);
      toast.success('Complaint deleted');
      fetchComplaints();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete complaint');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 sd-fade-in">
      <PageHeader
        badge="Maintenance & SLA"
        title={isTenant ? 'My Maintenance Requests' : 'Complaints & Maintenance'}
        subtitle={
          isTenant
            ? 'Raise room maintenance tickets, track live repair progress, and confirm resolutions.'
            : 'Triage resident maintenance tickets, assign caretakers, and monitor turnaround SLA.'
        }
        actions={
          <>
            {!isTenant && (
              <GlidingTabs
                layoutId="complaints-view-mode"
                value={viewMode}
                onChange={setViewMode}
                items={[
                  { id: 'list', label: 'List', icon: LayoutList },
                  { id: 'board', label: 'Board', icon: Columns3 },
                ]}
              />
            )}
            <Button
              variant="secondary"
              size="icon"
              onClick={fetchComplaints}
              disabled={loading}
              aria-label="Refresh tickets"
              title="Refresh tickets"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-brand' : ''}`} />
            </Button>
            <Button
              onClick={() => {
                setModalError('');
                setIsRaiseOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              Raise Complaint
            </Button>
          </>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Logged"
          value={counts.total}
          hint="All recorded tickets"
          icon={ClipboardList}
          tone="brand"
        />
        <StatCard
          label="Open Queue"
          value={counts.open}
          hint="Awaiting assignment"
          icon={AlertCircle}
          tone="danger"
        />
        <StatCard
          label="In Progress"
          value={counts.active}
          hint="Assigned, active & parts"
          icon={Clock}
          tone="warning"
        />
        <StatCard
          label="Resolved & Closed"
          value={counts.done}
          hint="Completed tickets"
          icon={CheckCircle2}
          tone="success"
        />
      </div>

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              placeholder="Search title, room, resident, ticket #..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
              aria-label="Search complaints"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="w-auto min-w-[140px] py-2 text-xs"
            >
              <option value="all">All Categories</option>
              <option value="electrical">Electrical</option>
              <option value="plumbing">Plumbing</option>
              <option value="cleaning">Cleaning</option>
              <option value="internet">WiFi / Internet</option>
              <option value="security">Security</option>
              <option value="carpentry">Carpentry</option>
              <option value="appliance">Appliance</option>
              <option value="other">General</option>
            </Select>

            <Select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label="Filter by priority"
              className="w-auto min-w-[130px] py-2 text-xs"
            >
              <option value="all">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </Select>

            {hasFilters && (
              <Button variant="ghost" size="xs" onClick={resetFilters}>
                Clear
              </Button>
            )}
          </div>
        </div>

        {viewMode === 'list' && (
          <GlidingTabs
            layoutId="complaints-status-tab"
            value={statusFilter}
            onChange={setStatusFilter}
            items={STATUS_TABS}
            className="flex w-full sm:w-fit"
          />
        )}
      </Card>

      {/* Tickets List / Kanban Board */}
      {error ? (
        <ErrorState title="Could not load complaints" message={error} onRetry={fetchComplaints} />
      ) : loading ? (
        <ListSkeleton rows={4} />
      ) : (viewMode === 'board' && !isTenant ? boardTickets.length === 0 : filteredComplaints.length === 0) ? (
        <EmptyState
          icon={CheckCircle2}
          title={hasFilters ? 'No tickets match your filters' : 'No maintenance requests yet'}
          description={
            hasFilters
              ? 'Try clearing or widening your search and filter selections.'
              : 'All systems operational. Raise a ticket if something needs attention.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Reset Filters
              </Button>
            ) : (
              <Button onClick={() => setIsRaiseOpen(true)}>
                <Plus className="w-4 h-4" />
                Raise Complaint
              </Button>
            )
          }
        />
      ) : viewMode === 'board' && !isTenant ? (
        <ComplaintKanban
          tickets={boardTickets}
          canManage={isAdmin || isStaff}
          isAdmin={isAdmin}
          onMoveStatus={handleQuickStatus}
          onOpenAssign={(ticket) => {
            setSelectedTicket(ticket);
            setModalError('');
            setIsAssignOpen(true);
          }}
          onOpenResolve={(ticket) => {
            setSelectedTicket(ticket);
            setModalError('');
            setIsResolveOpen(true);
          }}
        />
      ) : (
        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
          {pagedComplaints.map((ticket) => {
            const meta = CATEGORY_META[ticket.category] || CATEGORY_META.other;
            const Icon = meta.icon;
            const isResolved = ticket.status === 'resolved';
            const isClosed = ticket.status === 'closed';
            const isInProgress = ['assigned', 'in-progress', 'waiting-for-parts'].includes(ticket.status);
            const stepIndex = isResolved || isClosed ? 2 : isInProgress ? 1 : 0;
            const stepPct = stepIndex === 2 ? '100%' : stepIndex === 1 ? '50%' : '0%';

            return (
              <motion.div
                layout="position"
                key={ticket._id}
                initial={{ opacity: 0, y: 8, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.97, y: -6 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
              >
              <Card hover className="p-5 space-y-4">
                {/* Header row */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${meta.tone}`}>
                      <Icon className="w-5 h-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-ink">{ticket.title}</h3>
                        {ticket.ticketNumber && (
                          <Badge tone="neutral">#{ticket.ticketNumber}</Badge>
                        )}
                        {ticket.roomNumber && (
                          <Badge tone="brand">Room #{ticket.roomNumber}</Badge>
                        )}
                        {(isAdmin || isStaff) && !isClosed ? (
                          <select
                            value={ticket.priority || 'medium'}
                            onChange={(e) => handlePriorityChange(ticket._id, e.target.value)}
                            aria-label={`Priority for ${ticket.title}`}
                            className="bg-surface-muted border border-line rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-ink focus:outline-none focus:border-brand cursor-pointer"
                          >
                            <option value="low">Low Priority</option>
                            <option value="medium">Medium Priority</option>
                            <option value="high">High Priority</option>
                            <option value="urgent">Urgent Priority</option>
                          </select>
                        ) : (
                          <StatusBadge
                            status={ticket.priority || 'medium'}
                            label={`${String(ticket.priority || 'medium').toUpperCase()} Priority`}
                            dot={ticket.priority === 'urgent' || ticket.priority === 'high'}
                          />
                        )}
                      </div>

                      <p className="text-sm text-ink-muted mt-1.5 leading-relaxed">
                        {ticket.description}
                      </p>

                      <p className="text-xs text-ink-subtle mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span>
                          Resident: <strong className="text-ink font-medium">{ticket.tenantName || '—'}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{meta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>Logged {formatDate(ticket.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Assigned:{' '}
                          <strong className="text-ink font-medium">
                            {ticket.assignedStaffId?.name || 'Unassigned'}
                          </strong>
                        </span>
                      </p>
                    </div>
                  </div>

                  <StatusBadge status={ticket.status} className="self-start shrink-0" />
                </div>

                {/* Sleek Connected Progress Rail */}
                <div className="px-4 py-3.5 rounded-xl bg-surface-muted/50 border border-line dark:border-white/[0.06] space-y-2.5">
                  <div className="relative flex items-center justify-between">
                    <div aria-hidden="true" className="absolute left-3 right-3 top-2.5 h-[2px] bg-line rounded-full" />
                    <div
                      aria-hidden="true"
                      className={`absolute left-3 top-2.5 h-[2px] rounded-full transition-all duration-500 ${
                        stepIndex === 2 ? 'bg-emerald-500' : stepIndex === 1 ? 'bg-amber-500' : 'bg-rose-500'
                      }`}
                      style={{ width: stepIndex === 0 ? '0%' : stepIndex === 1 ? 'calc(50% - 12px)' : 'calc(100% - 24px)' }}
                    />
                    {[
                      { label: 'Ticket Logged', done: stepIndex >= 0, active: stepIndex === 0, dotColor: 'bg-rose-500 ring-rose-500/20' },
                      {
                        label: ticket.status === 'assigned' ? 'Assigned' : ticket.status === 'waiting-for-parts' ? 'Waiting Parts' : 'In Progress',
                        done: stepIndex >= 1,
                        active: stepIndex === 1,
                        dotColor: 'bg-amber-500 ring-amber-500/20',
                      },
                      { label: isClosed ? 'Closed' : 'Resolved', done: stepIndex >= 2, active: stepIndex === 2, dotColor: 'bg-emerald-500 ring-emerald-500/20' },
                    ].map((node, idx) => (
                      <div key={node.label} className={`relative z-10 flex flex-col ${idx === 0 ? 'items-start' : idx === 2 ? 'items-end' : 'items-center'} gap-1.5`}>
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold transition-all ${
                            node.done
                              ? `${node.active ? node.dotColor : 'bg-emerald-500 ring-emerald-500/20'} text-white ring-4`
                              : 'bg-surface border-2 border-line-strong text-ink-subtle'
                          }`}
                        >
                          {node.done && (stepIndex > idx || idx === 2) ? <Check className="w-3 h-3" /> : idx + 1}
                        </span>
                        <span className={`text-[11px] font-semibold ${node.active ? 'text-ink' : node.done ? 'text-ink-muted' : 'text-ink-subtle'}`}>
                          {node.label}
                        </span>
                      </div>
                    ))}
                  </div>
                  <span className="sr-only">Progress: {stepPct}</span>

                  {ticket.resolutionNote && (
                    <div className="pt-2.5 border-t border-line flex flex-wrap items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span className="flex-1 min-w-0">Resolution: {ticket.resolutionNote}</span>
                      {Number(ticket.actualCost) > 0 && (
                        <Badge tone="neutral" className="tabular-nums">
                          Cost: {formatCurrency(ticket.actualCost)}
                        </Badge>
                      )}
                    </div>
                  )}
                </div>

                {/* Tenant confirm / reopen */}
                {isTenant && isResolved && (
                  <div className="pt-2 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
                      Has this issue been resolved to your satisfaction?
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="xs"
                        onClick={() => handleReopenComplaint(ticket._id)}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reopen
                      </Button>
                      <Button
                        variant="success"
                        size="xs"
                        onClick={() => handleConfirmResolution(ticket._id)}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Confirm Fix
                      </Button>
                    </div>
                  </div>
                )}

                {isClosed && (
                  <div className="pt-2 border-t border-line text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Resolution confirmed and ticket marked closed.</span>
                  </div>
                )}

                {/* Admin & Staff actions */}
                {(isAdmin || isStaff) && (
                  <div className="pt-2 border-t border-line flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {isAdmin && !isResolved && !isClosed && (
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => {
                            setSelectedTicket(ticket);
                            setModalError('');
                            setIsAssignOpen(true);
                          }}
                        >
                          <UserCheck className="w-3.5 h-3.5 text-brand" />
                          {ticket.assignedStaffId ? 'Reassign Staff' : 'Assign Staff'}
                        </Button>
                      )}

                      {(ticket.status === 'open' || ticket.status === 'assigned') && (
                        <Button
                          variant="secondary"
                          size="xs"
                          onClick={() => handleQuickStatus(ticket, 'in-progress')}
                        >
                          <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                          Start Progress
                        </Button>
                      )}

                      {!isResolved && !isClosed && (
                        <Button
                          variant="success"
                          size="xs"
                          onClick={() => {
                            setSelectedTicket(ticket);
                            setModalError('');
                            setIsResolveOpen(true);
                          }}
                        >
                          <Check className="w-3.5 h-3.5" />
                          Mark Resolved
                        </Button>
                      )}
                    </div>

                    {isAdmin && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDeleteTargetId(ticket._id)}
                        aria-label={`Delete ticket ${ticket.title}`}
                        title="Delete Ticket"
                        className="text-ink-subtle hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                )}
              </Card>
              </motion.div>
            );
          })}
          </AnimatePresence>

          <Pagination
            currentPage={page}
            totalItems={filteredComplaints.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Modals */}
      <RaiseComplaintModal
        isOpen={isRaiseOpen}
        onClose={() => setIsRaiseOpen(false)}
        onSubmit={handleRaiseSubmit}
        isTenant={isTenant}
        defaultRoomNumber={user?.roomNumber || ''}
        submitting={submitting}
        error={modalError}
      />

      <AssignStaffModal
        isOpen={isAssignOpen}
        onClose={() => {
          setIsAssignOpen(false);
          setSelectedTicket(null);
        }}
        ticket={selectedTicket}
        staffList={staffList}
        onSubmit={handleAssignSubmit}
        submitting={submitting}
        error={modalError}
      />

      <ResolveTicketModal
        isOpen={isResolveOpen}
        onClose={() => {
          setIsResolveOpen(false);
          setSelectedTicket(null);
        }}
        ticket={selectedTicket}
        onSubmit={handleResolveSubmit}
        submitting={submitting}
        error={modalError}
      />

      <ConfirmDeleteModal
        isOpen={!!deleteTargetId}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title="Delete Maintenance Ticket"
        message="Are you sure you want to permanently delete this maintenance ticket? This action cannot be undone."
      />
    </div>
  );
};

export default Complaints;
