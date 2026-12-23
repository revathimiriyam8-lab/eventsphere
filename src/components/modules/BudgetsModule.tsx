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
            className="es-input w-auto min-w-[200px]"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            aria-label="Filter budget by event"
          >
            <option value="All">All events</option>
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.name}
              </option>
            ))}
          </select>
          <a href={exportUrl} className="btn-secondary" download>
            <DownloadSimple size={16} />
            <span>Export CSV</span>
          </a>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setCatForm({
                eventId: eventFilter !== 'All' ? eventFilter : (events[0]?.id ?? ''),
                name: '',
                allocatedAmount: 0,
                notes: '',
              });
              setCatModal(true);
            }}
          >
            <Plus size={16} />
            <span>Category</span>
          </button>
          <button type="button" className="btn-primary" onClick={openNewExpense}>
            <Plus size={16} />
            <span>Add expense</span>
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading || !data ? (
        <div className="es-surface p-6">
          <SkeletonRows rows={6} />
        </div>
      ) : (
        <>
          {/* Summary KPI strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="es-surface p-5">
              <p className="caption-4 text-[#6B5E52]">Planned budget</p>
              <p className="heading-4 text-[#252322] tabular-nums mt-1">
                {formatCurrency(data.summary.totalBudget, settings.currency)}
              </p>
              <p className="caption-5 text-[#6B5E52] mt-1 tabular-nums">
                {data.summary.utilization.toFixed(1)}% utilized
              </p>
            </div>
            <div className="es-surface p-5">
              <p className="caption-4 text-[#6B5E52]">Actual expenses</p>
              <p className="heading-4 text-[#572B35] tabular-nums mt-1">
                {formatCurrency(data.summary.totalSpent, settings.currency)}
              </p>
              <p className="caption-5 text-[#6B5E52] mt-1 tabular-nums">
                {formatCurrency(data.summary.remaining, settings.currency)} remaining
              </p>
            </div>
            <div className="es-surface p-5">
              <p className="caption-4 text-[#6B5E52]">Settled payments</p>
              <p className="heading-4 text-[#1e4d38] tabular-nums mt-1">
                {formatCurrency(data.summary.totalPaid, settings.currency)}
              </p>
            </div>
            <div className="es-surface p-5">
              <p className="caption-4 text-[#6B5E52]">Outstanding balance</p>
              <p className="heading-4 text-[#A94D58] tabular-nums mt-1">
                {formatCurrency(data.summary.outstanding, settings.currency)}
              </p>
            </div>
          </div>

          {/* Utilization progress bar */}
          <div className="es-surface p-6 flex flex-col gap-3">
            <div className="flex items-center justify-between caption-2">
              <span className="title-3 text-[#252322]">Portfolio utilization</span>
              <span className="body-4 text-[#572B35] tabular-nums">
                {data.summary.utilization.toFixed(1)}%
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-[#ECE0CF] overflow-hidden">
              <div
                className="h-full transition-all duration-500"
                style={{
                  width: `${Math.min(100, data.summary.utilization)}%`,
                  backgroundColor: data.summary.utilization > 100 ? '#9b2c38' : '#572B35',
                }}
              />
            </div>
          </div>

          {/* Budget Categories Breakdown */}
          {data.categories.length > 0 && (
            <div className="es-surface p-6 flex flex-col gap-4">
              <h2 className="title-1 text-[#252322]">Estimated versus actual by category</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.categories.map((c) => {
                  const pct = c.allocatedAmount > 0 ? Math.min(100, (c.actualSpent / c.allocatedAmount) * 100) : 0;
                  return (
                    <div key={c.id} className="p-4 rounded-xl bg-[#FCF9F4] border border-[#ECE0CF] flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="body-4 text-[#252322]">{c.name}</p>
                          <p className="caption-5 text-[#6B5E52]">{eventNameMap.get(c.eventId)}</p>
                        </div>
                        <span className="caption-3 text-[#572B35] tabular-nums">
                          {formatCurrency(c.actualSpent, settings.currency)} /{' '}
                          {formatCurrency(c.allocatedAmount, settings.currency)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#ECE0CF] overflow-hidden">
                        <div
                          className="h-full"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: c.remaining < 0 ? '#9b2c38' : '#A94D58',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Expense History Table */}
          <div className="es-surface overflow-hidden">
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="title-1 text-[#252322]">Expense history</h2>
              <select
                className="es-input w-auto min-w-[160px]"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'All' | 'Paid' | 'Partial' | 'Unpaid')}
                aria-label="Filter expenses by payment status"
              >
                <option value="All">All statuses</option>
                <option value="Paid">Paid</option>
                <option value="Partial">Partial</option>
                <option value="Unpaid">Unpaid</option>
              </select>
            </div>
            {visibleExpenses.length === 0 ? (
              <div className="p-8">
                <EmptyState
                  icon={<CurrencyDollar size={24} />}
                  title="No expenses recorded"
                  description="Log deposits, invoices, or record vendor payments to populate this ledger."
                  actionLabel="Add expense"
                  onAction={openNewExpense}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FCF9F4] caption-4 text-[#6B5E52]">
                      <th className="py-3 px-4 font-semibold">Expense</th>
                      <th className="py-3 px-4 font-semibold">Event / Category</th>
                      <th className="py-3 px-4 font-semibold">Due date</th>
                      <th className="py-3 px-4 font-semibold text-right">Amount</th>
                      <th className="py-3 px-4 font-semibold text-right">Paid</th>
                      <th className="py-3 px-4 font-semibold text-right">Balance</th>
                      <th className="py-3 px-4 font-semibold">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleExpenses.map((x) => {
                      const bal = Math.max(0, subMoney(x.amount, x.paidAmount));
                      return (
                        <tr
                          key={x.id}
                          className="hover:bg-[#FCF9F4] transition-colors"
                          style={{ boxShadow: 'inset 0 1px 0 #ECE0CF' }}
                        >
                          <td className="py-3 px-4">
                            <p className="body-4 text-[#252322]">{x.title}</p>
                            <p className="caption-5 text-[#6B5E52]">
                              {x.source === 'vendor' ? 'Synced from vendor' : 'Manual entry'}
                              {x.reference ? ` · ${x.reference}` : ''}
                            </p>
                          </td>
                          <td className="py-3 px-4 caption-2 text-[#4B433D]">
                            {eventNameMap.get(x.eventId) ?? 'Event'} · {catNameMap.get(x.categoryId) ?? 'General'}
                          </td>
                          <td className="py-3 px-4 caption-2 text-[#4B433D] tabular-nums">
                            {formatDateReadable(x.dueDate || x.date, settings.dateFormat)}
                          </td>
                          <td className="py-3 px-4 body-5 text-[#252322] text-right tabular-nums">
                            {formatCurrency(x.amount, settings.currency)}
                          </td>
                          <td className="py-3 px-4 body-5 text-[#1e4d38] text-right tabular-nums">
                            {formatCurrency(x.paidAmount, settings.currency)}
                          </td>
                          <td className="py-3 px-4 body-5 text-[#A94D58] text-right tabular-nums">
                            {formatCurrency(bal, settings.currency)}
                          </td>
                          <td className="py-3 px-4 caption-4">
                            <span
                              className={
                                x.status === 'Paid'
                                  ? 'text-[#1e4d38]'
                                  : x.status === 'Partial'
                                  ? 'text-[#78500d]'
                                  : 'text-[#771f29]'
                              }
                            >
                              {x.status}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                className="btn-ghost min-h-[34px] px-2"
                                onClick={() => openEditExpense(x)}
                                aria-label={`Edit ${x.title}`}
                              >
                                <PencilSimple size={16} />
                              </button>
                              <button
                                type="button"
                                className="btn-ghost min-h-[34px] px-2 text-[#771f29]"
                                onClick={() => setDeleteExp(x)}
                                aria-label={`Delete ${x.title}`}
                              >
                                <Trash size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Add Category Modal */}
      <Modal open={catModal} title="Add budget category" onClose={() => setCatModal(false)} maxWidth="max-w-md">
        <form onSubmit={handleSaveCategory} className="flex flex-col gap-4">
          <Field label="Event" required>
            <select
              className="es-input"
              value={catForm.eventId}
              onChange={(e) => setCatForm({ ...catForm, eventId: e.target.value })}
            >
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Category name" required>
            <input
              type="text"
              className="es-input"
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              placeholder="Lighting & Staging"
            />
          </Field>
          <Field label={`Allocated budget (${settings.currency})`} required>
            <input
              type="number"
              min={0}
              step="0.01"
              className="es-input tabular-nums"
              value={catForm.allocatedAmount}
              onChange={(e) => setCatForm({ ...catForm, allocatedAmount: Number(e.target.value) })}
            />
          </Field>
          <Field label="Notes">
            <input
              type="text"
              className="es-input"
              value={catForm.notes}
              onChange={(e) => setCatForm({ ...catForm, notes: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setCatModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save category
            </button>
          </div>
        </form>
      </Modal>

      {/* Add/Edit Expense Modal */}
      <Modal
        open={expModal}
        title={editingExp ? 'Edit expense' : 'Record expense'}
        onClose={() => setExpModal(false)}
      >
        <form onSubmit={handleSaveExpense} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Event" required>
              <select
                className="es-input"
                value={expForm.eventId}
                onChange={(e) => setExpForm({ ...expForm, eventId: e.target.value })}
              >
                {events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Budget category">
              <select
                className="es-input"
                value={expForm.categoryId}
                onChange={(e) => setExpForm({ ...expForm, categoryId: e.target.value })}
              >
                <option value="">General</option>
                {(data?.categories ?? [])
                  .filter((c) => c.eventId === expForm.eventId)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </Field>
          </div>
          <Field label="Expense title" required>
            <input
              type="text"
              className="es-input"
              value={expForm.title}
              onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label={`Total amount (${settings.currency})`} required>
              <input
                type="number"
                min="0.01"
                step="0.01"
                className="es-input tabular-nums"
                value={expForm.amount}
                onChange={(e) => setExpForm({ ...expForm, amount: Number(e.target.value) })}
              />
            </Field>
            <Field label={`Paid amount (${settings.currency})`}>
              <input
                type="number"
                min={0}
                step="0.01"
                className="es-input tabular-nums"
                value={expForm.paidAmount}
                onChange={(e) => setExpForm({ ...expForm, paidAmount: Number(e.target.value) })}
              />
            </Field>
            <Field label="Invoice date">
              <input
                type="date"
                className="es-input"
                value={expForm.date}
                onChange={(e) => setExpForm({ ...expForm, date: e.target.value })}
              />
            </Field>
            <Field label="Due date">
              <input
                type="date"
                className="es-input"
                value={expForm.dueDate}
                onChange={(e) => setExpForm({ ...expForm, dueDate: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Reference number">
            <input
              type="text"
              className="es-input"
              value={expForm.reference}
              onChange={(e) => setExpForm({ ...expForm, reference: e.target.value })}
            />
          </Field>
          <Field label="Notes">
            <textarea
              rows={2}
              className="es-input"
              value={expForm.notes}
              onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setExpModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editingExp ? 'Save changes' : 'Save expense'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteExp !== null}
        title="Delete expense"
        description={`Remove "${deleteExp?.title}" from the financial ledger?`}
        onConfirm={handleDeleteExpense}
        onCancel={() => setDeleteExp(null)}
      />
    </div>
  );
}
