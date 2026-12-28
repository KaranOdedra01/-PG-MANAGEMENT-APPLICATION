import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useToast } from '../context/ToastContext';
import { useNotifications } from '../context/NotificationsContext';
import { formatRelativeTime } from '../config/brand';
import { Pagination } from '../components/Pagination';
import {
  Card,
  PageHeader,
  Button,
  Badge,
  ListSkeleton,
  EmptyState,
  ErrorState,
  GlidingTabs,
} from '../components/ui';
import {
  Bell,
  CheckCheck,
  Receipt,
  Wrench,
  Megaphone,
  Home,
  CreditCard,
  Users,
  RefreshCw,
} from 'lucide-react';

const PAGE_SIZE = 20;

const TYPE_META = {
  invoice: { icon: Receipt, tone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400', label: 'Invoice' },
  payment: { icon: CreditCard, tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400', label: 'Payment' },
  complaint: { icon: Wrench, tone: 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400', label: 'Complaint' },
  notice: { icon: Megaphone, tone: 'bg-brand-soft text-brand-text', label: 'Notice' },
  room: { icon: Home, tone: 'bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400', label: 'Room' },
  visitor: { icon: Users, tone: 'bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400', label: 'Visitor' },
};

export const Notifications = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { refresh: refreshGlobal, setUnreadCount: setGlobalUnread } = useNotifications();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalAll, setTotalAll] = useState(0);
  const [totalItems, setTotalItems] = useState(0);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/notifications', {
        params: {
          page: currentPage,
          limit: PAGE_SIZE,
          ...(filter === 'unread' ? { unreadOnly: 'true' } : {}),
        },
      });
      if (res.data?.success) {
        setNotifications(res.data.data || []);
        const count = res.data.unreadCount || 0;
        const paginationTotal = res.data.pagination?.total ?? (res.data.data?.length || 0);
        setUnreadCount(count);
        setGlobalUnread(count);
        setTotalItems(paginationTotal);
        setTotalAll(res.data.totalAll ?? paginationTotal);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load notifications.');
    } finally {
      setLoading(false);
    }
  }, [currentPage, filter, setGlobalUnread]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => (filter === 'unread' ? [] : prev.map((n) => ({ ...n, isRead: true }))));
      setUnreadCount(0);
      setGlobalUnread(0);
      if (filter === 'unread') setTotalItems(0);
      toast.success('All notifications marked as read');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to mark notifications as read');
    }
  };

  const handleOpen = async (notif) => {
    if (!notif.isRead) {
      try {
        await api.patch(`/notifications/${notif._id}/read`);
        setNotifications((prev) =>
          filter === 'unread'
            ? prev.filter((n) => n._id !== notif._id)
            : prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => {
          const next = Math.max(0, prev - 1);
          setGlobalUnread(next);
          return next;
        });
        if (filter === 'unread') setTotalItems((prev) => Math.max(0, prev - 1));
      } catch {
        // Still allow navigation
      }
    }
    if (notif.link && notif.link.startsWith('/') && !notif.link.startsWith('//')) {
      navigate(notif.link);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Inbox"
        title="Notifications"
        subtitle="Real-time alerts for rent invoices, payment proofs, maintenance updates, and announcements."
        actions={
          <>
            <Button variant="secondary" onClick={() => { fetchNotifications(); refreshGlobal(); }}>
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </Button>
            {unreadCount > 0 && (
              <Button onClick={handleMarkAllRead}>
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read ({unreadCount})
              </Button>
            )}
          </>
        }
      />

      {/* Filter Pills */}
      <GlidingTabs
        layoutId="notifications-filter-tab"
        value={filter}
        onChange={(val) => { setFilter(val); setCurrentPage(1); }}
        items={[
          { id: 'all', label: `All (${totalAll})` },
          { id: 'unread', label: `Unread (${unreadCount})` },
        ]}
      />

      {error && <ErrorState message={error} onRetry={fetchNotifications} />}

      {loading ? (
        <ListSkeleton rows={6} />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={filter === 'unread' ? 'No unread notifications' : 'Your inbox is empty'}
          description={
            filter === 'unread'
              ? 'You have reviewed every alert.'
              : 'New invoices, maintenance updates, and notices will appear here.'
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-line">
            {notifications.map((notif) => {
              const meta = TYPE_META[notif.type] || {
                icon: Bell,
                tone: 'bg-surface-muted text-ink-muted',
                label: 'System',
              };
              const Icon = meta.icon;
              return (
                <button
                  type="button"
                  key={notif._id}
                  onClick={() => handleOpen(notif)}
                  className={`w-full text-left px-5 py-4 flex items-start gap-4 transition-colors hover:bg-surface-muted/60 ${
                    notif.isRead ? 'opacity-75' : 'bg-brand-soft/30'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${meta.tone}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold text-ink">{notif.title}</h3>
                      <Badge tone={notif.isRead ? 'neutral' : 'brand'}>{meta.label}</Badge>
                      {!notif.isRead && (
                        <span className="w-2 h-2 rounded-full bg-brand shrink-0" aria-label="Unread" />
                      )}
                    </div>
                    <p className="text-xs text-ink-muted mt-1 leading-relaxed">{notif.message}</p>
                  </div>
                  <span className="text-[11px] text-ink-subtle whitespace-nowrap shrink-0 mt-0.5 tabular-nums">
                    {formatRelativeTime(notif.createdAt)}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="px-5 pb-4">
            <Pagination
              currentPage={currentPage}
              totalItems={totalItems}
              pageSize={PAGE_SIZE}
              onPageChange={setCurrentPage}
            />
          </div>
        </Card>
      )}
    </div>
  );
};
