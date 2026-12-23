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
  }, [load]);

  const qs = buildQuery();
  const csvUrl = `/api/reports/export/csv?${qs}`;
  const pdfUrl = `/api/reports/export/pdf?${qs}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="heading-4 text-[#252322]">Reports & Analytics</h1>
          <p className="body-6 text-[#6B5E52] mt-1">
            Live financial, guest, vendor, and task analytics computed directly from saved JSON records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={csvUrl} className="btn-secondary" download>
            <DownloadSimple size={16} />
            <span>Export CSV</span>
          </a>
          <a href={pdfUrl} className="btn-primary" download>
            <FilePdf size={16} />
            <span>Export PDF</span>
          </a>
          <button type="button" className="btn-secondary" onClick={() => window.print()}>
            <Printer size={16} />
            <span>Print report</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="es-surface p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end no-print">
        <label className="flex flex-col gap-1">
          <span className="caption-4 text-[#6B5E52]">Event scope</span>
          <select
            className="es-input"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
          >
            <option value="All">All events</option>
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.name}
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
          className="btn-secondary"
          onClick={() => {
            setEventFilter('All');
            setFromDate('');
            setToDate('');
          }}
        >
          Reset filters
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading || !data ? (
        <div className="es-surface p-6">
          <SkeletonRows rows={6} />
        </div>
      ) : (
        <>
          {/* Summary strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="es-surface p-5">
              <p className="caption-4 text-[#6B5E52]">Budget utilization</p>
              <p className="heading-4 text-[#572B35] tabular-nums mt-1">
                {data.summary.budgetUtilization.toFixed(1)}%
              </p>
              <p className="caption-5 text-[#6B5E52] tabular-nums mt-1">
                {formatCurrency(data.summary.totalActual, settings.currency)} of{' '}
                {formatCurrency(data.summary.totalBudget, settings.currency)}
              </p>
            </div>
            <div className="es-surface p-5">
              <p className="caption-4 text-[#6B5E52]">Outstanding balance</p>
              <p className="heading-4 text-[#A94D58] tabular-nums mt-1">
                {formatCurrency(data.summary.outstandingBalance, settings.currency)}
              </p>
              <p className="caption-5 text-[#6B5E52] tabular-nums mt-1">
                {formatCurrency(data.summary.totalPaid, settings.currency)} paid
              </p>
            </div>
            <div className="es-surface p-5">
              <p className="caption-4 text-[#6B5E52]">Guest attendance</p>
              <p className="heading-4 text-[#252322] tabular-nums mt-1">
                {data.summary.checkedInGuests} / {data.summary.totalGuests}
              </p>
              <p className="caption-5 text-[#6B5E52] tabular-nums mt-1">
                {data.summary.acceptedGuests} accepted RSVPs
              </p>
            </div>
            <div className="es-surface p-5">
              <p className="caption-4 text-[#6B5E52]">Task completion</p>
              <p className="heading-4 text-[#1e4d38] tabular-nums mt-1">
                {data.summary.completedTasks} / {data.summary.totalTasks}
              </p>
              <p className="caption-5 text-[#6B5E52] tabular-nums mt-1">
                {data.summary.totalTasks > 0
                  ? `${((data.summary.completedTasks / data.summary.totalTasks) * 100).toFixed(0)}% complete`
                  : 'No tasks'}
              </p>
            </div>
          </div>

          {/* Primary Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="es-surface p-6 flex flex-col gap-4">
              <h2 className="title-1 text-[#252322]">Planned versus actual spending</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.eventComparison}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECE0CF" />
                    <XAxis dataKey="shortName" tick={{ fill: '#6B5E52', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#6B5E52', fontSize: 11 }} />
                    <Tooltip formatter={(val) => formatCurrency(Number(val), settings.currency)} />
                    <Legend />
                    <Bar dataKey="plannedBudget" name="Planned" fill="#E3D3BD" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="actualSpend" name="Actual" fill="#572B35" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="es-surface p-6 flex flex-col gap-4">
              <h2 className="title-1 text-[#252322]">Task progress breakdown</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.taskBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECE0CF" />
                    <XAxis dataKey="name" tick={{ fill: '#6B5E52', fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fill: '#6B5E52', fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" name="Tasks" fill="#A94D58" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="es-surface p-6 flex flex-col gap-4">
              <h2 className="title-1 text-[#252322]">RSVP analysis</h2>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.rsvpData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={78}
                    >
                      {data.rsvpData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="es-surface p-6 flex flex-col gap-4">
              <h2 className="title-1 text-[#252322]">Attendance report</h2>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.attendanceData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={78}
                    >
                      {data.attendanceData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Event Comparison Table */}
          <div className="es-surface overflow-hidden">
            <div className="p-5">
              <h2 className="title-1 text-[#252322]">Event performance comparison</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FCF9F4] caption-4 text-[#6B5E52]">
                    <th className="py-3 px-4 font-semibold">Event</th>
                    <th className="py-3 px-4 font-semibold">Date</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Guests</th>
                    <th className="py-3 px-4 font-semibold text-right">Planned</th>
                    <th className="py-3 px-4 font-semibold text-right">Actual</th>
                    <th className="py-3 px-4 font-semibold text-right">Utilization</th>
                    <th className="py-3 px-4 font-semibold text-right">Tasks</th>
                  </tr>
                </thead>
                <tbody>
                  {data.eventComparison.map((row) => (
                    <tr key={row.id} style={{ boxShadow: 'inset 0 1px 0 #ECE0CF' }}>
                      <td className="py-3 px-4 body-4 text-[#252322]">{row.name}</td>
                      <td className="py-3 px-4 caption-2 text-[#4B433D] tabular-nums">
                        {formatDateReadable(row.date, settings.dateFormat)}
                      </td>
                      <td className="py-3 px-4 caption-2 text-[#4B433D]">{row.status}</td>
                      <td className="py-3 px-4 caption-2 text-[#252322] text-right tabular-nums">
                        {row.checkedInGuests} / {row.registeredGuests}
                      </td>
                      <td className="py-3 px-4 caption-2 text-[#4B433D] text-right tabular-nums">
                        {formatCurrency(row.plannedBudget, settings.currency)}
                      </td>
                      <td className="py-3 px-4 body-5 text-[#572B35] text-right tabular-nums">
                        {formatCurrency(row.actualSpend, settings.currency)}
                      </td>
                      <td className="py-3 px-4 caption-2 text-[#252322] text-right tabular-nums">
                        {row.utilization.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 caption-2 text-[#252322] text-right tabular-nums">
                        {row.completedTasks} / {row.totalTasks}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Vendor Expense Report */}
          <div className="es-surface overflow-hidden">
            <div className="p-5">
              <h2 className="title-1 text-[#252322]">Vendor expense & balance report</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FCF9F4] caption-4 text-[#6B5E52]">
                    <th className="py-3 px-4 font-semibold">Vendor</th>
                    <th className="py-3 px-4 font-semibold">Category</th>
                    <th className="py-3 px-4 font-semibold text-right">Contract</th>
                    <th className="py-3 px-4 font-semibold text-right">Paid</th>
                    <th className="py-3 px-4 font-semibold text-right">Balance</th>
                    <th className="py-3 px-4 font-semibold text-right">Rating</th>
                  </tr>
                </thead>
                <tbody>
                  {data.vendorSpend.map((v) => (
                    <tr key={v.id} style={{ boxShadow: 'inset 0 1px 0 #ECE0CF' }}>
                      <td className="py-3 px-4 body-4 text-[#252322]">{v.name}</td>
                      <td className="py-3 px-4 caption-2 text-[#4B433D]">{v.category}</td>
                      <td className="py-3 px-4 caption-2 text-[#252322] text-right tabular-nums">
                        {formatCurrency(v.contractAmount, settings.currency)}
                      </td>
                      <td className="py-3 px-4 caption-2 text-[#1e4d38] text-right tabular-nums">
                        {formatCurrency(v.paidAmount, settings.currency)}
                      </td>
                      <td className="py-3 px-4 body-5 text-[#A94D58] text-right tabular-nums">
                        {formatCurrency(v.balance, settings.currency)}
                      </td>
                      <td className="py-3 px-4 caption-2 text-[#252322] text-right tabular-nums">
                        {v.rating.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
