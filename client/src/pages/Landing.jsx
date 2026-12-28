import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { BRAND_NAME, BRAND_TAGLINE } from '../config/brand';
import { useTheme } from '../context/ThemeContext';
import { Button, Badge, RevealSection, AnimatedNumber, EASE_OUT } from '../components/ui';
import {
  Building2,
  ArrowRight,
  DoorOpen,
  Receipt,
  Wrench,
  UtensilsCrossed,
  ShieldCheck,
  BarChart3,
  ChevronDown,
  Sun,
  Moon,
  CheckCircle2,
  Sparkles,
  Users,
  TrendingUp,
  KeyRound,
  BellRing,
  Layers,
} from 'lucide-react';

const FEATURES = [
  {
    icon: Layers,
    title: 'Multi-PG Admin Isolation',
    desc: 'Every PG owner runs a completely separate workspace with its own rooms, ledger, staff, and unique PG Code — zero data mixing.',
    span: 'lg:col-span-2',
    tint: 'bg-brand-soft text-brand-text',
  },
  {
    icon: DoorOpen,
    title: 'Visual Bed Inventory',
    desc: 'Floor-by-floor room matrix, sharing types, live bed slots, maintenance holds, and one-click resident onboarding.',
    span: '',
    tint: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  {
    icon: Receipt,
    title: 'Precision Rent Ledger',
    desc: 'Generate monthly invoices in bulk, verify UPI screenshot proofs, prevent duplicate UTRs, and issue clean PDF receipts.',
    span: '',
    tint: 'bg-accent-soft text-accent',
  },
  {
    icon: Users,
    title: 'Resident Onboarding & KYC',
    desc: 'Transactional bed allocation, unique Member IDs, masked ID proofs for staff, and notice-period tracking.',
    span: '',
    tint: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  },
  {
    icon: Wrench,
    title: 'Maintenance & SLA Hub',
    desc: 'Kanban & list ticket triage from open to closed with priority sorting, staff assignment, costs, and tenant confirmation.',
    span: '',
    tint: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  },
  {
    icon: UtensilsCrossed,
    title: 'Mess Menu & Headcount',
    desc: 'Publish weekly 4-meal timetables, track opt-ins by date, and cut kitchen food waste with live daily counts.',
    span: 'lg:col-span-2',
    tint: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  },
  {
    icon: BarChart3,
    title: 'Executive P&L Analytics',
    desc: 'Interactive Revenue vs Expenses charts, expense category breakdowns, occupancy audits, and exportable financial reports.',
    span: 'lg:col-span-2',
    tint: 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
  },
  {
    icon: BellRing,
    title: 'Gate Security & Role Portals',
    desc: 'Dedicated views for admins, staff, and residents with host-verified visitor logs, Ctrl+K quick jump, and immutable audit trails.',
    span: 'lg:col-span-2',
    tint: 'bg-stone-200/80 text-stone-700 dark:bg-stone-600/30 dark:text-stone-200',
  },
];

const PREVIEW_OPS = [
  { title: 'UPI proof verified — Room #204', meta: '₹8,500 · Receipt issued', badge: 'Verified', tone: 'success' },
  { title: 'AC filter ticket assigned', meta: 'Room #108 · High priority', badge: 'Assigned', tone: 'warning' },
  { title: 'Visitor checked in — Room #302', meta: 'Family visit · Gate log', badge: 'Inside', tone: 'info' },
];

const FAQS = [
  {
    q: 'Can multiple PG owners use StayDesk separately?',
    a: 'Yes. Each PG owner registers their own isolated PG workspace with a unique PG Code (e.g. STAY01, LEAF02). Rooms, residents, invoices, expenses, notices, and settings are strictly scoped per PG.',
  },
  {
    q: 'What if two PGs have residents with the same name and password?',
    a: 'Residents are never identified by name + password alone. Every account is scoped to its PG Code and receives a globally unique Member ID (e.g. STAY01-T003 vs LEAF02-T003). If the same email and password exist in multiple PGs, StayDesk prompts a workspace selector before signing in.',
  },
  {
    q: 'How does UPI payment verification work?',
    a: 'Residents pay via UPI and upload their transaction screenshot with UTR reference. Admins review the proof side-by-side and approve it to update the ledger and unlock the official PDF receipt.',
  },
  {
    q: 'Does it work on mobile phones and dark mode?',
    a: 'Yes. Every portal — from the mobile resident dashboard to gate visitor logging — adapts cleanly to phones, tablets, and desktops in both warm light and pine-obsidian dark modes.',
  },
];

export const Landing = () => {
  const { isDark, toggleTheme } = useTheme();
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="min-h-screen bg-canvas text-ink overflow-x-clip">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-surface/85 backdrop-blur-xl border-b border-line dark:border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0F6B5D] to-[#199481] text-white flex items-center justify-center shadow-sm shadow-brand/30 transition-transform duration-200 group-hover:scale-105 ring-1 ring-inset ring-white/15">
              <Building2 className="w-[18px] h-[18px]" />
            </div>
            <div>
              <span className="font-display font-bold text-[15px] tracking-tight block leading-none">{BRAND_NAME}</span>
              <span className="text-[10px] text-ink-subtle hidden sm:block mt-0.5">{BRAND_TAGLINE}</span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-ink-muted">
            <a href="#features" className="hover:text-ink transition-colors">Features</a>
            <a href="#multi-pg" className="hover:text-ink transition-colors">Multi-PG Security</a>
            <a href="#workflow" className="hover:text-ink transition-colors">How it works</a>
            <a href="#faq" className="hover:text-ink transition-colors">FAQ</a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <Link to="/register?mode=owner" className="hidden sm:inline-flex">
              <Button variant="secondary" size="sm">Register Your PG</Button>
            </Link>
            <Link to="/login">
              <Button size="sm">
                Sign In
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-grid-pattern border-b border-line">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-[10%] w-[520px] h-[360px] rounded-full bg-brand/15 dark:bg-brand/22 blur-[105px] sd-aurora"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-16 right-[6%] w-[420px] h-[320px] rounded-full bg-accent/12 dark:bg-accent/14 blur-[95px] sd-aurora"
          style={{ animationDelay: '-4s' }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-24 lg:pb-28 grid lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="lg:col-span-6 space-y-6"
          >
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-brand-soft text-brand-text ring-1 ring-inset ring-brand/25">
              <Sparkles className="w-3.5 h-3.5" />
              Multi-PG Hospitality Operations
            </span>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[52px] font-bold tracking-[-0.035em] leading-[1.07] text-ink">
              Calm, isolated control for{' '}
              <span className="bg-gradient-to-r from-[#0F6B5D] via-[#1B8A76] to-[#B86224] dark:from-[#5ECBB9] dark:via-[#4AB8A5] dark:to-[#E59C5A] bg-clip-text text-transparent">
                every PG&nbsp;property.
              </span>
            </h1>

            <p className="text-base sm:text-[17px] text-ink-muted leading-relaxed max-w-xl">
              Replace scattered registers and WhatsApp sheets with {BRAND_NAME}. Each PG owner gets a private workspace, unique PG Code, precision rent billing, and crisp role-based portals.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/register?mode=owner">
                <Button size="lg">
                  Create PG Workspace
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="secondary" size="lg">
                  Sign In to Portal
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-medium text-ink-subtle">
              {['Isolated per PG Code', 'Unique Member IDs', 'PDF & CSV exports'].map((item) => (
                <span key={item} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  {item}
                </span>
              ))}
            </div>
          </motion.div>

          {/* Elevated Animated Dashboard Preview */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.12, ease: EASE_OUT }}
            className="lg:col-span-6 relative"
          >
            <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-2xl bg-surface/95 backdrop-blur-md border border-line dark:border-white/10 shadow-popover absolute -top-5 -right-2 z-20 sd-float">
              <span className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </span>
              <div className="leading-tight">
                <p className="text-[11px] font-bold text-ink tabular-nums">94% On-Time</p>
                <p className="text-[10px] text-ink-subtle">Rent settled</p>
              </div>
            </div>

            <div
              className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-2xl bg-surface/95 backdrop-blur-md border border-line dark:border-white/10 shadow-popover absolute -bottom-4 -left-4 z-20 sd-float"
              style={{ animationDelay: '-2.6s' }}
            >
              <span className="w-7 h-7 rounded-lg bg-accent-soft text-accent flex items-center justify-center">
                <KeyRound className="w-4 h-4" />
              </span>
              <div className="leading-tight">
                <p className="text-[11px] font-bold font-mono text-ink">STAY01 · LEAF02</p>
                <p className="text-[10px] text-ink-subtle">Isolated workspaces</p>
              </div>
            </div>

            <div className="relative z-10 bg-surface/95 backdrop-blur-xl border border-line dark:border-white/10 rounded-3xl shadow-popover p-5 sm:p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-line">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400/90" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/90" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/90" />
                  <span className="ml-2 text-xs font-medium text-ink-subtle">StayDesk Overview</span>
                </div>
                <Badge tone="accent" dot={false} className="font-mono">STAY01</Badge>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div className="p-4 rounded-2xl bg-brand-soft/80 border border-brand/20">
                  <p className="text-[10px] font-semibold text-ink-subtle uppercase tracking-wider">Occupancy</p>
                  <p className="text-2xl sm:text-[28px] font-bold font-display text-ink tabular-nums mt-1">
                    <AnimatedNumber value={88} format={(v) => `${Math.round(v)}%`} />
                  </p>
                  <div className="mt-2.5 h-1.5 rounded-full bg-surface/90 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: '88%' }}
                      transition={{ duration: 0.9, delay: 0.35, ease: EASE_OUT }}
                      className="h-full rounded-full bg-gradient-to-r from-[#0F6B5D] to-[#2DA592]"
                    />
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-emerald-50/80 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-400/20">
                  <p className="text-[10px] font-semibold text-ink-subtle uppercase tracking-wider">Collected</p>
                  <p className="text-2xl sm:text-[28px] font-bold font-display text-ink tabular-nums mt-1">
                    <AnimatedNumber value={133350} format={(v) => `₹${Math.round(v).toLocaleString('en-IN')}`} />
                  </p>
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 mt-1.5">Sample monthly ledger</p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-surface-muted/65 border border-line space-y-2.5">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-semibold text-ink">Recent Operations</span>
                  <span className="text-[11px] text-ink-subtle">Illustrative</span>
                </div>
                {PREVIEW_OPS.map((row, idx) => (
                  <motion.div
                    key={row.title}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.35, delay: 0.4 + idx * 0.09, ease: EASE_OUT }}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface border border-line dark:border-white/[0.06]"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink truncate">{row.title}</p>
                      <p className="text-[11px] text-ink-subtle truncate mt-0.5">{row.meta}</p>
                    </div>
                    <Badge tone={row.tone} dot>{row.badge}</Badge>
                  </motion.div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Multi-PG Disambiguation Showcase */}
      <section id="multi-pg" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-4">
        <RevealSection className="rounded-3xl bg-gradient-to-br from-[#10201C] via-[#15312A] to-[#1D2B24] text-[#F3F2ED] p-8 sm:p-10 lg:p-12 relative overflow-hidden border border-white/10">
          <div aria-hidden="true" className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#2DA592]/20 blur-[90px] pointer-events-none" />
          <div aria-hidden="true" className="absolute -bottom-24 left-12 w-72 h-72 rounded-full bg-[#E59C5A]/15 blur-[90px] pointer-events-none" />

          <div className="relative z-10 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white/10 text-[#9FE4D7] border border-white/15">
                <ShieldCheck className="w-3.5 h-3.5" />
                Zero Collision Identity
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.03em] leading-tight">
                Same name. Same password. Two different PGs. Still 100% isolated.
              </h2>
              <p className="text-sm text-[#C9D4CE] leading-relaxed">
                Every property receives its own unique <strong className="text-white">PG Code</strong> and every member receives a globally unique <strong className="text-white">Member ID</strong>. Database indexes scope emails and rooms per PG, and login asks for workspace selection whenever an email and password match multiple PGs.
              </p>
            </div>

            <div className="lg:col-span-6 grid sm:grid-cols-2 gap-4">
              {[
                { code: 'STAY01', pg: 'StayDesk Executive PG', member: 'STAY01-T003', room: 'Room #102', name: 'Rahul Sharma', note: 'rahul@pg.com · ••••••••' },
                { code: 'LEAF02', pg: 'Greenleaf Residency', member: 'LEAF02-T003', room: 'Room #101', name: 'Rahul Sharma', note: 'rahul@pg.com · ••••••••' },
              ].map((card) => (
                <div key={card.code} className="p-5 rounded-2xl bg-white/[0.06] border border-white/12 backdrop-blur-sm space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#E59C5A]/20 text-[#F4C28E] font-mono text-[11px] font-bold">
                      {card.code}
                    </span>
                    <span className="text-[11px] text-[#9FE4D7] font-mono font-semibold">{card.member}</span>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">{card.pg}</p>
                    <p className="text-xs text-[#C9D4CE] mt-0.5">{card.name} · {card.room}</p>
                  </div>
                  <p className="text-[11px] font-mono text-[#9BB0A7] pt-2 border-t border-white/10">{card.note}</p>
                </div>
              ))}
            </div>
          </div>
        </RevealSection>
      </section>

      {/* Bento Feature Grid */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
        <RevealSection className="max-w-2xl mb-12">
          <Badge tone="brand" dot={false}>Platform Modules</Badge>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-ink mt-3">
            Everything a modern PG needs, without the clutter.
          </h2>
          <p className="text-sm sm:text-base text-ink-muted mt-3 leading-relaxed">
            Every workflow stays consistent from bed allocation to monthly billing and P&amp;L reporting.
          </p>
        </RevealSection>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURES.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <RevealSection key={feat.title} delay={idx * 0.04} className={feat.span}>
                <div className="h-full p-6 rounded-2xl bg-surface border border-line dark:border-white/[0.07] shadow-card hover:shadow-card-hover hover:-translate-y-1 hover:border-line-strong dark:hover:border-white/[0.14] transition-all duration-200 group">
                  <div className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 transition-transform duration-200 group-hover:scale-105 ${feat.tint}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-semibold text-ink">{feat.title}</h3>
                  <p className="text-sm text-ink-muted mt-2 leading-relaxed">{feat.desc}</p>
                </div>
              </RevealSection>
            );
          })}
        </div>
      </section>

      {/* 3-Step Workflow */}
      <section id="workflow" className="border-y border-line bg-surface-muted/45">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <RevealSection className="text-center max-w-2xl mx-auto mb-12">
            <Badge tone="neutral" dot={false}>Simple Workflow</Badge>
            <h2 className="font-display text-3xl font-bold tracking-[-0.03em] text-ink mt-3">
              From new PG owner to settled ledger in 3 steps
            </h2>
          </RevealSection>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              { step: '01', title: 'Create Your PG Workspace', desc: 'Register your property in seconds and get a unique PG Code for staff and resident onboarding.' },
              { step: '02', title: 'Add Rooms & Onboard Residents', desc: 'Configure sharing types and assign beds with KYC records, PG Code, and unique Member IDs.' },
              { step: '03', title: 'Collect, Resolve & Report', desc: 'Batch-generate invoices, approve UPI proofs, resolve tickets on Kanban, and export P&L reports.' },
            ].map((item, idx) => (
              <RevealSection key={item.step} delay={idx * 0.08}>
                <div className="h-full p-6 rounded-2xl bg-surface border border-line dark:border-white/[0.07] shadow-card hover:shadow-card-hover transition-all duration-200">
                  <span className="font-display text-3xl font-bold bg-gradient-to-br from-brand-text to-accent bg-clip-text text-transparent tabular-nums">
                    {item.step}
                  </span>
                  <h3 className="text-base font-semibold text-ink mt-3">{item.title}</h3>
                  <p className="text-sm text-ink-muted mt-2 leading-relaxed">{item.desc}</p>
                </div>
              </RevealSection>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Accordion */}
      <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <RevealSection className="text-center mb-10">
          <Badge tone="neutral" dot={false}>FAQ</Badge>
          <h2 className="font-display text-3xl font-bold tracking-[-0.03em] text-ink mt-3">
            Common questions
          </h2>
        </RevealSection>

        <div className="space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            const panelId = `faq-panel-${idx}`;
            return (
              <div key={item.q} className="bg-surface border border-line dark:border-white/[0.07] rounded-2xl overflow-hidden shadow-card">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left font-semibold text-sm text-ink hover:bg-surface-muted/40 transition-colors"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`w-4 h-4 text-ink-subtle shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180 text-brand-text' : ''}`} />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      role="region"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.24, ease: EASE_OUT }}
                      className="overflow-hidden"
                    >
                      <div className="px-5 pb-4 text-sm text-ink-muted leading-relaxed">
                        {item.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-subtle">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#0F6B5D] to-[#199481] text-white flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
            <span className="font-display font-semibold text-ink">{BRAND_NAME}</span>
            <span>· {BRAND_TAGLINE}</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-ink transition-colors">Sign In</Link>
            <Link to="/register" className="hover:text-ink transition-colors">Join PG</Link>
            <Link to="/register?mode=owner" className="hover:text-ink transition-colors">Register PG</Link>
            <span>&copy; {new Date().getFullYear()} {BRAND_NAME}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
