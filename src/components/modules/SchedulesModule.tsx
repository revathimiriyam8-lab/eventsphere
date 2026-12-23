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

