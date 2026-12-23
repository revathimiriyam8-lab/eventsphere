import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CurrencyDollar,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Star,
  Storefront,
  Trash,
} from '@phosphor-icons/react';
import { AppSettings, EventRecord, Vendor, VendorCategory } from '../../types';
import { apiFetch } from '../../lib/api';
import { formatCurrency, formatDateReadable } from '../../lib/money';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Field,
  Modal,
  SkeletonRows,
} from '../ui/Primitives';

interface EnrichedVendor extends Vendor {
  paidAmount: number;
  balance: number;
  paymentStatus: 'Paid' | 'Partial' | 'Unpaid';
}

const CATEGORIES: VendorCategory[] = [
  'Catering',
  'Photography',
  'Decoration',
  'Entertainment',
  'Venue',
  'Transportation',
  'Equipment',
  'Security',
  'Other',
];

export function VendorsModule({
  settings,
  notify,
}: {
  settings: AppSettings;
  notify: (tone: 'success' | 'error' | 'info', message: string) => void;
}) {
  const [vendors, setVendors] = useState<EnrichedVendor[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'All' | VendorCategory>('All');
  const [payFilter, setPayFilter] = useState<'All' | 'Paid' | 'Partial' | 'Unpaid'>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EnrichedVendor | null>(null);
  const [paymentVendor, setPaymentVendor] = useState<EnrichedVendor | null>(null);
  const [historyVendor, setHistoryVendor] = useState<EnrichedVendor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnrichedVendor | null>(null);

  const [form, setForm] = useState({
    name: '',
    category: 'Catering' as VendorCategory,
    contactName: '',
    email: '',
    phone: '',
    services: '',
    contractAmount: 0,
    rating: 4.5,
    notes: '',
    eventIds: [] as string[],
  });

  const [paymentForm, setPaymentForm] = useState({
    amount: 0,
    date: new Date().toISOString().slice(0, 10),
    method: 'Bank transfer' as 'Bank transfer' | 'Card' | 'Check' | 'Cash',
    reference: '',
    note: '',
    eventId: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [vRes, eRes] = await Promise.all([
        apiFetch<{ vendors: EnrichedVendor[] }>('/api/vendors'),
        apiFetch<{ events: EventRecord[] }>('/api/events'),
      ]);
      setVendors(vRes.vendors);
      setEvents(eRes.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load vendors.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vendors.filter((v) => {
      if (catFilter !== 'All' && v.category !== catFilter) return false;
      if (payFilter !== 'All' && v.paymentStatus !== payFilter) return false;
      if (q && !`${v.name} ${v.contactName} ${v.services} ${v.category}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [vendors, search, catFilter, payFilter]);

  const eventNameMap = useMemo(() => new Map(events.map((e) => [e.id, e.name])), [events]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      category: 'Catering',
      contactName: '',
      email: '',
      phone: '',
      services: '',
      contractAmount: 0,
      rating: 4.5,
      notes: '',
      eventIds: events[0] ? [events[0].id] : [],
    });
    setModalOpen(true);
  };

  const openEdit = (v: EnrichedVendor) => {
    setEditing(v);
    setForm({
      name: v.name,
      category: v.category,
      contactName: v.contactName,
      email: v.email,
      phone: v.phone,
      services: v.services,
      contractAmount: v.contractAmount,
      rating: v.rating,
      notes: v.notes,
      eventIds: v.eventIds,
    });
    setModalOpen(true);
  };

  const openPayment = (v: EnrichedVendor) => {
    setPaymentVendor(v);
    setPaymentForm({
      amount: v.balance > 0 ? v.balance : 0,
      date: new Date().toISOString().slice(0, 10),
      method: 'Bank transfer',
      reference: '',
      note: 'Installment payment',
      eventId: v.eventIds[0] ?? events[0]?.id ?? '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      notify('error', 'Vendor name is required.');
      return;
    }
    try {
      if (editing) {
        await apiFetch(`/api/vendors/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        notify('success', `Saved vendor ${form.name}.`);
      } else {
        await apiFetch('/api/vendors', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        notify('success', `Added vendor ${form.name}.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not save vendor.');
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentVendor) return;
    if (paymentForm.amount <= 0) {
      notify('error', 'Payment amount must be greater than zero.');
      return;
    }
    try {
      await apiFetch(`/api/vendors/${paymentVendor.id}/payments`, {
        method: 'POST',
        body: JSON.stringify(paymentForm),
      });
      notify('success', `Payment synced to budget expenses for ${paymentVendor.name}.`);
      setPaymentVendor(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not record payment.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/vendors/${deleteTarget.id}`, { method: 'DELETE' });
      notify('success', `Removed vendor ${deleteTarget.name}.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not delete vendor.');
    }
  };

  const toggleEventId = (eid: string) => {
    setForm((prev) => ({
      ...prev,
      eventIds: prev.eventIds.includes(eid)
        ? prev.eventIds.filter((id) => id !== eid)
        : [...prev.eventIds, eid],
    }));
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="heading-4 text-[#252322]">Vendor Management</h1>
          <p className="body-6 text-[#6B5E52] mt-1">
            Manage supplier contracts, payment milestones, and automatic budget expense synchronization.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={openCreate}>
          <Plus size={16} />
          <span>Add vendor</span>
        </button>
      </div>

      {/* Filters */}
      <div className="es-surface p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <MagnifyingGlass size={16} className="absolute left-3 top-3 text-[#6B5E52]" />
          <input
            type="search"
            className="es-input pl-9"
            placeholder="Search vendors, contacts, or services"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="es-input"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as 'All' | VendorCategory)}
        >
          <option value="All">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          className="es-input"
          value={payFilter}
          onChange={(e) => setPayFilter(e.target.value as 'All' | 'Paid' | 'Partial' | 'Unpaid')}
        >
          <option value="All">All payment states</option>
          <option value="Paid">Paid</option>
          <option value="Partial">Partial</option>
          <option value="Unpaid">Unpaid</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <div className="es-surface p-6">
          <SkeletonRows rows={5} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Storefront size={24} />}
          title="No vendors match your search"
          description="Add catering, floral, photography, or audio suppliers to track contracts and payments."
          actionLabel="Add vendor"
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filtered.map((v) => (
            <article key={v.id} className="es-surface p-6 flex flex-col justify-between gap-5">
              <div className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="caption-4 text-[#6B5E52]">
                      {v.category} · {v.paymentStatus}
                    </p>
                    <h2 className="title-1 text-[#252322] mt-0.5">{v.name}</h2>
                  </div>
                  <div className="flex items-center gap-1 text-[#572B35] caption-3 tabular-nums">
                    <Star size={14} weight="fill" />
                    <span>{v.rating.toFixed(1)}</span>
                  </div>
                </div>
                <p className="body-6 text-[#4B433D]">{v.services || 'General vendor services.'}</p>
                <p className="caption-2 text-[#6B5E52]">
                  {v.contactName} {v.email ? `· ${v.email}` : ''} {v.phone ? `· ${v.phone}` : ''}
                </p>
                {v.eventIds.length > 0 && (
                  <p className="caption-5 text-[#6B5E52]">
                    Events: {v.eventIds.map((eid) => eventNameMap.get(eid) ?? eid).join(', ')}
                  </p>
                )}
              </div>

              <div className="flex flex-col gap-3">
                <div className="es-divider" />
                <div className="grid grid-cols-3 gap-2 tabular-nums">
                  <div>
                    <p className="caption-5 text-[#6B5E52]">Contract</p>
                    <p className="body-4 text-[#252322]">
                      {formatCurrency(v.contractAmount, settings.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="caption-5 text-[#6B5E52]">Paid</p>
                    <p className="body-4 text-[#1e4d38]">
                      {formatCurrency(v.paidAmount, settings.currency)}
                    </p>
                  </div>
                  <div>
                    <p className="caption-5 text-[#6B5E52]">Balance</p>
                    <p className="body-4 text-[#A94D58]">
                      {formatCurrency(v.balance, settings.currency)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    className="btn-primary min-h-[36px] button-xsm"
                    onClick={() => openPayment(v)}
                  >
                    <CurrencyDollar size={14} />
                    <span>Record payment</span>
                  </button>
                  <button
                    type="button"
                    className="btn-secondary min-h-[36px] button-xsm"
                    onClick={() => setHistoryVendor(v)}
                  >
                    History ({v.payments.length})
                  </button>
                  <button
                    type="button"
                    className="btn-ghost min-h-[36px] button-xsm"
                    onClick={() => openEdit(v)}
                  >
                    <PencilSimple size={14} />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-ghost min-h-[36px] button-xsm text-[#771f29] ml-auto"
                    onClick={() => setDeleteTarget(v)}
                    aria-label={`Delete ${v.name}`}
                  >
                    <Trash size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Vendor Create/Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Edit vendor' : 'Add vendor'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Vendor name" required>
              <input
                type="text"
                className="es-input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="Category">
              <select
                className="es-input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as VendorCategory })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Contact person">
              <input
                type="text"
                className="es-input"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                className="es-input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Field>
            <Field label="Phone">
              <input
                type="text"
                className="es-input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Field>
            <Field label={`Contract amount (${settings.currency})`}>
              <input
                type="number"
                min={0}
                step="0.01"
                className="es-input tabular-nums"
                value={form.contractAmount}
                onChange={(e) => setForm({ ...form, contractAmount: Number(e.target.value) })}
              />
            </Field>
            <Field label="Rating (1 to 5)">
              <input
                type="number"
                min={1}
                max={5}
                step="0.1"
                className="es-input tabular-nums"
                value={form.rating}
                onChange={(e) => setForm({ ...form, rating: Number(e.target.value) })}
              />
            </Field>
          </div>
          <Field label="Services">
            <textarea
              rows={2}
              className="es-input"
              value={form.services}
              onChange={(e) => setForm({ ...form, services: e.target.value })}
            />
          </Field>
          <Field label="Associated events">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-lg bg-[#FCF9F4] border border-[#E3D3BD]">
              {events.map((evt) => (
                <label key={evt.id} className="flex items-center gap-2 caption-2 text-[#252322]">
                  <input
                    type="checkbox"
                    checked={form.eventIds.includes(evt.id)}
                    onChange={() => toggleEventId(evt.id)}
                  />
                  <span className="truncate">{evt.name}</span>
                </label>
              ))}
            </div>
          </Field>
          <Field label="Notes">
            <textarea
              rows={2}
              className="es-input"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save vendor
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={paymentVendor !== null}
        title={`Record payment to ${paymentVendor?.name ?? ''}`}
        subtitle="Automatically logs a matching paid expense entry inside Budget Management."
        onClose={() => setPaymentVendor(null)}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleRecordPayment} className="flex flex-col gap-4">
          <Field label={`Amount (${settings.currency})`} required>
            <input
              type="number"
              min="0.01"
              step="0.01"
              className="es-input tabular-nums"
              value={paymentForm.amount}
              onChange={(e) => setPaymentForm({ ...paymentForm, amount: Number(e.target.value) })}
            />
          </Field>
          <Field label="Associated event" required>
            <select
              className="es-input"
              value={paymentForm.eventId}
              onChange={(e) => setPaymentForm({ ...paymentForm, eventId: e.target.value })}
            >
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date">
              <input
                type="date"
                className="es-input"
                value={paymentForm.date}
                onChange={(e) => setPaymentForm({ ...paymentForm, date: e.target.value })}
              />
            </Field>
            <Field label="Method">
              <select
                className="es-input"
                value={paymentForm.method}
                onChange={(e) =>
                  setPaymentForm({
                    ...paymentForm,
                    method: e.target.value as 'Bank transfer' | 'Card' | 'Check' | 'Cash',
                  })
                }
              >
                <option>Bank transfer</option>
                <option>Card</option>
                <option>Check</option>
                <option>Cash</option>
              </select>
            </Field>
          </div>
          <Field label="Reference">
            <input
              type="text"
              className="es-input"
              value={paymentForm.reference}
              onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })}
              placeholder="INV-2026-091"
            />
          </Field>
          <Field label="Note">
            <input
              type="text"
              className="es-input"
              value={paymentForm.note}
              onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setPaymentVendor(null)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Record payment
            </button>
          </div>
        </form>
      </Modal>

      {/* Payment History Modal */}
      <Modal
        open={historyVendor !== null}
        title={`Payment history · ${historyVendor?.name ?? ''}`}
        onClose={() => setHistoryVendor(null)}
        maxWidth="max-w-lg"
      >
        {historyVendor && historyVendor.payments.length === 0 ? (
          <p className="body-6 text-[#6B5E52]">No payments recorded for this vendor yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {historyVendor?.payments.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-lg bg-[#FCF9F4] border border-[#ECE0CF] flex items-center justify-between gap-3"
              >
                <div>
                  <p className="body-5 text-[#252322]">{p.note}</p>
                  <p className="caption-5 text-[#6B5E52] tabular-nums">
                    {formatDateReadable(p.date, settings.dateFormat)} · {p.method} · {p.reference}
                  </p>
                </div>
                <span className="body-4 text-[#1e4d38] tabular-nums">
                  {formatCurrency(p.amount, settings.currency)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete vendor"
        description={`Remove "${deleteTarget?.name}" from your vendor directory? Previously synced expense entries remain preserved in your financial ledger.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
