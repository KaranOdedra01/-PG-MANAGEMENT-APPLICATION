import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LogOut,
  Bell,
  CheckCheck,
  Menu,
  Sun,
  Moon,
  ChevronDown,
  User,
  Settings,
  ArrowRight,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import { useNotifications } from '../context/NotificationsContext';
import { BRAND_NAME, formatRelativeTime } from '../config/brand';
import { Avatar } from './ui/Avatar';
import { Badge } from './ui/Badge';
import { EASE_OUT } from './ui/motionTokens';

const ROUTE_TITLES = {
  '/dashboard': 'Dashboard',
  '/my-tasks': 'My Tasks',
  '/rooms': 'Rooms & Beds',
  '/tenants': 'Tenants & KYC',
  '/staff-management': 'Staff Management',
  '/invoices': 'Rent & Invoicing',
  '/expenses': 'Expense Tracker',
  '/complaints': 'Complaints',
  '/notices': 'Notice Board',
  '/mess': 'Mess & Food',
  '/visitors': 'Visitor Logs',
  '/reports': 'Reports & Analytics',
  '/notifications': 'Notifications',
  '/settings': 'PG Settings',
  '/profile': 'My Profile',
};

const ROLE_TONE = {
  admin: 'brand',
  staff: 'warning',
  tenant: 'success',
};

