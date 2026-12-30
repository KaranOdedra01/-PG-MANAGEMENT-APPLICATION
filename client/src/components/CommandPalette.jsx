import { useDialogFocus } from './ui/useDialogFocus';
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  LayoutDashboard,
  ClipboardList,
  DoorOpen,
  Users,
  UtensilsCrossed,
  ShieldCheck,
  Receipt,
  DollarSign,
  FileText,
  Wrench,
  Megaphone,
  UserPlus,
  Bell,
  Settings,
  User,
  Sun,
  Moon,
  ArrowRight,
  CornerDownLeft,
  Command,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../api/axios';
import { EASE_OUT } from './ui/motionTokens';

const PAGES = [
  { id: 'dashboard', label: 'Dashboard', section: 'Navigate', path: '/dashboard', icon: LayoutDashboard, roles: ['admin', 'staff', 'tenant'], keywords: 'home overview stats kpi' },
  { id: 'my-tasks', label: 'My Tasks', section: 'Navigate', path: '/my-tasks', icon: ClipboardList, roles: ['admin', 'staff'], keywords: 'queue assigned work' },
  { id: 'rooms', label: 'Rooms & Beds', section: 'Navigate', path: '/rooms', icon: DoorOpen, roles: ['admin', 'staff'], keywords: 'floor inventory vacant' },
  { id: 'tenants', label: 'Tenants & KYC', section: 'Navigate', path: '/tenants', icon: Users, roles: ['admin', 'staff'], keywords: 'residents onboard checkout' },
  { id: 'mess', label: 'Mess & Food', section: 'Navigate', path: '/mess', icon: UtensilsCrossed, roles: ['admin', 'staff', 'tenant'], keywords: 'menu meals headcount lunch dinner' },
  { id: 'visitors', label: 'Visitor Logs', section: 'Navigate', path: '/visitors', icon: ShieldCheck, roles: ['admin', 'staff'], keywords: 'gate security guest' },
  { id: 'invoices', label: 'Rent & Invoicing', tenantLabel: 'My Invoices', section: 'Navigate', path: '/invoices', icon: Receipt, roles: ['admin', 'staff', 'tenant'], keywords: 'billing payment upi receipt dues' },
  { id: 'expenses', label: 'Expenses', section: 'Navigate', path: '/expenses', icon: DollarSign, roles: ['admin'], keywords: 'costs bills salary electricity' },
  { id: 'reports', label: 'Reports & Analytics', section: 'Navigate', path: '/reports', icon: FileText, roles: ['admin'], keywords: 'pdf csv export profit loss audit' },
  { id: 'complaints', label: 'Complaints & Maintenance', section: 'Navigate', path: '/complaints', icon: Wrench, roles: ['admin', 'staff', 'tenant'], keywords: 'tickets repairs kanban sla' },
  { id: 'notices', label: 'Notice Board', section: 'Navigate', path: '/notices', icon: Megaphone, roles: ['admin', 'staff', 'tenant'], keywords: 'announcements broadcast' },
  { id: 'staff', label: 'Staff Management', section: 'Navigate', path: '/staff-management', icon: UserPlus, roles: ['admin'], keywords: 'caretaker personnel accounts' },
  { id: 'notifications', label: 'Notifications', section: 'Navigate', path: '/notifications', icon: Bell, roles: ['admin', 'staff', 'tenant'], keywords: 'alerts inbox unread' },
  { id: 'settings', label: 'PG Settings', tenantLabel: 'PG Info & Rules', section: 'Navigate', path: '/settings', icon: Settings, roles: ['admin', 'staff', 'tenant'], keywords: 'upi timing wifi rules emergency' },
  { id: 'profile', label: 'My Profile', section: 'Navigate', path: '/profile', icon: User, roles: ['admin', 'staff', 'tenant'], keywords: 'password account security' },
];

