import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  CalendarBlank,
  CheckSquare,
  CurrencyDollar,
  Plus,
  Users,
} from '@phosphor-icons/react';
import { AppRoute, AppSettings, EventCategory, EventStatus } from '../../types';
import { apiFetch } from '../../lib/api';
import { formatCurrency, formatDateReadable } from '../../lib/money';
import { ErrorBanner, SkeletonRows } from '../ui/Primitives';

interface DashboardPayload {
  kpis: {
    totalEvents: number;
    upcomingEvents: number;
    completedEvents: number;
    totalGuests: number;
    checkedInGuests: number;
    estimatedBudget: number;
    totalExpenses: number;
    totalPaid: number;
    outstandingPayments: number;
    openTasks: number;
    overdueTasks: number;
    totalVendors: number;
  };
  rsvpSummary: { Accepted: number; Pending: number; Maybe: number; Declined: number };
  categoryBreakdown: Array<{ category: string; count: number }>;
  budgetByEvent: Array<{ name: string; estimated: number; actual: number }>;
  upcomingEvents: Array<{
    id: string;
    name: string;
    date: string;
    venue: string;
    category: EventCategory;
    status: EventStatus;
    expectedGuests: number;
    maxCapacity: number;
  }>;
  upcomingDeadlines: Array<{
    id: string;
    title: string;
    dueDate: string;
    priority: string;
    status: string;
    assignee: string;
    eventName: string;
    isOverdue: boolean;
  }>;
  recentActivities: Array<{
    id: string;
    action: string;
    detail: string;
    actor: string;
    createdAt: string;
  }>;
  calendarEvents: Array<{ id: string; name: string; date: string; category: string; status: string }>;
  unreadNotifications: number;
}

const RSVP_COLORS = ['#572B35', '#B59F83', '#A94D58', '#6B5E52'];
const CATEGORIES: Array<'All' | EventCategory> = [
  'All',
  'Wedding',
  'Birthday',
  'Corporate',
  'Conference',
  'Workshop',
  'Exhibition',
  'Concert',
  'Other',
];
const STATUSES: Array<'All' | EventStatus> = [
  'All',
  'Draft',
  'Planning',
  'Confirmed',
  'Ongoing',
  'Completed',
  'Cancelled',
  'Archived',
];

