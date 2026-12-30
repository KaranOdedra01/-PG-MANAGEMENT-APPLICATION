import { navigateTabs } from '../components/ui/navigateTabs';
import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import api from '../api/axios';
import { DEFAULT_TIMEZONE, formatCurrency } from '../config/brand';
import {
  Card,
  CardHeader,
  PageHeader,
  Button,
  Badge,
  Modal,
  FormField,
  Input,
  Select,
  Textarea,
  CardGridSkeleton,
  EmptyState,
  ErrorState,
} from '../components/ui';
import {
  UtensilsCrossed,
  Sun,
  Sunrise,
  Moon,
  Coffee,
  CheckCircle2,
  Edit3,
  Sparkles,
  RefreshCw,
  ChefHat,
  Eye,
  EyeOff,
} from 'lucide-react';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const MEAL_CONFIG = [
  {
    id: 'breakfast',
    title: 'Breakfast',
    icon: Sunrise,
    iconTone: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
    barTone: 'bg-amber-500',
    timeLabel: '7:30 – 10:00 AM',
    startMinutes: 7 * 60 + 30,
    endMinutes: 10 * 60,
    field: 'breakfast',
  },
  {
    id: 'lunch',
    title: 'Lunch',
    icon: Sun,
    iconTone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
    barTone: 'bg-emerald-500',
    timeLabel: '12:30 – 2:30 PM',
    startMinutes: 12 * 60 + 30,
    endMinutes: 14 * 60 + 30,
    field: 'lunch',
  },
  {
    id: 'snacks',
    title: 'Evening Snacks',
    icon: Coffee,
    iconTone: 'bg-accent-soft text-accent',
    barTone: 'bg-accent',
    timeLabel: '5:00 – 6:30 PM',
    startMinutes: 17 * 60,
    endMinutes: 18 * 60 + 30,
    field: 'snacks',
  },
  {
    id: 'dinner',
    title: 'Dinner',
    icon: Moon,
    iconTone: 'bg-brand-soft text-brand-text',
    barTone: 'bg-brand',
    timeLabel: '8:00 – 10:00 PM',
    startMinutes: 20 * 60,
    endMinutes: 22 * 60,
    field: 'dinner',
  },
];

const getCurrentMinutes = () => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: DEFAULT_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return h * 60 + m;
};

