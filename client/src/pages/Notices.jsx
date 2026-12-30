import { useSearchParams } from 'react-router-dom';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../api/axios';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Pagination } from '../components/Pagination';
import {
  PageHeader,
  Card,
  Button,
  Badge,
  StatusBadge,
  Modal,
  FormField,
  Input,
  Select,
  Textarea,
  CardGridSkeleton,
  EmptyState,
  ErrorState,
  EASE_OUT,
} from '../components/ui';
import { formatDate } from '../config/brand';
import {
  Megaphone,
  Pin,
  Plus,
  Search,
  Wrench,
  ShieldAlert,
  Sparkles,
  Check,
  Edit3,
  Trash2,
  AlertCircle,
  RefreshCw,
  Flame,
  Bell,
  Eye,
  Users,
} from 'lucide-react';

const NOTICE_CATEGORIES = {
  maintenance: {
    label: 'Maintenance',
    icon: Wrench,
    tone: 'warning',
  },
  rules: {
    label: 'Rules & Timings',
    icon: ShieldAlert,
    tone: 'danger',
  },
  events: {
    label: 'Events & Mess',
    icon: Sparkles,
    tone: 'brand',
  },
  emergency: {
    label: 'Emergency',
    icon: Flame,
    tone: 'danger',
  },
  general: {
    label: 'General',
    icon: Megaphone,
    tone: 'info',
  },
};

const ROLE_LABELS = {
  all: 'Everyone',
  tenant: 'Tenants',
  staff: 'Staff',
  admin: 'Admin',
};

const PAGE_SIZE = 12;