export function DashboardModule({
  settings,
  onNavigate,
  onUnreadChange,
}: {
  settings: AppSettings;
  onNavigate: (r: AppRoute) => void;
  onUnreadChange: (count: number) => void;
}) {
  const [category, setCategory] = useState<'All' | EventCategory>('All');
  const [status, setStatus] = useState<'All' | EventStatus>('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (category !== 'All') qs.set('category', category);
      if (status !== 'All') qs.set('status', status);
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);
      const res = await apiFetch<DashboardPayload>(`/api/dashboard?${qs.toString()}`);
      setData(res);
      onUnreadChange(res.unreadNotifications);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [category, status, fromDate, toDate, onUnreadChange]);

  useEffect(() => {
    load();
  }, [load]);

  const rsvpChartData = data
    ? [
        { name: 'Accepted', value: data.rsvpSummary.Accepted },
        { name: 'Pending', value: data.rsvpSummary.Pending },
        { name: 'Maybe', value: data.rsvpSummary.Maybe },
        { name: 'Declined', value: data.rsvpSummary.Declined },
      ]
    : [];

  return (
    <div className="flex flex-col gap-6">
      {/* Header + Quick Actions */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div>
          <h1 className="heading-4 text-[#252322]">Event Dashboard</h1>
          <p className="body-6 text-[#6B5E52] mt-1">
            Live portfolio figures calculated directly from stored JSON workspace records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary" onClick={() => onNavigate('events')}>
            <Plus size={16} />
            <span>Add event</span>
          </button>
          <button type="button" className="btn-secondary" onClick={() => onNavigate('guests')}>
            <Users size={16} />
            <span>Manage guests</span>
          </button>
          <button type="button" className="btn-secondary" onClick={() => onNavigate('budgets')}>
            <CurrencyDollar size={16} />
            <span>Log expense</span>
          </button>
          <button type="button" className="btn-secondary" onClick={() => onNavigate('tasks')}>
            <CheckSquare size={16} />
            <span>New task</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="es-surface p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <label className="flex flex-col gap-1">
          <span className="caption-4 text-[#6B5E52]">Category</span>
          <select
            className="es-input"
            value={category}
            onChange={(e) => setCategory(e.target.value as 'All' | EventCategory)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="caption-4 text-[#6B5E52]">Status</span>
          <select
            className="es-input"
            value={status}
            onChange={(e) => setStatus(e.target.value as 'All' | EventStatus)}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="caption-4 text-[#6B5E52]">From date</span>
          <input
            type="date"
            className="es-input"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="caption-4 text-[#6B5E52]">To date</span>
          <input
            type="date"
            className="es-input"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="btn-secondary w-full"
          onClick={() => {
            setCategory('All');
            setStatus('All');
            setFromDate('');
            setToDate('');
          }}
        >
          Clear filters
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading || !data ? (
        <div className="es-surface p-6">
          <SkeletonRows rows={6} />
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="es-surface p-5 flex flex-col gap-2">
              <p className="caption-4 text-[#6B5E52]">Total events</p>
              <p className="heading-3 text-[#252322] tabular-nums">{data.kpis.totalEvents}</p>
              <p className="caption-5 text-[#6B5E52] tabular-nums">
                {data.kpis.upcomingEvents} upcoming · {data.kpis.completedEvents} completed
              </p>
            </div>
            <div className="es-surface p-5 flex flex-col gap-2">
              <p className="caption-4 text-[#6B5E52]">Registered guests</p>
              <p className="heading-3 text-[#252322] tabular-nums">{data.kpis.totalGuests}</p>
              <p className="caption-5 text-[#6B5E52] tabular-nums">
                {data.rsvpSummary.Accepted} accepted · {data.kpis.checkedInGuests} checked in
              </p>
            </div>
            <div className="es-surface p-5 flex flex-col gap-2">
              <p className="caption-4 text-[#6B5E52]">Estimated budget</p>
              <p className="heading-4 text-[#252322] tabular-nums">
                {formatCurrency(data.kpis.estimatedBudget, settings.currency)}
              </p>
              <p className="caption-5 text-[#6B5E52] tabular-nums">
                {formatCurrency(data.kpis.totalExpenses, settings.currency)} logged spend
              </p>
            </div>
            <div className="es-surface p-5 flex flex-col gap-2">
              <p className="caption-4 text-[#6B5E52]">Outstanding payments</p>
              <p className="heading-4 text-[#A94D58] tabular-nums">
                {formatCurrency(data.kpis.outstandingPayments, settings.currency)}
              </p>
              <p className="caption-5 text-[#6B5E52] tabular-nums">
                {data.kpis.openTasks} open tasks · {data.kpis.overdueTasks} overdue
              </p>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="es-surface p-6 lg:col-span-2 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="title-1 text-[#252322]">Budget overview</h2>
                  <p className="caption-2 text-[#6B5E52]">
                    Estimated allocation versus recorded expenses by event.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => onNavigate('budgets')}
                >
                  <span>Details</span>
                  <ArrowRight size={14} />
                </button>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.budgetByEvent} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECE0CF" />
                    <XAxis dataKey="name" tick={{ fill: '#6B5E52', fontSize: 12 }} />
                    <YAxis tick={{ fill: '#6B5E52', fontSize: 12 }} />
                    <Tooltip
                      formatter={(val) => formatCurrency(Number(val), settings.currency)}
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        borderColor: '#E3D3BD',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="estimated" name="Estimated" fill="#E3D3BD" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="actual" name="Actual spend" fill="#572B35" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="es-surface p-6 flex flex-col gap-4">
              <div>
                <h2 className="title-1 text-[#252322]">RSVP summary</h2>
                <p className="caption-2 text-[#6B5E52]">Response distribution across filtered events.</p>
              </div>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={rsvpChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={72}
                      paddingAngle={2}
                    >
                      {rsvpChartData.map((_, i) => (
                        <Cell key={i} fill={RSVP_COLORS[i % RSVP_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {rsvpChartData.map((row, i) => (
                  <div key={row.name} className="flex items-center justify-between caption-2 px-2 py-1">
                    <span className="flex items-center gap-2 text-[#4B433D]">
                      <span
                        className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
                        style={{ backgroundColor: RSVP_COLORS[i] }}
                      />
                      {row.name}
                    </span>
                    <span className="body-4 text-[#252322] tabular-nums">{row.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom operational triad */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Calendar / Upcoming events preview */}
            <div className="es-surface p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="title-1 text-[#252322]">Upcoming events</h2>
                <button type="button" className="btn-ghost" onClick={() => onNavigate('events')}>
                  View all
                </button>
              </div>
              <div className="es-divider" />
              {data.upcomingEvents.length === 0 ? (
                <p className="body-6 text-[#6B5E52]">No upcoming events match the current filters.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {data.upcomingEvents.map((evt) => (
                    <button
                      key={evt.id}
                      type="button"
                      onClick={() => onNavigate('events')}
                      className="text-left p-3 rounded-lg bg-[#FCF9F4] border border-[#ECE0CF] hover:border-[#D1BDA2] transition-colors duration-300"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="body-4 text-[#252322] truncate">{evt.name}</span>
                        <CalendarBlank size={15} className="text-[#572B35] shrink-0" />
                      </div>
                      <p className="caption-5 text-[#6B5E52] mt-1 tabular-nums">
                        {formatDateReadable(evt.date, settings.dateFormat)} · {evt.category} · {evt.status}
                      </p>
                      <p className="caption-5 text-[#4B433D] mt-0.5 truncate">{evt.venue}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming deadlines */}
            <div className="es-surface p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="title-1 text-[#252322]">Upcoming deadlines</h2>
                <button type="button" className="btn-ghost" onClick={() => onNavigate('tasks')}>
                  Tasks
                </button>
              </div>
              <div className="es-divider" />
              {data.upcomingDeadlines.length === 0 ? (
                <p className="body-6 text-[#6B5E52]">All tasks in this view are completed.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {data.upcomingDeadlines.map((t) => (
                    <div
                      key={t.id}
                      className="p-3 rounded-lg border"
                      style={{
                        backgroundColor: t.isOverdue ? 'var(--surface-error-subtle)' : '#FCF9F4',
                        borderColor: t.isOverdue ? 'var(--border-error)' : '#ECE0CF',
                      }}
                    >
                      <p className="body-4 text-[#252322]">{t.title}</p>
                      <p className="caption-5 text-[#6B5E52] mt-1 tabular-nums">
                        {t.isOverdue ? 'Overdue · ' : 'Due '}
                        {t.dueDate ? formatDateReadable(t.dueDate, settings.dateFormat) : 'No date'} ·{' '}
                        {t.priority} · {t.assignee}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent activity */}
            <div className="es-surface p-6 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <h2 className="title-1 text-[#252322]">Recent activity</h2>
                <button type="button" className="btn-ghost" onClick={() => onNavigate('activity')}>
                  History
                </button>
              </div>
              <div className="es-divider" />
              <div className="flex flex-col gap-3">
                {data.recentActivities.map((act) => (
                  <div key={act.id} className="flex flex-col gap-0.5">
                    <p className="body-5 text-[#252322]">{act.action}</p>
                    <p className="caption-5 text-[#4B433D]">{act.detail}</p>
                    <p className="caption-5 text-[#8F7B65] tabular-nums">
                      {act.actor} · {act.createdAt.slice(0, 10)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
