import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../api/axios';
import { BRAND_NAME, BRAND_TAGLINE } from '../config/brand';
import { Button, FormField, Input, Badge, EASE_OUT } from '../components/ui';
import {
  Building2,
  Lock,
  Mail,
  Shield,
  User,
  Wrench,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  BedDouble,
  Receipt,
  ShieldCheck,
  KeyRound,
  Layers,
  Sun,
  Moon,
} from 'lucide-react';

const HIGHLIGHTS = [
  { icon: Layers, title: 'Multi-PG Workspace Isolation', desc: 'Separate rooms, rent ledgers, staff, and notices for every PG owner.' },
  { icon: BedDouble, title: 'Live Bed Inventory', desc: 'Track room occupancy, transfers, and availability across every floor.' },
  { icon: Receipt, title: 'Automated Rent Ledger', desc: 'Integer-precision billing, UPI proof verification, and instant PDF receipts.' },
];

export const Login = () => {
  const [identifier, setIdentifier] = useState('');
  const [pgCode, setPgCode] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [pgMatches, setPgMatches] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    let active = true;
    api.get('/auth/demo-accounts')
      .then((res) => {
        if (active && res.data?.success && Array.isArray(res.data.data)) {
          setDemoAccounts(res.data.data);
        }
      })
      .catch(() => {
        // Demo accounts disabled in production
      });
    return () => { active = false; };
  }, []);

  const redirectAfterLogin = () => {
    const fromPath = location.state?.from?.pathname;
    const safeTarget = fromPath && fromPath.startsWith('/') && !fromPath.startsWith('//')
      ? fromPath
      : '/dashboard';
    navigate(safeTarget, { replace: true });
  };

  const executeLogin = async (targetIdentifier, targetPassword, targetPgCode = '') => {
    setError('');
    setSubmitting(true);
    try {
      await login(targetIdentifier, targetPassword, targetPgCode);
      setPgMatches([]);
      redirectAfterLogin();
    } catch (err) {
      const resData = err.response?.data;
      if (err.response?.status === 409 && resData?.code === 'PG_SELECTION_REQUIRED' && Array.isArray(resData.matches)) {
        setPgMatches(resData.matches);
        setError('');
      } else {
        setError(resData?.message || err.message || 'Login failed');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    executeLogin(identifier.trim(), password, pgCode.trim());
  };

  const applyDemo = (acct) => {
    setIdentifier(acct.email);
    setPgCode(acct.pgCode || '');
    setPassword(acct.password);
    setPgMatches([]);
    setError('');
  };

  const hasCollisionDemo = demoAccounts.filter((a) => a.email === 'rahul@pg.com').length > 1;

  return (
    <div className="min-h-screen sd-ambient-canvas flex">
      {/* Left Brand Showcase Panel */}
      <div className="hidden lg:flex lg:w-[46%] relative bg-gradient-to-br from-[#0B1915] via-[#102E27] to-[#0D1E1A] text-white p-12 flex-col justify-between overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-[#2DA592]/25 rounded-full blur-[110px] sd-aurora pointer-events-none" />
        <div className="absolute -bottom-32 -left-24 w-96 h-96 bg-[#E59C5A]/18 rounded-full blur-[110px] sd-aurora pointer-events-none" style={{ animationDelay: '-5s' }} />

        <Link to="/" className="relative z-10 inline-flex items-center gap-3 w-fit group">
          <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md border border-white/15 flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
            <Building2 className="w-5 h-5 text-[#F4C28E]" />
          </div>
          <div>
            <span className="font-display font-bold text-lg tracking-tight block leading-none">{BRAND_NAME}</span>
            <span className="text-xs text-[#9FE4D7]/85 block mt-1">{BRAND_TAGLINE}</span>
          </div>
        </Link>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          className="relative z-10 max-w-md space-y-8"
        >
          <div>
            <h1 className="font-display text-4xl font-bold tracking-[-0.03em] leading-[1.1]">
              One platform. Every PG stays private.
            </h1>
            <p className="mt-4 text-sm text-[#C4D3CC] leading-relaxed">
              Sign in with your <strong className="text-white">Email + PG Code</strong> or your unique <strong className="text-white">Member ID</strong> (like <span className="font-mono text-[#F4C28E]">STAY01-T003</span>) — even if another PG has someone with the exact same name and password.
            </p>
          </div>

          <div className="space-y-3.5">
            {HIGHLIGHTS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.4, delay: 0.15 + idx * 0.08, ease: EASE_OUT }}
                  className="flex items-start gap-3.5 p-4 rounded-2xl bg-white/[0.055] border border-white/10 backdrop-blur-md hover:bg-white/[0.09] transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#2DA592]/25 text-[#9FE4D7] ring-1 ring-inset ring-[#9FE4D7]/20 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    <p className="text-xs text-[#C4D3CC] mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-[#9FE4D7]/85">
          <CheckCircle2 className="w-4 h-4 text-[#5ECBB9]" />
          <span>PG-scoped auth · Unique Member IDs · Full audit trails</span>
        </div>
      </div>

      {/* Right Auth Form Panel */}
      <div className="flex-1 flex flex-col justify-center px-5 pt-16 pb-10 sm:px-10 lg:py-10 lg:px-14 relative overflow-hidden">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 p-2.5 rounded-xl bg-surface/90 border border-line text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors shadow-sm"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 w-96 h-96 bg-brand/10 dark:bg-brand/14 rounded-full blur-[110px]"
        />

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: EASE_OUT }}
          className="relative z-10 w-full max-w-[440px] mx-auto bg-surface/95 backdrop-blur-xl border border-line dark:border-white/[0.08] rounded-3xl shadow-popover p-7 sm:p-8"
        >
          <Link to="/" className="lg:hidden inline-flex items-center gap-2.5 mb-6">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0F6B5D] to-[#199481] flex items-center justify-center text-white shadow-sm">
              <Building2 className="w-5 h-5" />
            </div>
            <span className="font-display font-bold text-lg text-ink">{BRAND_NAME}</span>
          </Link>

          <AnimatePresence mode="wait">
            {pgMatches.length > 0 ? (
              <motion.div
                key="pg-picker"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="space-y-5"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-accent bg-accent-soft px-2.5 py-0.5 rounded-full mb-2">
                    <ShieldCheck className="w-3 h-3" /> Workspace Disambiguation
                  </span>
                  <h2 className="font-display text-2xl font-bold text-ink tracking-[-0.03em]">
                    Choose your PG property
                  </h2>
                  <p className="mt-1.5 text-xs text-ink-muted leading-relaxed">
                    Your email and password matched <strong>{pgMatches.length}</strong> different PGs. Select which property you want to open.
                  </p>
                </div>

                {error && (
                  <div role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 flex items-center gap-2 text-xs font-medium text-rose-700 dark:text-rose-300">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="space-y-2.5">
                  {pgMatches.map((match) => (
                    <button
                      key={match.memberId || match.pgCode}
                      type="button"
                      disabled={submitting}
                      onClick={() => executeLogin(identifier.trim(), password, match.pgCode)}
                      className="w-full p-4 rounded-2xl border border-line hover:border-brand bg-surface-muted/45 hover:bg-brand-soft/60 text-left transition-all flex items-center justify-between gap-3 group disabled:opacity-60"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge tone="accent" dot={false} className="font-mono">{match.pgCode}</Badge>
                          <Badge tone="brand" dot={false} className="capitalize">{match.role}</Badge>
                        </div>
                        <p className="text-sm font-bold text-ink truncate">{match.pgName}</p>
                        <p className="text-[11px] text-ink-subtle font-mono truncate">
                          {match.name}{match.roomNumber ? ` · Room #${match.roomNumber}` : ''}{match.memberId ? ` · ${match.memberId}` : ''}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-ink-subtle group-hover:text-brand-text group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  ))}
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  onClick={() => { setPgMatches([]); setError(''); }}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Sign In
                </Button>
              </motion.div>
            ) : (
              <motion.div
                key="login-form"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
              >
                <div className="mb-6">
                  <h2 className="font-display text-2xl sm:text-[28px] font-bold text-ink tracking-[-0.03em]">
                    Welcome back
                  </h2>
                  <p className="mt-1.5 text-sm text-ink-muted">
                    Sign in to your {BRAND_NAME} PG workspace.
                  </p>
                </div>

                {demoAccounts.length > 0 && (
                  <div className="mb-5 space-y-2.5">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-ink-subtle">
                      Quick Demo Access
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {demoAccounts.slice(0, 5).map((acct) => {
                        const Icon = acct.role === 'admin' ? Shield : acct.role === 'staff' ? Wrench : User;
                        const active = identifier === acct.email && pgCode === (acct.pgCode || '');
                        return (
                          <motion.button
                            key={`${acct.pgCode}-${acct.email}`}
                            type="button"
                            whileTap={{ scale: 0.96 }}
                            onClick={() => applyDemo(acct)}
                            className={`p-2 rounded-xl border text-[11px] font-semibold flex flex-col items-center gap-1 transition-all ${
                              active
                                ? 'border-brand bg-brand-soft text-brand-text shadow-sm ring-1 ring-inset ring-brand/25'
                                : 'border-line dark:border-white/[0.08] bg-surface-muted/50 text-ink-muted hover:border-line-strong hover:text-ink hover:bg-surface-muted'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span className="truncate max-w-full">{acct.label || acct.role}</span>
                          </motion.button>
                        );
                      })}
                      {hasCollisionDemo && (
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.96 }}
                          onClick={() => {
                            setIdentifier('rahul@pg.com');
                            setPgCode('');
                            setPassword('Password@123');
                            setPgMatches([]);
                            setError('');
                          }}
                          className={`p-2 rounded-xl border text-[11px] font-semibold flex flex-col items-center gap-1 transition-all ${
                            identifier === 'rahul@pg.com' && !pgCode
                              ? 'border-accent bg-accent-soft text-accent shadow-sm ring-1 ring-inset ring-accent/25'
                              : 'border-accent/30 bg-accent-soft/60 text-accent hover:bg-accent-soft'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span className="truncate max-w-full">Same-Name Test</span>
                        </motion.button>
                      )}
                    </div>
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="mb-4 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/25 flex items-center gap-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  <FormField
                    label="Email Address or Member ID"
                    required
                    hint="e.g. rahul@pg.com or unique ID STAY01-T003"
                  >
                    <div className="relative">
                      <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
                      <Input
                        type="text"
                        required
                        autoComplete="username"
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="you@example.com or STAY01-T003"
                        className="pl-10"
                      />
                    </div>
                  </FormField>

                  <FormField
                    label="PG Code"
                    hint="Optional — required only if your email exists in multiple PGs"
                  >
                    <div className="relative">
                      <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
                      <Input
                        type="text"
                        maxLength={20}
                        value={pgCode}
                        onChange={(e) => setPgCode(e.target.value.toUpperCase())}
                        placeholder="e.g. STAY01 or LEAF02"
                        className="pl-10 font-mono uppercase"
                      />
                    </div>
                  </FormField>

                  <FormField label="Password" required>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-subtle pointer-events-none" />
                      <Input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="pl-10 pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </FormField>

                  <Button type="submit" size="lg" loading={submitting} className="w-full mt-2">
                    {submitting ? 'Signing in...' : 'Sign In to Portal'}
                    {!submitting && <ArrowRight className="w-4 h-4" />}
                  </Button>
                </form>

                <div className="mt-6 pt-5 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <Link to="/" className="text-ink-subtle hover:text-ink font-medium transition-colors">
                    &larr; Back to Home
                  </Link>
                  <div className="flex items-center gap-3">
                    <Link to="/register" className="text-brand-text font-semibold hover:underline">
                      Join PG
                    </Link>
                    <span className="text-line-strong">·</span>
                    <Link to="/register?mode=owner" className="text-accent font-semibold hover:underline">
                      Register New PG
                    </Link>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
};
