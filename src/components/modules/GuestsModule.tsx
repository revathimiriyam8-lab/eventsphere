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
      setLoading(false);
    }
  }, [eventFilter, importEventId]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (rsvpFilter !== 'All' && g.rsvpStatus !== rsvpFilter) return false;
      if (attendanceFilter !== 'All' && g.attendanceStatus !== attendanceFilter) return false;
      if (q && !`${g.name} ${g.email} ${g.company} ${g.dietaryPreferences}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [guests, rsvpFilter, attendanceFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const eventNameMap = useMemo(() => new Map(events.map((e) => [e.id, e.name])), [events]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      eventId: eventFilter !== 'All' ? eventFilter : (events[0]?.id ?? ''),
      name: '',
      email: '',
      phone: '',
      company: '',
      category: 'General',
      invitationStatus: 'Not sent',
      rsvpStatus: 'Pending',
      plusOne: false,
      plusOneName: '',
      dietaryPreferences: 'None',
      specialRequirements: '',
      attendanceStatus: 'Not checked in',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (g: EnrichedGuest) => {
    setEditing(g);
    setForm({
      eventId: g.eventId,
      name: g.name,
      email: g.email,
      phone: g.phone,
      company: g.company,
      category: g.category,
      invitationStatus: g.invitationStatus,
      rsvpStatus: g.rsvpStatus,
      plusOne: g.plusOne,
      plusOneName: g.plusOneName,
      dietaryPreferences: g.dietaryPreferences,
      specialRequirements: g.specialRequirements,
      attendanceStatus: g.attendanceStatus,
      notes: g.notes,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.eventId) {
      notify('error', 'Guest name and event selection are required.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/api/guests/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        notify('success', `Updated guest record for ${form.name}.`);
      } else {
        await apiFetch('/api/guests', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        notify('success', `Added ${form.name} to guest directory.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save guest.');
    } finally {
      setSaving(false);
    }
  };

  const toggleCheckIn = async (g: EnrichedGuest) => {
    const next: AttendanceStatus = g.attendanceStatus === 'Checked in' ? 'Not checked in' : 'Checked in';
