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
