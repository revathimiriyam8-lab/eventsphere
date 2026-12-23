import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle,
  DownloadSimple,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Printer,
  Trash,
  UploadSimple,
  Users,
} from '@phosphor-icons/react';
import {
  AttendanceStatus,
  EventRecord,
  Guest,
  GuestCategory,
  InvitationStatus,
  RsvpStatus,
} from '../../types';
import { apiFetch } from '../../lib/api';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Field,
  Modal,
  SkeletonRows,
} from '../ui/Primitives';

interface EnrichedGuest extends Guest {
  assignedTable: { tableId: string; tableName: string } | null;
}

const GUEST_CATS: GuestCategory[] = ['VIP', 'Speaker', 'Family', 'Press', 'Partner', 'General'];
const INVITE_STATUSES: InvitationStatus[] = ['Not sent', 'Sent', 'Reminded', 'Bounced'];
const RSVP_STATUSES: RsvpStatus[] = ['Pending', 'Accepted', 'Declined', 'Maybe'];
const ATTENDANCE_STATUSES: AttendanceStatus[] = ['Not checked in', 'Checked in', 'No show'];

export function GuestsModule({
  notify,
}: {
  notify: (tone: 'success' | 'error' | 'info', message: string) => void;
}) {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [guests, setGuests] = useState<EnrichedGuest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [eventFilter, setEventFilter] = useState('All');
  const [rsvpFilter, setRsvpFilter] = useState<'All' | RsvpStatus>('All');
  const [attendanceFilter, setAttendanceFilter] = useState<'All' | AttendanceStatus>('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EnrichedGuest | null>(null);
  const [detailGuest, setDetailGuest] = useState<EnrichedGuest | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnrichedGuest | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    'name,email,phone,company,category,rsvp,dietary\nClaire Moreau,c.moreau@studio.org,+1 415 555 0198,Moreau Press,Press,Accepted,Vegetarian'
  );
  const [importEventId, setImportEventId] = useState('');

  const [form, setForm] = useState({
    eventId: '',
    name: '',
    email: '',
    phone: '',
    company: '',
    category: 'General' as GuestCategory,
    invitationStatus: 'Not sent' as InvitationStatus,
    rsvpStatus: 'Pending' as RsvpStatus,
    plusOne: false,
    plusOneName: '',
    dietaryPreferences: 'None',
    specialRequirements: '',
    attendanceStatus: 'Not checked in' as AttendanceStatus,
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [evRes, gstRes] = await Promise.all([
        apiFetch<{ events: EventRecord[] }>('/api/events'),
        apiFetch<{ guests: EnrichedGuest[] }>(
          eventFilter !== 'All' ? `/api/guests?eventId=${eventFilter}` : '/api/guests'
        ),
      ]);
      setEvents(evRes.events);
      setGuests(gstRes.guests);
      if (!importEventId && evRes.events[0]) setImportEventId(evRes.events[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load guest directory.');
    } finally {
