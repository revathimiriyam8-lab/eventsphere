import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CalendarBlank,
  Copy,
  List,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react';
import { AppSettings, EventCategory, EventRecord, EventStatus } from '../../types';
import { apiFetch } from '../../lib/api';
import { formatCurrency, formatDateReadable, formatTime12h } from '../../lib/money';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  EventCoverImage,
  Field,
  Modal,
  SkeletonRows,
} from '../ui/Primitives';

interface EnrichedEvent extends EventRecord {
  guestCount: number;
  acceptedCount: number;
  actualSpend: number;
  openTaskCount: number;
}

const CATEGORIES: EventCategory[] = [
  'Wedding',
  'Birthday',
  'Corporate',
  'Conference',
  'Workshop',
  'Exhibition',
  'Concert',
  'Other',
];

const STATUSES: EventStatus[] = [
  'Draft',
  'Planning',
  'Confirmed',
  'Ongoing',
  'Completed',
  'Cancelled',
  'Archived',
];

const EMPTY_FORM = {
  name: '',
  category: 'Corporate' as EventCategory,
  description: '',
  date: '2027-02-20',
  startTime: '18:00',
  endTime: '22:00',
  venue: '',
  address: '',
  organizer: 'Claire Beaumont',
  expectedGuests: 80,
  maxCapacity: 120,
  estimatedBudget: 15000,
  status: 'Planning' as EventStatus,
  coverImage: '/src/assets/images/hero_gala_ballroom_1797917346976.jpg',
};

const COVER_PRESETS = [
  { label: 'Conservatory Gala', url: '/src/assets/images/hero_gala_ballroom_1797917346976.jpg' },
  { label: 'Vineyard Wedding', url: '/src/assets/images/category_wedding_1797917346927.jpg' },
  { label: 'Oak Auditorium', url: '/src/assets/images/category_conference_1797917347342.jpg' },
  { label: 'Limestone Gallery', url: '/src/assets/images/category_exhibition_1797917345023.jpg' },
  { label: 'Executive Salon', url: '/src/assets/images/category_corporate_1797917349536.jpg' },
  { label: 'Chamber Hall', url: '/src/assets/images/category_concert_1797917348844.jpg' },
];

export function EventsModule({
  settings,
  notify,
}: {
  settings: AppSettings;
  notify: (tone: 'success' | 'error' | 'info', message: string) => void;
}) {
  const [events, setEvents] = useState<EnrichedEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'All' | EventCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | EventStatus>('All');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EnrichedEvent | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState('');

  const [detailEvent, setDetailEvent] = useState<EnrichedEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnrichedEvent | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ events: EnrichedEvent[] }>('/api/events');
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (catFilter !== 'All' && e.category !== catFilter) return false;
      if (statusFilter !== 'All' && e.status !== statusFilter) return false;
      if (q && !`${e.name} ${e.venue} ${e.organizer} ${e.category}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [events, search, catFilter, statusFilter]);

  const groupedByMonth = useMemo(() => {
    const map = new Map<string, EnrichedEvent[]>();
    for (const evt of filtered) {
      const key = evt.date.slice(0, 7);
      const list = map.get(key) ?? [];
      list.push(evt);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, maxCapacity: settings.defaultEventCapacity });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (evt: EnrichedEvent) => {
    setEditing(evt);
    setForm({
      name: evt.name,
      category: evt.category,
      description: evt.description,
      date: evt.date,
      startTime: evt.startTime,
      endTime: evt.endTime,
      venue: evt.venue,
      address: evt.address,
      organizer: evt.organizer,
      expectedGuests: evt.expectedGuests,
      maxCapacity: evt.maxCapacity,
      estimatedBudget: evt.estimatedBudget,
      status: evt.status,
      coverImage: evt.coverImage,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiFetch<{ url: string }>('/api/uploads', { method: 'POST', body: fd });
      setForm((prev) => ({ ...prev, coverImage: res.url }));
      notify('success', 'Cover image uploaded locally.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setFormError('Event name is required.');
      return;
    }
    if (Number(form.expectedGuests) > Number(form.maxCapacity)) {
      setFormError('Expected guests cannot exceed maximum venue capacity.');
      return;
    }
    if (Number(form.estimatedBudget) < 0) {
      setFormError('Estimated budget cannot be negative.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/api/events/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        notify('success', `Saved changes to ${form.name}.`);
      } else {
