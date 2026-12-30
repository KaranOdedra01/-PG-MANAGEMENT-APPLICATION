import { useDialogFocus } from './ui/useDialogFocus';
import { useToast } from '../context/ToastContext';
import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useNotifications } from '../context/NotificationsContext';
import { BRAND_NAME } from '../config/brand';
import { SPRING_SNAPPY } from './ui/motionTokens';
import {
  LayoutDashboard,
  DoorOpen,
  Users,
  Receipt,
  DollarSign,
  Wrench,
  Megaphone,
  UtensilsCrossed,
  ShieldCheck,
  FileText,
  X,
  ClipboardList,
  UserPlus,
  Bell,
  Settings,
  User,
  PanelLeftClose,
  PanelLeftOpen,
  Copy,
  Check,
} from 'lucide-react';

const NAV_GROUPS = [
  {
    title: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'tenant', 'staff'] },
      { to: '/my-tasks', label: 'My Tasks', icon: ClipboardList, roles: ['admin', 'staff'] },
    ],
  },
  {
    title: 'Property',
    items: [
      { to: '/rooms', label: 'Rooms & Beds', icon: DoorOpen, roles: ['admin', 'staff'] },
      { to: '/tenants', label: 'Tenants & KYC', icon: Users, roles: ['admin', 'staff'] },
      { to: '/mess', label: 'Mess & Food', icon: UtensilsCrossed, roles: ['admin', 'tenant', 'staff'] },
      { to: '/visitors', label: 'Visitor Logs', icon: ShieldCheck, roles: ['admin', 'staff'] },
    ],
  },
  {
    title: 'Finance',
    items: [
      { to: '/invoices', label: 'Rent & Invoicing', tenantLabel: 'My Invoices', icon: Receipt, roles: ['admin', 'tenant', 'staff'] },
      { to: '/expenses', label: 'Expenses', icon: DollarSign, roles: ['admin'] },
      { to: '/reports', label: 'Reports', icon: FileText, roles: ['admin'] },
    ],
  },
  {
    title: 'Community',
    items: [
      { to: '/complaints', label: 'Complaints', tenantLabel: 'Help & Tickets', icon: Wrench, roles: ['admin', 'tenant', 'staff'] },
      { to: '/notices', label: 'Notice Board', icon: Megaphone, roles: ['admin', 'tenant', 'staff'] },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/staff-management', label: 'Staff', icon: UserPlus, roles: ['admin'] },
      { to: '/notifications', label: 'Notifications', icon: Bell, roles: ['admin', 'tenant', 'staff'], showUnread: true },
      { to: '/settings', label: 'PG Settings', tenantLabel: 'PG Info & Rules', icon: Settings, roles: ['admin', 'tenant', 'staff'] },
      { to: '/profile', label: 'My Profile', icon: User, roles: ['admin', 'tenant', 'staff'] },
    ],
  },
];