export const CommandPalette = ({ isOpen, onClose }) => {
  const { user } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const role = user?.role || 'tenant';

  const [query, setQuery] = useState('');
  const [liveResults, setLiveResults] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const panelRef = useDialogFocus(isOpen, onClose);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setLiveResults([]);
      setActiveIndex(0);
    }
  }, [isOpen]);

  // Lightweight live entity search when typing 2+ characters
  useEffect(() => {
    if (!isOpen) return;
    const q = query.trim();
    if (q.length < 2) {
      setLiveResults([]);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const requests = [
          api.get('/complaints', { params: { search: q, limit: 4 } }).catch(() => null),
        ];
        if (role !== 'tenant') {
          requests.push(
            api.get('/rooms', { params: { search: q } }).catch(() => null),
            api.get('/tenants', { params: { search: q, limit: 4 } }).catch(() => null)
          );
        }
        const [cmpRes, roomRes, tenRes] = await Promise.all(requests);
        if (cancelled) return;

        const items = [];
        const qLower = q.toLowerCase();
        if (roomRes?.data?.data) {
          roomRes.data.data
            .filter((r) => String(r.roomNumber || '').toLowerCase().includes(qLower))
            .slice(0, 3)
            .forEach((r) => {
              items.push({
                id: `room-${r._id}`,
                label: `Room #${r.roomNumber}`,
                subtitle: `${r.type} · ${r.occupiedBeds || 0}/${r.capacity} beds occupied`,
                section: 'Live Matches',
                icon: DoorOpen,
                action: () => navigate('/rooms'),
              });
            });
        }
        if (tenRes?.data?.data) {
          tenRes.data.data.slice(0, 3).forEach((t) => {
            items.push({
              id: `tenant-${t._id}`,
              label: t.name,
              subtitle: `Room #${t.roomNumber || '—'} · ${t.status}`,
              section: 'Live Matches',
              icon: Users,
              action: () => navigate('/tenants'),
            });
          });
        }
        if (cmpRes?.data?.data) {
          cmpRes.data.data.slice(0, 3).forEach((c) => {
            items.push({
              id: `cmp-${c._id}`,
              label: c.title,
              subtitle: `Room #${c.roomNumber || '—'} · ${c.status}`,
              section: 'Live Matches',
              icon: Wrench,
              action: () => navigate(`/complaints?search=${encodeURIComponent(c.ticketNumber || c.title || '')}`),
            });
          });
        }
        setLiveResults(items);
      } catch {
        // Silent fail on live search
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, isOpen, role, navigate]);

  const staticItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pageItems = PAGES.filter((p) => p.roles.includes(role)).map((p) => ({
      id: p.id,
      label: role === 'tenant' && p.tenantLabel ? p.tenantLabel : p.label,
      subtitle: p.path,
      section: 'Navigate',
      keywords: p.keywords,
      icon: p.icon,
      action: () => navigate(p.path),
    }));

    const quickActions = [
      {
        id: 'toggle-theme',
        label: isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        subtitle: 'Toggle StayDesk appearance',
        section: 'Actions',
        keywords: 'theme dark light color mode',
        icon: isDark ? Sun : Moon,
        action: () => toggleTheme(),
      },
      ...(role === 'admin'
        ? [
            {
              id: 'quick-onboard',
              label: 'Onboard New Tenant',
              subtitle: 'Open onboarding dialog',
              section: 'Actions',
              keywords: 'add resident checkin create tenant',
              icon: UserPlus,
              action: () => navigate('/tenants?onboard=true'),
            },
          ]
        : []),
    ];

    const all = [...quickActions, ...pageItems];
    if (!q) return all;
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle || '').toLowerCase().includes(q) ||
        (item.keywords || '').toLowerCase().includes(q)
    );
  }, [query, role, isDark, toggleTheme, navigate]);

  const combined = useMemo(() => [...liveResults, ...staticItems], [liveResults, staticItems]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const executeItem = (item) => {
    if (!item) return;
    onClose?.();
    item.action?.();
  };

  const handleKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (combined.length ? (prev + 1) % combined.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (combined.length ? (prev - 1 + combined.length) % combined.length : 0));
    } else if (e.key === 'Enter' && combined[activeIndex]) {
      e.preventDefault();
      executeItem(combined[activeIndex]);
    }
  };

  const grouped = useMemo(() => {
    const map = new Map();
    combined.forEach((item, idx) => {
      if (!map.has(item.section)) map.set(item.section, []);
      map.get(item.section).push({ ...item, flatIndex: idx });
    });
    return Array.from(map.entries());
  }, [combined]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="cmd-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: EASE_OUT }}
          onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
          className="fixed inset-0 z-[80] bg-[#07100D]/60 dark:bg-black/75 backdrop-blur-md flex items-start justify-center pt-[min(10dvh,72px)] px-4"
        >
          <motion.div
            key="cmd-panel"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.2, ease: EASE_OUT }}
            className="w-full max-w-xl bg-surface border border-line dark:border-white/10 rounded-2xl shadow-popover overflow-hidden"
          >
            {/* Search input */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line">
              <Search className="w-4 h-4 text-brand-text shrink-0" />
              <input
                onKeyDown={handleKeyDown}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search pages, rooms, residents, tickets, or actions..."
                aria-label="Command search"
                className="min-w-0 flex-1 bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
              />
              <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-surface-muted border border-line text-[10px] font-semibold text-ink-subtle">
                ESC
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-[min(55dvh,calc(90dvh-128px))] overflow-y-auto p-2 space-y-3">
              {combined.length === 0 ? (
                <p className="text-center py-10 text-xs text-ink-subtle">
                  No matches for &ldquo;{query}&rdquo;
                </p>
              ) : (
                grouped.map(([section, items]) => (
                  <div key={section}>
                    <p className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-widest text-ink-subtle">
                      {section}
                    </p>
                    <div className="space-y-0.5">
                      {items.map((item) => {
                        const Icon = item.icon;
                        const active = item.flatIndex === activeIndex;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => setActiveIndex(item.flatIndex)}
                            onClick={() => executeItem(item)}
                            className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                              active
                                ? 'bg-brand-soft text-brand-text'
                                : 'text-ink hover:bg-surface-muted/70'
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                  active
                                    ? 'bg-brand text-white shadow-sm'
                                    : 'bg-surface-muted text-ink-muted'
                                }`}
                              >
                                <Icon className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <p className={`text-sm font-semibold truncate ${active ? 'text-brand-text' : 'text-ink'}`}>
                                  {item.label}
                                </p>
                                {item.subtitle && (
                                  <p className="text-[11px] text-ink-subtle truncate">{item.subtitle}</p>
                                )}
                              </div>
                            </div>
                            {active ? (
                              <CornerDownLeft className="w-3.5 h-3.5 text-brand-text shrink-0" />
                            ) : (
                              <ArrowRight className="w-3.5 h-3.5 text-ink-subtle/40 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer hints */}
            <div className="px-4 py-2.5 border-t border-line bg-surface-muted/40 flex items-center justify-between text-[11px] text-ink-subtle">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded bg-surface border border-line text-[10px]">↑↓</kbd> navigate
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 rounded bg-surface border border-line text-[10px]">↵</kbd> select
                </span>
              </div>
              <span className="inline-flex items-center gap-1 font-medium">
                <Command className="w-3 h-3" /> StayDesk Quick Jump
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
