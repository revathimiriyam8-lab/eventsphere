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
