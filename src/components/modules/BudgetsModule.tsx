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
    setEditingExp(null);
    const defaultEvt = eventFilter !== 'All' ? eventFilter : (events[0]?.id ?? '');
    setExpForm({
      eventId: defaultEvt,
      categoryId: data?.categories.find((c) => c.eventId === defaultEvt)?.id ?? '',
      title: '',
      amount: 0,
      paidAmount: 0,
      date: new Date().toISOString().slice(0, 10),
      dueDate: new Date().toISOString().slice(0, 10),
      reference: '',
      notes: '',
    });
    setExpModal(true);
  };

  const openEditExpense = (x: Expense) => {
    setEditingExp(x);
    setExpForm({
      eventId: x.eventId,
      categoryId: x.categoryId,
      title: x.title,
      amount: x.amount,
      paidAmount: x.paidAmount,
      date: x.date,
      dueDate: x.dueDate,
      reference: x.reference,
      notes: x.notes,
    });
    setExpModal(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catForm.name.trim() || !catForm.eventId) {
      notify('error', 'Select an event and category name.');
      return;
    }
    try {
      await apiFetch('/api/budgets', {
        method: 'POST',
        body: JSON.stringify(catForm),
      });
      setCatModal(false);
      notify('success', `Added budget category ${catForm.name}.`);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save category.');
    }
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (expForm.amount <= 0) {
      notify('error', 'Expense amount must be greater than zero.');
      return;
    }
    if (expForm.paidAmount < 0 || expForm.paidAmount > expForm.amount) {
      notify('error', 'Paid amount cannot be negative or exceed the total amount.');
      return;
    }
    try {
      if (editingExp) {
        await apiFetch(`/api/expenses/${editingExp.id}`, {
          method: 'PUT',
          body: JSON.stringify(expForm),
        });
        notify('success', `Updated expense ${expForm.title}.`);
      } else {
        await apiFetch('/api/expenses', {
          method: 'POST',
          body: JSON.stringify(expForm),
        });
        notify('success', `Recorded expense ${expForm.title}.`);
      }
      setExpModal(false);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not save expense.');
    }
  };

  const handleDeleteExpense = async () => {
    if (!deleteExp) return;
    try {
      await apiFetch(`/api/expenses/${deleteExp.id}`, { method: 'DELETE' });
      notify('success', `Deleted expense ${deleteExp.title}.`);
      setDeleteExp(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not delete expense.');
    }
  };

  const exportUrl = eventFilter !== 'All' ? `/api/expenses/export/csv?eventId=${eventFilter}` : '/api/expenses/export/csv';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="heading-4 text-[#252322]">Budget Management</h1>
          <p className="body-6 text-[#6B5E52] mt-1">
            Exact cent based financial ledger comparing planned budgets, actual spend, and settlements.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