export const Sidebar = ({ isOpen, onClose, collapsed, onToggleCollapse }) => {
  const { user } = useAuth();
  const toast = useToast();
  const { settings } = useSettings();
  const { unreadCount } = useNotifications();
  const [copiedCode, setCopiedCode] = useState(false);
  const role = user?.role || 'tenant';
  const pgCode = user?.pgCode || settings?.pgCode || '';
  const pgName = settings?.hostelName || user?.pgName || BRAND_NAME;

  const handleCopyCode = () => {
    const failed = () => toast.info('Copy this PG code manually: ' + pgCode);
    if (!navigator.clipboard?.writeText) return failed();
    navigator.clipboard.writeText(pgCode).then(() => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    }).catch(failed);
  };

  const panelRef = useDialogFocus(isOpen, onClose);
  useEffect(() => {
    if (!isOpen) return;
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => { if (desktop.matches) onClose(); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [isOpen, onClose]);

  const groups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => item.roles.includes(role)),
  })).filter((g) => g.items.length > 0);

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-[#07100D]/55 backdrop-blur-sm z-40 lg:hidden sd-fade-in"
          aria-hidden="true"
        />
      )}

      <aside
        ref={panelRef}
        role={isOpen ? 'dialog' : undefined}
        aria-modal={isOpen || undefined}
        aria-label="Primary navigation"
        className={`rail fixed lg:sticky top-0 inset-y-0 left-0 z-50 h-[100dvh] bg-surface border-r border-line dark:border-white/[0.06] shrink-0 flex flex-col justify-between transition-[width,transform] duration-200 ease-out ${
          collapsed ? 'lg:w-[76px] w-64' : 'w-64'
        } ${isOpen ? 'translate-x-0' : 'invisible lg:visible -translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-4 border-b border-line dark:border-white/[0.06] shrink-0">
          <NavLink
            to="/dashboard"
            onClick={onClose}
            className="flex items-center gap-3 min-w-0 rounded-xl focus-visible:ring-2 focus-visible:ring-brand/50 group"
          >
            <img src="/favicon.svg" alt="" width="38" height="38" />
            <div className={`min-w-0 ${collapsed ? 'lg:hidden' : ''}`}>
              <span className="font-display font-bold text-[21px] tracking-tight text-ink block leading-none">
                {BRAND_NAME}
              </span>
            </div>
          </NavLink>

          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-ink-subtle hover:text-ink hover:bg-surface-muted transition-colors"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Grouped Navigation with layoutId gliding pill */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-3">
          {groups.map((group) => (
            <div key={group.title}>
              <p
                className={`px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-ink-subtle ${
                  collapsed ? 'lg:hidden' : ''
                }`}
              >
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const label = role === 'tenant' && item.tenantLabel ? item.tenantLabel : item.label;
                  const badge = item.showUnread && unreadCount > 0 ? unreadCount : 0;

                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={onClose}
                      aria-label={label}
                      title={collapsed ? label : undefined}
                      className={({ isActive }) =>
                        `relative group flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors duration-150 ${
                          collapsed ? 'lg:justify-center lg:px-0' : ''
                        } ${
                          isActive
                            ? 'text-brand-text font-semibold'
                            : 'text-ink-muted hover:text-ink'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <motion.span
                              layoutId="sidebar-active-pill"
                              transition={SPRING_SNAPPY}
                              aria-hidden="true"
                              className="absolute inset-0 rounded-xl bg-brand"
                            />
                          )}
                          {isActive && (
                            <motion.span
                              layoutId="sidebar-active-bar"
                              transition={SPRING_SNAPPY}
                              aria-hidden="true"
                              className="absolute left-0 top-2 bottom-2 w-[4px] rounded-full bg-yellow-300"
                            />
                          )}
                          {!isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 rounded-xl bg-surface-muted/0 group-hover:bg-surface-muted/80 transition-colors duration-150"
                            />
                          )}
                          <Icon className="relative z-10 w-[18px] h-[18px] shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
                          <span className={`relative z-10 truncate flex-1 ${collapsed ? 'lg:hidden' : ''}`}>{label}</span>
                          {badge > 0 && (
                            <span
                              className={`relative z-10 text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-500 text-white tabular-nums leading-none ${
                                collapsed ? 'lg:absolute lg:top-1 lg:right-2 lg:px-1 lg:min-w-[16px] lg:text-center' : ''
                              }`}
                            >
                              {badge > 99 ? '99+' : badge}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer: Active PG workspace badge + collapse toggle */}
        <div className="p-3 border-t border-line dark:border-white/[0.06] shrink-0 space-y-2">
          {pgCode && (
            <div className={`px-3 py-2 rounded-xl bg-accent-soft border border-accent/20 ${collapsed ? 'lg:hidden' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-accent leading-none">
                    PG Code
                  </p>
                  <p className="text-xs font-mono font-bold text-ink mt-1 truncate">{pgCode}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  aria-label="Copy PG Code"
                  title={`Copy ${pgCode}`}
                  className="p-1.5 rounded-lg text-accent hover:bg-accent/15 transition-colors shrink-0"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[10px] text-ink-subtle truncate mt-1">{pgName}</p>
            </div>
          )}


          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`hidden lg:flex w-full items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-ink-subtle hover:text-ink hover:bg-surface-muted transition-colors ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <>
                <PanelLeftClose className="w-4 h-4" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