export const Notices = () => {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'admin';
  const userId = user?._id ? String(user._id) : '';

  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [page, setPage] = useState(1);

  // Modals
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [params, setParams] = useSearchParams();
  const [isModalOpen, setIsModalOpen] = useState(false);
  useEffect(() => {
    if (!isAdmin || params.get('compose') !== 'true') return;
    setIsModalOpen(true);
    const next = new URLSearchParams(params);
    next.delete('compose');
    setParams(next, { replace: true });
  }, [isAdmin, params, setParams]);
  const [editingNotice, setEditingNotice] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    category: 'general',
    priority: 'medium',
    isPinned: false,
    targetRoles: ['all'],
  });
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const fetchNotices = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/notices');
      if (res.data?.success) {
        setNotices(res.data.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load announcements.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotices();
  }, [fetchNotices]);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter, priorityFilter]);

  const filteredNotices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notices.filter((n) => {
      const matchesSearch =
        !q ||
        (n.title || '').toLowerCase().includes(q) ||
        (n.content || '').toLowerCase().includes(q);
      const matchesCategory =
        categoryFilter === 'all' || String(n.category || '').toLowerCase() === categoryFilter;
      const matchesPriority =
        priorityFilter === 'all' || String(n.priority || '').toLowerCase() === priorityFilter;
      return matchesSearch && matchesCategory && matchesPriority;
    });
  }, [notices, search, categoryFilter, priorityFilter]);

  const pinnedBannerNotices = useMemo(
    () => filteredNotices.filter((n) => n.isPinned || n.priority === 'urgent'),
    [filteredNotices]
  );

  const regularNotices = useMemo(() => {
    const pinnedIds = new Set(pinnedBannerNotices.map((n) => n._id));
    return filteredNotices.filter((n) => !pinnedIds.has(n._id));
  }, [filteredNotices, pinnedBannerNotices]);

  const pagedNotices = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return regularNotices.slice(start, start + PAGE_SIZE);
  }, [regularNotices, page]);

  const hasFilters = search.trim() !== '' || categoryFilter !== 'all' || priorityFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setPriorityFilter('all');
  };

  const openAddModal = () => {
    setEditingNotice(null);
    setFormData({
      title: '',
      content: '',
      category: 'general',
      priority: 'medium',
      isPinned: false,
      targetRoles: ['all'],
    });
    setModalError('');
    setIsModalOpen(true);
  };

  const openEditModal = (notice) => {
    setEditingNotice(notice);
    setFormData({
      title: notice.title || '',
      content: notice.content || '',
      category: notice.category || 'general',
      priority: notice.priority || 'medium',
      isPinned: Boolean(notice.isPinned),
      targetRoles:
        Array.isArray(notice.targetRoles) && notice.targetRoles.length > 0
          ? notice.targetRoles
          : ['all'],
    });
    setModalError('');
    setIsModalOpen(true);
  };

  const handleToggleRole = (roleId, checked) => {
    setFormData((prev) => {
      let next;
      if (roleId === 'all') {
        next = checked ? ['all'] : ['tenant'];
      } else {
        const withoutAll = prev.targetRoles.filter((r) => r !== 'all');
        next = checked
          ? [...withoutAll, roleId]
          : withoutAll.filter((r) => r !== roleId);
        if (next.length === 0) next = ['all'];
      }
      return { ...prev, targetRoles: Array.from(new Set(next)) };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      const payload = {
        ...formData,
        title: formData.title.trim(),
        content: formData.content.trim(),
        targetRoles: formData.targetRoles.length > 0 ? formData.targetRoles : ['all'],
      };
      if (editingNotice) {
        await api.put(`/notices/${editingNotice._id}`, payload);
        toast.success('Announcement updated');
      } else {
        await api.post('/notices', payload);
        toast.success('Announcement broadcasted');
      }
      setIsModalOpen(false);
      fetchNotices();
    } catch (err) {
      setModalError(err.response?.data?.message || err.message || 'Operation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcknowledge = async (noticeId) => {
    try {
      await api.patch(`/notices/${noticeId}/acknowledge`);
      toast.success('Notice acknowledged');
      fetchNotices();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to acknowledge notice');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTargetId) return;
    setDeleting(true);
    try {
      await api.delete(`/notices/${deleteTargetId}`);
      setDeleteTargetId(null);
      toast.success('Announcement deleted');
      fetchNotices();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete notice');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 sd-fade-in">
      <PageHeader
        badge="Communications"
        title="Notice Board"
        subtitle="Official announcements, maintenance schedules, gate policies, and community updates."
        actions={
          <>
            <Button
              variant="secondary"
              size="icon"
              onClick={fetchNotices}
              disabled={loading}
              aria-label="Refresh notices"
              title="Refresh notices"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-brand' : ''}`} />
            </Button>
            {isAdmin && (
              <Button onClick={openAddModal}>
                <Plus className="w-4 h-4" />
                Broadcast Notice
              </Button>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <Card className="p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            type="text"
            placeholder="Search announcements..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
            aria-label="Search notices"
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
            <option value="maintenance">Maintenance</option>
            <option value="rules">Rules &amp; Policies</option>
            <option value="events">Events &amp; Mess</option>
            <option value="emergency">Emergency</option>
            <option value="general">General</option>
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
      </Card>

      {/* Pinned / Urgent Highlights (rendered once with full actions to avoid duplicate cards) */}
      {!loading && !error && pinnedBannerNotices.length > 0 && (
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {pinnedBannerNotices.map((pinned) => {
              const meta = NOTICE_CATEGORIES[pinned.category] || NOTICE_CATEGORIES.general;
              const Icon = meta.icon;
              const hasRead = Boolean(
                pinned.readBy?.some((r) => String(r?._id || r) === userId)
              );
              const ackCount =
                typeof pinned.readCount === 'number'
                  ? pinned.readCount
                  : pinned.readBy?.length || 0;
              const roles =
                Array.isArray(pinned.targetRoles) && pinned.targetRoles.length > 0
                  ? pinned.targetRoles
                  : ['all'];

              return (
                <motion.div
                  layout="position"
                  key={pinned._id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                  className="p-5 rounded-2xl bg-amber-50/80 dark:bg-amber-500/[0.08] border border-amber-200 dark:border-amber-500/25 flex flex-col sm:flex-row items-start gap-4"
                >
                  <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Bell className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2.5 w-full">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="warning">
                          <Pin className="w-3 h-3" />
                          {pinned.priority === 'urgent' ? 'Urgent Alert' : 'Pinned Notice'}
                        </Badge>
                        <Badge tone={meta.tone}>
                          <Icon className="w-3 h-3" />
                          {meta.label}
                        </Badge>
                        {(pinned.priority === 'urgent' || pinned.priority === 'high') && (
                          <StatusBadge status={pinned.priority} />
                        )}
                      </div>
                      <span className="text-xs text-ink-subtle whitespace-nowrap">
                        {formatDate(pinned.createdAt)}
                      </span>
                    </div>

                    <div>
                      <h2 className="text-base font-bold text-ink">{pinned.title}</h2>
                      <p className="text-sm text-ink-muted mt-1 leading-relaxed whitespace-pre-line">{pinned.content}</p>
                    </div>

                    <div className="pt-2.5 border-t border-amber-200/70 dark:border-amber-500/20 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-ink-subtle">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {roles.map((r) => ROLE_LABELS[r] || r).join(', ')}
                        </span>
                        <span>•</span>
                        <span>By <strong className="text-ink font-medium">{pinned.postedBy || 'Admin'}</strong></span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Eye className="w-3.5 h-3.5" /> {ackCount} read
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!isAdmin && (
                          <Button
                            variant={hasRead ? 'secondary' : 'primary'}
                            size="xs"
                            disabled={hasRead}
                            onClick={() => handleAcknowledge(pinned._id)}
                          >
                            <Check className="w-3.5 h-3.5" />
                            {hasRead ? 'Acknowledged' : 'Mark as Read'}
                          </Button>
                        )}
                        {isAdmin && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => openEditModal(pinned)}
                              aria-label={`Edit notice ${pinned.title}`}
                              title="Edit Notice"
                            >
                              <Edit3 className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setDeleteTargetId(pinned._id)}
                              aria-label={`Delete notice ${pinned.title}`}
                              title="Delete Notice"
                              className="text-ink-subtle hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Notices Grid */}
      {error ? (
        <ErrorState title="Could not load notices" message={error} onRetry={fetchNotices} />
      ) : loading ? (
        <CardGridSkeleton count={4} className="grid-cols-1 md:grid-cols-2 lg:grid-cols-2" />
      ) : filteredNotices.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title={hasFilters ? 'No announcements match your filters' : 'No announcements posted yet'}
          description={
            hasFilters
              ? 'Try clearing your search or changing category and priority filters.'
              : 'Important hostel updates and policy notices will appear here.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Reset Filters
              </Button>
            ) : isAdmin ? (
              <Button onClick={openAddModal}>
                <Plus className="w-4 h-4" />
                Broadcast Notice
              </Button>
            ) : null
          }
        />
      ) : regularNotices.length > 0 ? (
        <>
          <div className={regularNotices.length === 1 ? 'grid grid-cols-1' : 'grid grid-cols-1 md:grid-cols-2 gap-4'}>
            <AnimatePresence mode="popLayout">
            {pagedNotices.map((notice) => {
              const meta = NOTICE_CATEGORIES[notice.category] || NOTICE_CATEGORIES.general;
              const Icon = meta.icon;
              const hasRead = Boolean(
                notice.readBy?.some((r) => String(r?._id || r) === userId)
              );
              const ackCount =
                typeof notice.readCount === 'number'
                  ? notice.readCount
                  : notice.readBy?.length || 0;
              const roles =
                Array.isArray(notice.targetRoles) && notice.targetRoles.length > 0
                  ? notice.targetRoles
                  : ['all'];

              return (
                <motion.div
                  layout="position"
                  key={notice._id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                  className="h-full"
                >
                <Card hover className="p-5 flex flex-col justify-between gap-4 h-full">
                  <div className="space-y-3">
                    {/* Top row */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={meta.tone}>
                          <Icon className="w-3 h-3" />
                          {meta.label}
                        </Badge>
                        {(notice.priority === 'urgent' || notice.priority === 'high') && (
                          <StatusBadge status={notice.priority} />
                        )}
                      </div>
                      <span className="text-xs text-ink-subtle whitespace-nowrap">
                        {formatDate(notice.createdAt)}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-ink">{notice.title}</h3>
                      <p className="text-sm text-ink-muted mt-1.5 leading-relaxed whitespace-pre-line">
                        {notice.content}
                      </p>
                    </div>

                    {/* Audience badges */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-ink-subtle mr-0.5" />
                      {roles.map((role) => (
                        <span
                          key={role}
                          className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-surface-muted text-ink-muted border border-line"
                        >
                          {ROLE_LABELS[role] || role}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-ink-subtle flex items-center gap-3">
                      <span>
                        By <strong className="text-ink font-medium">{notice.postedBy || 'Admin'}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Eye className="w-3.5 h-3.5" />
                        {ackCount} read
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!isAdmin && (
                        <Button
                          variant={hasRead ? 'secondary' : 'primary'}
                          size="xs"
                          disabled={hasRead}
                          onClick={() => handleAcknowledge(notice._id)}
                        >
                          <Check className="w-3.5 h-3.5" />
                          {hasRead ? 'Acknowledged' : 'Mark as Read'}
                        </Button>
                      )}

                      {isAdmin && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEditModal(notice)}
                            aria-label={`Edit notice ${notice.title}`}
                            title="Edit Notice"
                          >
                            <Edit3 className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setDeleteTargetId(notice._id)}
                            aria-label={`Delete notice ${notice.title}`}
                            title="Delete Notice"
                            className="text-ink-subtle hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </Card>
                </motion.div>
              );
            })}
            </AnimatePresence>
          </div>

          <Pagination
            currentPage={page}
            totalItems={regularNotices.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </>
      ) : null}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingNotice ? 'Edit Announcement' : 'Broadcast Announcement'}
        subtitle="Targeted residents and staff receive an instant in-app notification."
        icon={Megaphone}
        size="md"
        busy={submitting}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsModalOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" form="notice-form" loading={submitting}>
              {editingNotice ? 'Save Changes' : 'Broadcast Now'}
            </Button>
          </>
        }
      >
        <form id="notice-form" onSubmit={handleSubmit} className="space-y-4">
          {modalError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <FormField label="Announcement Title" required>
            <Input
              type="text"
              required
              minLength={2}
              maxLength={200}
              placeholder="e.g. Water tank cleaning or festival dinner"
              value={formData.title}
              onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Category" required>
              <Select
                value={formData.category}
                onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
              >
                <option value="general">General</option>
                <option value="maintenance">Maintenance</option>
                <option value="rules">Rules &amp; Policies</option>
                <option value="events">Events &amp; Mess</option>
                <option value="emergency">Emergency Broadcast</option>
              </Select>
            </FormField>

            <FormField label="Priority" required>
              <Select
                value={formData.priority}
                onChange={(e) => setFormData((prev) => ({ ...prev, priority: e.target.value }))}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </Select>
            </FormField>
          </div>

          <fieldset className="space-y-1.5">
            <legend className="block text-xs font-semibold text-ink-muted">
              Target Audience
            </legend>
            <div className="flex flex-wrap gap-3 p-3 rounded-xl bg-surface-muted/70 border border-line">
              {[
                { id: 'all', label: 'Everyone' },
                { id: 'tenant', label: 'Tenants' },
                { id: 'staff', label: 'Staff' },
                { id: 'admin', label: 'Admin' },
              ].map((roleOpt) => (
                <label
                  key={roleOpt.id}
                  className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={formData.targetRoles.includes(roleOpt.id)}
                    onChange={(e) => handleToggleRole(roleOpt.id, e.target.checked)}
                    className="w-4 h-4 rounded border-line-strong text-brand focus:ring-brand/40"
                  />
                  <span>{roleOpt.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <FormField label="Message" required hint="Minimum 5 characters">
            <Textarea
              rows={4}
              required
              minLength={5}
              maxLength={5000}
              placeholder="Write the full announcement details here..."
              value={formData.content}
              onChange={(e) => setFormData((prev) => ({ ...prev, content: e.target.value }))}
            />
          </FormField>

          <label className="flex items-center gap-2.5 text-xs font-medium text-ink cursor-pointer select-none">
            <input
              type="checkbox"
              checked={formData.isPinned}
              onChange={(e) => setFormData((prev) => ({ ...prev, isPinned: e.target.checked }))}
              className="w-4 h-4 rounded border-line-strong text-brand focus:ring-brand/40"
            />
            <Pin className="w-3.5 h-3.5 text-brand" />
            <span>Pin this notice to the top highlight banner</span>
          </label>
        </form>
      </Modal>

      <ConfirmDeleteModal
        isOpen={!!deleteTargetId}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
        title="Delete Announcement"
        message="Are you sure you want to remove this notice? It will be removed from all resident dashboards."
      />
    </div>
  );
};

export default Notices;
