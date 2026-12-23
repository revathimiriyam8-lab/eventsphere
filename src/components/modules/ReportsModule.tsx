import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DownloadSimple, FilePdf, Printer } from '@phosphor-icons/react';
import { AppSettings, EventRecord } from '../../types';
import { apiFetch } from '../../lib/api';
import { formatCurrency, formatDateReadable } from '../../lib/money';
import { ErrorBanner, SkeletonRows } from '../ui/Primitives';

interface ReportResponse {
  summary: {
    totalEvents: number;
    totalGuests: number;
    acceptedGuests: number;
    checkedInGuests: number;
    totalBudget: number;
    totalActual: number;
    totalPaid: number;
    outstandingBalance: number;
    budgetUtilization: number;
    completedTasks: number;
    totalTasks: number;
  };
  rsvpData: Array<{ name: string; value: number }>;
  attendanceData: Array<{ name: string; value: number }>;
  eventComparison: Array<{
    id: string;
    name: string;
    shortName: string;
    date: string;
    category: string;
    status: string;
    plannedBudget: number;
    actualSpend: number;
    paidAmount: number;
    utilization: number;
    registeredGuests: number;
    acceptedGuests: number;
    checkedInGuests: number;
    completedTasks: number;
    totalTasks: number;
  }>;
  vendorSpend: Array<{
    id: string;
    name: string;
    category: string;
    contractAmount: number;
    paidAmount: number;
    balance: number;
    rating: number;
  }>;
  taskBreakdown: Array<{ name: string; count: number }>;
}

const CHART_COLORS = ['#572B35', '#A94D58', '#B59F83', '#6B5E52'];

export function ReportsModule({ settings }: { settings: AppSettings }) {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [eventFilter, setEventFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const buildQuery = useCallback(() => {
    const qs = new URLSearchParams();
    if (eventFilter !== 'All') qs.set('eventId', eventFilter);
    if (fromDate) qs.set('from', fromDate);
    if (toDate) qs.set('to', toDate);
    return qs.toString();
  }, [eventFilter, fromDate, toDate]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = buildQuery();
      const [evRes, repRes] = await Promise.all([
        apiFetch<{ events: EventRecord[] }>('/api/events'),
        apiFetch<ReportResponse>(`/api/reports?${qs}`),
      ]);
      setEvents(evRes.events);
      setData(repRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate reports.');
    } finally {
      setLoading(false);
    }
  }, [buildQuery]);

  useEffect(() => {
    load();
