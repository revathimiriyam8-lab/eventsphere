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
