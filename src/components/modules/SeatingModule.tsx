import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  GridFour,
  MagnifyingGlass,
  Plus,
  Trash,
  UserMinus,
  WarningCircle,
} from '@phosphor-icons/react';
import {
  EventRecord,
  Guest,
  SeatingArea,
  SeatingTable,
  TableShape,
} from '../../types';
import { apiFetch } from '../../lib/api';
import {
  EmptyState,
  ErrorBanner,
  Field,
  Modal,
  SkeletonRows,
} from '../ui/Primitives';

interface SeatingResponse {
  areas: SeatingArea[];
  tables: SeatingTable[];
  guests: Guest[];
  unassignedGuests: Guest[];
  duplicateGuestIds: string[];
}

const SHAPES: TableShape[] = ['Round', 'Rectangular', 'Oval', 'Banquet'];

export function SeatingModule({
  notify,
}: {
  notify: (tone: 'success' | 'error' | 'info', message: string) => void;
}) {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [data, setData] = useState<SeatingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [guestSearch, setGuestSearch] = useState('');
  const [activeTableId, setActiveTableId] = useState<string>('');

  const [areaModal, setAreaModal] = useState(false);
  const [areaName, setAreaName] = useState('');
  const [areaDesc, setAreaDesc] = useState('');

  const [tableModal, setTableModal] = useState(false);
  const [tableForm, setTableForm] = useState({
    areaId: '',
    name: '',
    shape: 'Round' as TableShape,
    capacity: 8,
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

  const loadSeating = useCallback(async () => {
    if (!selectedEventId) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<SeatingResponse>(`/api/seating?eventId=${selectedEventId}`);
      setData(res);
      if (!tableForm.areaId && res.areas[0]) {
        setTableForm((prev) => ({ ...prev, areaId: res.areas[0].id }));
      }
      if (!res.tables.some((t) => t.id === activeTableId)) {
        setActiveTableId(res.tables[0]?.id ?? '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load seating chart.');
    } finally {
      setLoading(false);
    }
  }, [selectedEventId, activeTableId, tableForm.areaId]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    loadSeating();
  }, [loadSeating]);