export const Mess = () => {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === 'admin';
  const isTenant = user?.role === 'tenant';

  const [menu, setMenu] = useState([]);
  const [headcount, setHeadcount] = useState(null);
  const [mySubscription, setMySubscription] = useState(null);
  const [selectedDay, setSelectedDay] = useState(() =>
    new Date().toLocaleDateString('en-US', { weekday: 'long', timeZone: DEFAULT_TIMEZONE })
  );
  const [currentMinutes, setCurrentMinutes] = useState(getCurrentMinutes);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showFinishedMeals, setShowFinishedMeals] = useState(false);
  const [togglingMeal, setTogglingMeal] = useState('');

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editFormData, setEditFormData] = useState({
    day: 'Monday',
    breakfast: '',
    lunch: '',
    snacks: '',
    dinner: '',
    specialNote: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [planFormData, setPlanFormData] = useState({ plan: 'full', diet: 'Vegetarian' });
  const [planSubmitting, setPlanSubmitting] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setCurrentMinutes(getCurrentMinutes()), 60000);
    return () => clearInterval(timer);
  }, []);

  const currentDayName = new Date().toLocaleDateString('en-US', { weekday: 'long', timeZone: DEFAULT_TIMEZONE });
  const isSelectedDayToday = selectedDay.toLowerCase() === currentDayName.toLowerCase();

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const requests = [api.get('/mess/menu')];
      if (!isTenant) requests.push(api.get('/mess/headcount'));
      if (isTenant) requests.push(api.get('/mess/my-subscription'));
      const [menuRes, secondRes] = await Promise.all(requests);
      if (menuRes.data?.success) setMenu(menuRes.data.data || []);
      if (!isTenant && secondRes?.data?.success) setHeadcount(secondRes.data.data);
      if (isTenant && secondRes?.data?.success) setMySubscription(secondRes.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load mess details.');
    } finally {
      setLoading(false);
    }
  }, [isTenant]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const activeDayMenu = menu.find((m) => m.day.toLowerCase() === selectedDay.toLowerCase()) || menu[0];

  const handleToggleAttendance = async (mealType, currentAttending) => {
    setTogglingMeal(mealType);
    try {
      await api.patch('/mess/attendance', { mealType, attending: !currentAttending });
      toast.success(`Marked ${!currentAttending ? 'attending' : 'skipping'} ${mealType}`);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update meal attendance');
    } finally {
      setTogglingMeal('');
    }
  };

  const handlePlanSubmit = async (e) => {
    e.preventDefault();
    setPlanSubmitting(true);
    try {
      await api.patch('/mess/plan', planFormData);
      setIsPlanModalOpen(false);
      toast.success('Meal plan updated');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update meal plan');
    } finally {
      setPlanSubmitting(false);
    }
  };

  const openEditModal = (dayMenu) => {
    setEditFormData({
      day: dayMenu.day,
      breakfast: dayMenu.breakfast,
      lunch: dayMenu.lunch,
      snacks: dayMenu.snacks,
      dinner: dayMenu.dinner,
      specialNote: dayMenu.specialNote || '',
    });
    setIsEditModalOpen(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.put('/mess/menu', editFormData);
      setIsEditModalOpen(false);
      toast.success(`${editFormData.day} menu updated`);
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update menu');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadTemplate = async () => {
    setSubmitting(true);
    try {
      await api.post('/mess/menu/seed-template');
      toast.success('Starter 7-day menu loaded');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load starter menu');
    } finally {
      setSubmitting(false);
    }
  };

  const finishedCountToday = isSelectedDayToday
    ? MEAL_CONFIG.filter((meal) => currentMinutes >= meal.endMinutes).length
    : 0;

  const displayedMeals =
    isSelectedDayToday && !showFinishedMeals
      ? MEAL_CONFIG.filter((meal) => currentMinutes < meal.endMinutes)
      : MEAL_CONFIG;

  return (
    <div className="space-y-6">
      <PageHeader
        badge="Dining & Kitchen"
        title="Mess & Food"
        subtitle="Weekly 4-meal menu, live kitchen headcounts, diet preferences, and attendance opt-outs."
        actions={
          <Button variant="secondary" onClick={fetchData} loading={loading}>
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </Button>
        }
      />

      {error && <ErrorState message={error} onRetry={fetchData} />}

      {/* Admin / Staff Live Kitchen Headcount */}
      {!isTenant && headcount && (
        <Card>
          <CardHeader
            title="Today's Kitchen Headcount"
            subtitle="Estimated portions from active resident attendance"
            icon={ChefHat}
            actions={
              <Badge tone="brand" dot={false}>
                {headcount.totalSubscribers ?? 0} Active Subscribers
              </Badge>
            }
          />
          <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {MEAL_CONFIG.filter((m) => m.id !== 'snacks').map((meal) => {
              const Icon = meal.icon;
              const count = headcount.headcount?.[meal.id] || 0;
              const total = Math.max(1, headcount.totalSubscribers || 0);
              const pct = Math.min(100, Math.round((count / total) * 100));
              return (
                <div key={meal.id} className="p-4 rounded-xl bg-surface-muted/60 border border-line space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold text-ink-muted">
                      <span className={`w-6 h-6 rounded-md inline-flex items-center justify-center ${meal.iconTone}`}>
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      {meal.title}
                    </span>
                    <span className="text-[11px] text-ink-subtle tabular-nums">{meal.timeLabel}</span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <p className="font-display text-2xl font-extrabold text-ink tabular-nums">
                      {count}
                      <span className="text-sm font-medium text-ink-subtle ml-1">/ {headcount.totalSubscribers ?? 0}</span>
                    </p>
                    <span className="text-[11px] font-semibold text-ink-muted tabular-nums">{pct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-500 ${meal.barTone}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Tenant Subscription & Attendance */}
      {isTenant && mySubscription && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-ink flex items-center gap-2">
                <ChefHat className="w-4 h-4 text-brand" />
                My Dining Attendance Today
              </h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Skip meals in advance to help our kitchen avoid food waste.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="success" dot={false}>
                {mySubscription.subscription?.plan?.toUpperCase()} • {formatCurrency(mySubscription.subscription?.monthlyCharge || 0)}/mo • {mySubscription.subscription?.diet}
              </Badge>
              <Button
                variant="secondary"
                size="xs"
                onClick={() => {
                  setPlanFormData({
                    plan: mySubscription.subscription?.plan || 'full',
                    diet: mySubscription.subscription?.diet || 'Vegetarian',
                  });
                  setIsPlanModalOpen(true);
                }}
              >
                <Edit3 className="w-3.5 h-3.5" />
                Change Plan
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {MEAL_CONFIG.filter((m) => m.id !== 'snacks').map((meal) => {
              const Icon = meal.icon;
              const isAttending = Boolean(mySubscription.todayAttendance?.[meal.id]);
              const isPassed = currentMinutes >= meal.endMinutes;
              const planDisabled = mySubscription.subscription?.plan === 'none' || (meal.id === 'lunch' && mySubscription.subscription?.plan === '2-meal');
              return (
                <div key={meal.id} className={`p-3.5 rounded-xl bg-surface-muted/60 border border-line flex items-center justify-between gap-3 ${isPassed || planDisabled ? 'opacity-60' : ''}`}>
                  <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${meal.iconTone}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-ink">{meal.title}</p>
                      <p className="text-[10px] text-ink-subtle">
                        {planDisabled ? 'Not in plan' : isPassed ? 'Ended' : meal.timeLabel}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="xs"
                    variant={isAttending && !planDisabled ? 'success' : 'secondary'}
                    disabled={isPassed || planDisabled}
                    loading={togglingMeal === meal.id}
                    onClick={() => handleToggleAttendance(meal.id, isAttending)}
                  >
                    {planDisabled ? 'N/A' : isPassed ? 'Ended' : isAttending ? 'Attending' : 'Skipping'}
                  </Button>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Day Selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none" role="tablist" onKeyDown={navigateTabs} aria-label="Day of week">
        {DAYS.map((d) => {
          const isActive = selectedDay.toLowerCase() === d.toLowerCase();
          const isToday = d.toLowerCase() === currentDayName.toLowerCase();
          return (
            <button
              type="button"
              role="tab"
              tabIndex={isActive ? 0 : -1}
              aria-selected={isActive}
              key={d}
              onClick={() => setSelectedDay(d)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all ${
                isActive
                  ? 'bg-brand text-white border-brand shadow-sm'
                  : 'bg-surface border-line text-ink-muted hover:text-ink hover:bg-surface-muted'
              }`}
            >
              {d}{isToday ? ' · Today' : ''}
            </button>
          );
        })}
      </div>

      {/* Menu Cards */}
      {loading && menu.length === 0 ? (
        <CardGridSkeleton count={4} />
      ) : !activeDayMenu ? (
        <EmptyState
          icon={UtensilsCrossed}
          title="No weekly menu configured"
          description={isAdmin ? 'Load a ready-to-edit 7-day starter menu for this PG in one click.' : 'Ask an administrator to publish the weekly mess timetable.'}
          action={
            isAdmin && (
              <Button onClick={handleLoadTemplate} loading={submitting}>
                <Sparkles className="w-4 h-4" />
                Load Starter 7-Day Menu
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-extrabold text-ink">{activeDayMenu.day}&apos;s Menu</h2>
              {isSelectedDayToday && <Badge tone="success" dot>Live Today</Badge>}
              {activeDayMenu.specialNote && (
                <Badge tone="brand" dot={false}>
                  <Sparkles className="w-3 h-3" /> {activeDayMenu.specialNote}
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isSelectedDayToday && finishedCountToday > 0 && (
                <Button variant="secondary" size="xs" onClick={() => setShowFinishedMeals((v) => !v)}>
                  {showFinishedMeals ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {showFinishedMeals ? 'Hide Ended' : `${finishedCountToday} Ended Hidden`}
                </Button>
              )}
              {isAdmin && (
                <Button variant="secondary" size="xs" onClick={() => openEditModal(activeDayMenu)}>
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Menu
                </Button>
              )}
            </div>
          </div>

          {displayedMeals.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="All meals for today have ended"
              description="Check tomorrow's timetable or toggle completed meals back into view."
              action={
                <div className="flex flex-wrap gap-2 justify-center">
                  <Button onClick={() => setSelectedDay(DAYS[(DAYS.indexOf(currentDayName) + 1) % DAYS.length])}>
                    View Tomorrow&apos;s Menu
                  </Button>
                  <Button variant="secondary" onClick={() => setShowFinishedMeals(true)}>
                    Show Completed
                  </Button>
                </div>
              }
            />
          ) : (
            <div
              className={
                displayedMeals.length === 1
                  ? 'grid grid-cols-1 max-w-md gap-4'
                  : displayedMeals.length === 2
                  ? 'grid grid-cols-1 sm:grid-cols-2 gap-4'
                  : displayedMeals.length === 3
                  ? 'grid grid-cols-1 sm:grid-cols-3 gap-4'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'
              }
            >
              {displayedMeals.map((meal) => {
                const Icon = meal.icon;
                const isPast = isSelectedDayToday && currentMinutes >= meal.endMinutes;
                const isServing = isSelectedDayToday && currentMinutes >= meal.startMinutes && currentMinutes < meal.endMinutes;
                return (
                  <Card key={meal.id} hover className={`p-5 space-y-3 ${isPast ? 'opacity-65' : ''}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${meal.iconTone}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] font-medium text-ink-subtle block">{meal.timeLabel}</span>
                        {isServing && <Badge tone="success" dot className="mt-1">Serving Now</Badge>}
                        {isPast && <Badge tone="neutral" dot={false} className="mt-1">Ended</Badge>}
                      </div>
                    </div>
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-ink-subtle">{meal.title}</h3>
                      <p className="text-sm text-ink mt-1.5 leading-relaxed whitespace-pre-line">
                        {activeDayMenu[meal.field] || 'Chef selection'}
                      </p>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Edit Menu Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        busy={submitting}
        icon={UtensilsCrossed}
        title={`Edit ${editFormData.day} Menu`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsEditModalOpen(false)} disabled={submitting}>Cancel</Button>
            <Button type="submit" form="mess-menu-form" loading={submitting}>Save Menu</Button>
          </>
        }
      >
        <form id="mess-menu-form" onSubmit={handleEditSubmit} className="space-y-4">
          <FormField label="Breakfast" required>
            <Input required value={editFormData.breakfast} onChange={(e) => setEditFormData({ ...editFormData, breakfast: e.target.value })} />
          </FormField>
          <FormField label="Lunch" required>
            <Textarea required rows={2} value={editFormData.lunch} onChange={(e) => setEditFormData({ ...editFormData, lunch: e.target.value })} />
          </FormField>
          <FormField label="Evening Snacks" required>
            <Input required value={editFormData.snacks} onChange={(e) => setEditFormData({ ...editFormData, snacks: e.target.value })} />
          </FormField>
          <FormField label="Dinner" required>
            <Textarea required rows={2} value={editFormData.dinner} onChange={(e) => setEditFormData({ ...editFormData, dinner: e.target.value })} />
          </FormField>
          <FormField label="Special Chef Note" hint="Optional highlight badge shown on the menu">
            <Input value={editFormData.specialNote} onChange={(e) => setEditFormData({ ...editFormData, specialNote: e.target.value })} placeholder="e.g. Paneer Special Night" />
          </FormField>
        </form>
      </Modal>

      {/* Change Meal Plan Modal */}
      <Modal
        isOpen={isPlanModalOpen}
        onClose={() => setIsPlanModalOpen(false)}
        busy={planSubmitting}
        icon={ChefHat}
        title="Update Meal Plan & Diet"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsPlanModalOpen(false)} disabled={planSubmitting}>Cancel</Button>
            <Button type="submit" form="mess-plan-form" loading={planSubmitting}>Update Plan</Button>
          </>
        }
      >
        <form id="mess-plan-form" onSubmit={handlePlanSubmit} className="space-y-4">
          <div className="space-y-2" role="radiogroup" aria-label="Meal subscription plan">
            {[
              { id: 'full', name: 'Full Meal Plan', desc: 'Breakfast, Lunch & Dinner', price: '₹3,500/mo' },
              { id: '2-meal', name: '2-Meal Plan', desc: 'Breakfast & Dinner only', price: '₹2,800/mo' },
              { id: 'none', name: 'No Mess (Opt-out)', desc: 'Zero meal charges', price: '₹0/mo' },
            ].map((p) => {
              const checked = planFormData.plan === p.id;
              return (
                <label
                  key={p.id}
                  className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-all ${
                    checked ? 'bg-brand-soft border-brand/40' : 'bg-surface border-line hover:border-line-strong'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="mealPlan"
                      value={p.id}
                      checked={checked}
                      onChange={(e) => setPlanFormData({ ...planFormData, plan: e.target.value })}
                      className="accent-teal-700"
                    />
                    <div>
                      <span className="text-xs font-bold text-ink block">{p.name}</span>
                      <span className="text-[11px] text-ink-subtle block">{p.desc}</span>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-brand tabular-nums">{p.price}</span>
                </label>
              );
            })}
          </div>

          <FormField label="Diet Preference">
            <Select value={planFormData.diet} onChange={(e) => setPlanFormData({ ...planFormData, diet: e.target.value })}>
              <option value="Vegetarian">Vegetarian (Pure Veg)</option>
              <option value="Non-Vegetarian">Non-Vegetarian</option>
              <option value="Eggetarian">Eggetarian</option>
              <option value="Jain">Jain (No Onion / Garlic)</option>
            </Select>
          </FormField>
        </form>
      </Modal>
    </div>
  );
};

export default Mess;
