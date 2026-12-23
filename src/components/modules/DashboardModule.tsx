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
