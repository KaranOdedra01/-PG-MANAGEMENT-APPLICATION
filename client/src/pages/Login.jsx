import { AuthPanel } from '../components/AuthPanel';
import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../api/axios';
import { BRAND_NAME } from '../config/brand';
import { Button, FormField, Input, Badge } from '../components/ui';
import {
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
  ShieldCheck,
  KeyRound,
  Layers,
  Sun,
  Moon,
} from 'lucide-react';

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
    if (import.meta.env.PROD) return;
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
      <AuthPanel title="Your PG, in good hands." />
      <div className="flex-1 flex flex-col justify-center px-3 pt-16 pb-10 sm:px-10 lg:py-10 lg:px-14 relative overflow-hidden">
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 p-2.5 rounded-xl bg-surface/90 border border-line text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors shadow-sm"
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        <div
          className="relative z-10 w-full max-w-[440px] mx-auto bg-surface border border-line dark:border-white/[0.08] rounded-3xl sd-slide-up shadow-card p-5 sm:p-8"
        >
          <Link to="/" className="lg:hidden inline-flex items-center gap-2.5 mb-6">
            <img src="/favicon.svg" width="36" height="36" alt="" />
            <span className="font-display font-bold text-lg text-ink">{BRAND_NAME}</span>
          </Link>

            {pgMatches.length > 0 ? (
              <div
                key="pg-picker"
                className="space-y-5"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-accent bg-accent-soft px-2.5 py-0.5 rounded-full mb-2">
                    <ShieldCheck className="w-3 h-3" /> Select a property
                  </span>
                  <h1 className="font-display text-2xl font-bold text-ink tracking-[-0.03em]">
                    Choose your PG property
                  </h1>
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
              </div>
            ) : (
              <div
                key="login-form"
              >
                <div className="mb-6">
                  <h1 className="font-display text-2xl sm:text-[28px] font-bold text-ink tracking-[-0.03em]">
                    Welcome back
                  </h1>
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
                          <button
                            key={`${acct.pgCode}-${acct.email}`}
                            type="button"
                            onClick={() => applyDemo(acct)}
                            className={`p-2 rounded-xl border text-[11px] font-semibold flex flex-col items-center gap-1 transition-all ${
                              active
                                ? 'border-brand bg-brand-soft text-brand-text shadow-sm ring-1 ring-inset ring-brand/25'
                                : 'border-line dark:border-white/[0.08] bg-surface-muted/50 text-ink-muted hover:border-line-strong hover:text-ink hover:bg-surface-muted'
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                            <span className="truncate max-w-full">{acct.label || acct.role}</span>
                          </button>
                        );
                      })}
                      {hasCollisionDemo && (
                        <button
                          type="button"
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
                        </button>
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
                    label="PG Code (optional)"
                    hint="Only needed if you use this email at multiple PGs"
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
              </div>
            )}
        </div>
      </div>
    </div>
  );
};