export const Navbar = ({ onToggleSidebar, onOpenCommand }) => {
  const { user, logout } = useAuth();
  const { toggleTheme, isDark } = useTheme();
  const { settings } = useSettings();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const location = useLocation();
  const navigate = useNavigate();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setShowNotifications(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setShowProfileMenu(false);
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        for (const ref of [notifRef, profileRef]) {
          const trigger = ref.current?.querySelector('button[aria-expanded=true]');
          trigger?.focus({ preventScroll: true });
        }
        setShowNotifications(false);
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const pageTitle =
    location.pathname === '/settings'
      ? user?.role === 'admin'
        ? 'PG Settings'
        : 'PG Info & Rules'
      : ROUTE_TITLES[location.pathname] || BRAND_NAME;
  const propertyName = settings?.hostelName || BRAND_NAME;

  const handleNotificationClick = async (n) => {
    try {
      if (!n.isRead) await markAsRead(n._id);
    } catch {
      // Quiet fail
    }
    setShowNotifications(false);
    if (n.link && n.link.startsWith('/') && !n.link.startsWith('//')) {
      navigate(n.link);
    }
  };

  return (
    <header className="workspace-bar relative h-16 bg-surface border-b border-line dark:border-white/[0.06] px-4 sm:px-6 flex items-center justify-between z-30 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <span className="font-display font-semibold text-sm sm:text-[15px] text-ink truncate">
            {pageTitle}
          </span>
          <span className="hidden md:inline-block w-1 h-1 rounded-full bg-line-strong shrink-0" aria-hidden="true" />
          <span className="hidden md:inline-block text-xs font-medium text-ink-subtle truncate max-w-[240px]">
            {propertyName}
          </span>
          {(user?.pgCode || settings?.pgCode) && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-accent-soft text-accent border border-accent/20 font-mono text-[10px] font-bold shrink-0">
              {user?.pgCode || settings?.pgCode}
            </span>
          )}
        </div>
      </div>

      {user && (
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Quick Jump / Command Palette Trigger */}
          {onOpenCommand && (
            <button
              type="button"
              onClick={onOpenCommand}
              aria-label="Open command palette"
              className="hidden lg:inline-flex items-center gap-2.5 h-9 px-3 rounded-xl bg-surface-muted/70 hover:bg-surface-muted border border-line dark:border-white/[0.08] text-xs text-ink-subtle hover:text-ink transition-colors whitespace-nowrap shrink-0 mr-1"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="pr-3">Quick search…</span>
              <kbd className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-surface border border-line text-[10px] font-semibold text-ink-subtle leading-none whitespace-nowrap">
                Ctrl K
              </kbd>
            </button>
          )}
          {onOpenCommand && (
            <button
              type="button"
              onClick={onOpenCommand}
              aria-label="Open quick search"
              className="lg:hidden p-2 text-ink-muted hover:text-ink hover:bg-surface-muted rounded-xl transition-colors shrink-0"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>
          )}

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 text-ink-muted hover:text-ink hover:bg-surface-muted rounded-xl transition-all duration-150 active:scale-95"
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            <motion.span
              key={isDark ? 'sun' : 'moon'}
              initial={{ rotate: -45, opacity: 0, scale: 0.7 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
              className="block"
            >
              {isDark ? (
                <Sun className="w-[18px] h-[18px] text-amber-400" />
              ) : (
                <Moon className="w-[18px] h-[18px]" />
              )}
            </motion.span>
          </button>

          {/* Notification Popover */}
          <div className="sm:relative" ref={notifRef} onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setShowNotifications(false); }}>
            <button
              type="button"
              onClick={() => {
                setShowNotifications((prev) => !prev);
                setShowProfileMenu(false);
              }}
              className="relative p-2 text-ink-muted hover:text-ink hover:bg-surface-muted rounded-xl transition-all duration-150 active:scale-95"
              title="Notifications"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
              aria-expanded={showNotifications}
              aria-haspopup="true"
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[8px] h-2 bg-rose-500 rounded-full ring-2 ring-surface" />
              )}
            </button>

            <AnimatePresence>
              {showNotifications && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.16, ease: EASE_OUT }}
                  className="notification-panel absolute inset-x-2 sm:left-auto sm:right-0 mt-2 sm:w-96 bg-surface border border-line dark:border-white/10 rounded-2xl shadow-popover overflow-hidden z-50"
                >
                  <div className="flex items-center justify-between px-4 py-3 border-b border-line">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-xs text-ink uppercase tracking-wider">Notifications</h4>
                      {unreadCount > 0 && <Badge tone="danger" dot={false}>{unreadCount} new</Badge>}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllAsRead}
                        className="text-[11px] text-brand hover:underline font-semibold inline-flex items-center gap-1"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    )}
                  </div>

                  <div className="min-h-0 max-h-72 overflow-y-auto divide-y divide-line">
                    {notifications.length === 0 ? (
                      <p className="text-center py-8 text-xs text-ink-subtle">You are all caught up</p>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <button
                          type="button"
                          key={n._id}
                          onClick={() => handleNotificationClick(n)}
                          className={`w-full text-left px-4 py-3 transition-colors hover:bg-surface-muted/70 ${
                            n.isRead ? 'opacity-70' : 'bg-brand-soft/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h5 className="text-xs font-semibold text-ink">{n.title}</h5>
                            {!n.isRead && <span className="w-2 h-2 rounded-full bg-brand shrink-0 mt-1" />}
                          </div>
                          <p className="text-xs text-ink-muted mt-0.5 line-clamp-2">{n.message}</p>
                          <span className="text-[10px] text-ink-subtle mt-1 block">
                            {formatRelativeTime(n.createdAt)}
                          </span>
                        </button>
                      ))
                    )}
                  </div>

                  <Link
                    to="/notifications"
                    onClick={() => setShowNotifications(false)}
                    className="flex items-center justify-center gap-1.5 px-4 py-2.5 border-t border-line bg-surface-muted/40 text-xs font-semibold text-brand hover:bg-surface-muted transition-colors"
                  >
                    View all notifications
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="h-5 w-px bg-line mx-1 hidden sm:block" />

          {/* User Profile Dropdown */}
          <div className="relative" ref={profileRef} onBlur={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setShowProfileMenu(false); }}>
            <button
              type="button"
              onClick={() => {
                setShowProfileMenu((prev) => !prev);
                setShowNotifications(false);
              }}
              aria-expanded={showProfileMenu}
              aria-label="Account menu"
              aria-haspopup="menu"
              className="flex items-center gap-2.5 p-1.5 pr-2.5 rounded-xl hover:bg-surface-muted transition-colors"
            >
              <Avatar name={user.name} size="sm" />
              <div className="hidden md:block text-left max-w-[140px]">
                <p className="text-xs font-semibold text-ink truncate leading-tight">{user.name}</p>
                <p className="text-[10px] text-ink-subtle capitalize leading-tight mt-0.5">{user.role}</p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-ink-subtle hidden sm:block" />
            </button>

            <AnimatePresence>
              {showProfileMenu && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.16, ease: EASE_OUT }}
                  className="account-panel absolute right-0 mt-2 w-60 bg-surface border border-line dark:border-white/10 rounded-2xl shadow-popover overflow-hidden z-50"
                >
                  <div className="px-4 py-3 border-b border-line">
                    <p className="text-xs font-semibold text-ink truncate">{user.name}</p>
                    <p className="text-[11px] text-ink-subtle truncate mt-0.5">{user.email}</p>
                    <div className="flex items-center flex-wrap gap-1.5 mt-2">
                      <Badge tone={ROLE_TONE[user.role] || 'neutral'} className="capitalize">
                        {user.role}
                      </Badge>
                      {user.memberId && (
                        <Badge tone="accent" dot={false} className="font-mono">
                          {user.memberId}
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="p-1.5">
                    <Link
                      role="menuitem"
                      to="/profile"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
                    >
                      <User className="w-4 h-4" /> My Profile
                    </Link>
                    <Link
                      role="menuitem"
                      to="/settings"
                      onClick={() => setShowProfileMenu(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
                    >
                      <Settings className="w-4 h-4" /> {user.role === 'admin' ? 'PG Settings' : 'PG Info & Rules'}
                    </Link>
                  </div>
                  <div className="p-1.5 border-t border-line">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={logout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors"
                    >
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
    </header>
  );
};
