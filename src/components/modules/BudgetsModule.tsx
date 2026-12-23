import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CurrencyDollar,
  DownloadSimple,
  PencilSimple,
  Plus,
  Trash,
} from '@phosphor-icons/react';
import { AppSettings, BudgetCategory, EventRecord, Expense } from '../../types';
import { apiFetch } from '../../lib/api';
import { formatCurrency, formatDateReadable, subMoney } from '../../lib/money';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Field,
  Modal,
  SkeletonRows,
} from '../ui/Primitives';

interface CategoryStat extends BudgetCategory {
  actualSpent: number;
  paidAmount: number;
  remaining: number;
}

interface BudgetResponse {
  summary: {
    totalBudget: number;
    totalAllocated: number;
    totalSpent: number;
    totalPaid: number;
    outstanding: number;
    remaining: number;
    utilization: number;
  };
  categories: CategoryStat[];
  expenses: Expense[];
}

export function BudgetsModule({
  settings,
  notify,
}: {
  settings: AppSettings;
  notify: (tone: 'success' | 'error' | 'info', message: string) => void;
}) {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [eventFilter, setEventFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Paid' | 'Partial' | 'Unpaid'>('All');
  const [data, setData] = useState<BudgetResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [catModal, setCatModal] = useState(false);
  const [catForm, setCatForm] = useState({ eventId: '', name: '', allocatedAmount: 0, notes: '' });

  const [expModal, setExpModal] = useState(false);
  const [editingExp, setEditingExp] = useState<Expense | null>(null);
  const [expForm, setExpForm] = useState({
    eventId: '',
    categoryId: '',
    title: '',
    amount: 0,
    paidAmount: 0,
    date: new Date().toISOString().slice(0, 10),
    dueDate: new Date().toISOString().slice(0, 10),
    reference: '',
    notes: '',
  });
  const [deleteExp, setDeleteExp] = useState<Expense | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [evRes, bdRes] = await Promise.all([
        apiFetch<{ events: EventRecord[] }>('/api/events'),
        apiFetch<BudgetResponse>(
          eventFilter !== 'All' ? `/api/budgets?eventId=${eventFilter}` : '/api/budgets'
        ),
      ]);
      setEvents(evRes.events);
      setData(bdRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load budget data.');
    } finally {
      setLoading(false);
    }
  }, [eventFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const eventNameMap = useMemo(() => new Map(events.map((e) => [e.id, e.name])), [events]);
  const catNameMap = useMemo(
    () => new Map((data?.categories ?? []).map((c) => [c.id, c.name])),
    [data]
  );

  const visibleExpenses = useMemo(
    () => (data?.expenses ?? []).filter((x) => statusFilter === 'All' || x.status === statusFilter),
    [data, statusFilter]
  );

  const openNewExpense = () => {
