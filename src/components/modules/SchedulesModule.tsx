import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Clock,
  PencilSimple,
  Plus,
  Printer,
  Trash,
  WarningCircle,
} from '@phosphor-icons/react';
import { AppSettings, EventRecord, ScheduleSession } from '../../types';
import { apiFetch } from '../../lib/api';
import { formatDateReadable, formatTime12h } from '../../lib/money';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Field,
  Modal,
  SkeletonRows,
} from '../ui/Primitives';

export function SchedulesModule({
  settings,
  notify,
}: {
  settings: AppSettings;
  notify: (tone: 'success' | 'error' | 'info', message: string) => void;
}) {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [sessions, setSessions] = useState<ScheduleSession[]>([]);
  const [overlaps, setOverlaps] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleSession | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ScheduleSession | null>(null);

  const [form, setForm] = useState({
    title: '',
    date: '',
    startTime: '09:00',
    endTime: '10:00',
    speaker: '',
    location: '',
    description: '',
  });

  const loadEvents = useCallback(async () => {
    try {
      const res = await apiFetch<{ events: EventRecord[] }>('/api/events');
      setEvents(res.events);
      if (!selectedEventId && res.events[0]) {
        setSelectedEventId(res.events[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load events.');
    }
  }, [selectedEventId]);

  const loadSchedules = useCallback(async () => {
    if (!selectedEventId) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ sessions: ScheduleSession[]; overlaps: Record<string, string[]> }>(
        `/api/schedules?eventId=${selectedEventId}`
      );
      setSessions(res.sessions);
      setOverlaps(res.overlaps);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load schedule.');
    } finally {
      setLoading(false);
    }
  }, [selectedEventId]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    loadSchedules();
  }, [loadSchedules]);

  const currentEvent = events.find((e) => e.id === selectedEventId);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      date: currentEvent?.date ?? '2027-01-22',
      startTime: '18:00',
      endTime: '19:00',
      speaker: '',
      location: currentEvent?.venue ?? '',
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (s: ScheduleSession) => {
    setEditing(s);
    setForm({
      title: s.title,
      date: s.date,
      startTime: s.startTime,
      endTime: s.endTime,
      speaker: s.speaker,
      location: s.location,
      description: s.description,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      notify('error', 'Session title is required.');
      return;
    }
    try {
      if (editing) {
        await apiFetch(`/api/schedules/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        notify('success', `Updated session ${form.title}.`);
      } else {
        await apiFetch('/api/schedules', {
          method: 'POST',
          body: JSON.stringify({ eventId: selectedEventId, ...form }),
        });
        notify('success', `Added session ${form.title}.`);
      }
      setModalOpen(false);
      await loadSchedules();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not save session.');
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= sessions.length) return;
    const copy = [...sessions];
    const [item] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, item);
    setSessions(copy);
    try {
      await apiFetch('/api/schedules/reorder', {
        method: 'POST',
        body: JSON.stringify({ orderedIds: copy.map((s) => s.id) }),
      });
    } catch {
      await loadSchedules();
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/schedules/${deleteTarget.id}`, { method: 'DELETE' });
      notify('success', `Removed session ${deleteTarget.title}.`);
      setDeleteTarget(null);
      await loadSchedules();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not remove session.');
    }
  };

  const overlapCount = Object.keys(overlaps).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="heading-4 text-[#252322]">Schedule & Agenda</h1>
          <p className="body-6 text-[#6B5E52] mt-1">
            Chronological run sheet with speaker cues, reordering, printable output, and overlap alerts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="es-input w-auto min-w-[220px]"
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            aria-label="Select event agenda"
          >
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.name}
              </option>
            ))}
          </select>
          <button type="button" className="btn-secondary" onClick={() => window.print()}>
            <Printer size={16} />
            <span>Print agenda</span>
          </button>
          <button type="button" className="btn-primary" onClick={openCreate}>
            <Plus size={16} />
            <span>Add session</span>
          </button>
        </div>
