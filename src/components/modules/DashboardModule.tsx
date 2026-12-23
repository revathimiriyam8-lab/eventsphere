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
