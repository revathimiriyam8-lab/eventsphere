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

  const guestMap = useMemo(() => new Map((data?.guests ?? []).map((g) => [g.id, g])), [data]);

  const filteredUnassigned = useMemo(() => {
    const q = guestSearch.trim().toLowerCase();
    return (data?.unassignedGuests ?? []).filter((g) =>
      !q || `${g.name} ${g.category} ${g.dietaryPreferences}`.toLowerCase().includes(q)
    );
  }, [data, guestSearch]);

  const totalSeats = (data?.tables ?? []).reduce((sum, t) => sum + t.capacity, 0);
  const occupiedSeats = (data?.tables ?? []).reduce((sum, t) => sum + t.guestIds.length, 0);
  const availableSeats = Math.max(0, totalSeats - occupiedSeats);

  const handleAddArea = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/seating/areas', {
        method: 'POST',
        body: JSON.stringify({ eventId: selectedEventId, name: areaName, description: areaDesc }),
      });
      setAreaName('');
      setAreaDesc('');
      setAreaModal(false);
      notify('success', 'Created seating area.');
      await loadSeating();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not create area.');
    }
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/seating/tables', {
        method: 'POST',
        body: JSON.stringify({ eventId: selectedEventId, ...tableForm }),
      });
      setTableForm((prev) => ({ ...prev, name: '', capacity: 8 }));
      setTableModal(false);
      notify('success', 'Added table to seating chart.');
      await loadSeating();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not add table.');
    }
  };

  const handleDeleteTable = async (tableId: string) => {
    try {
      await apiFetch(`/api/seating/tables/${tableId}`, { method: 'DELETE' });
      notify('success', 'Removed table from chart.');
      await loadSeating();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not remove table.');
    }
  };

  const assignGuest = async (guestId: string, tableId: string) => {
    if (!tableId) {
      notify('info', 'Select a table first to seat this guest.');
      return;
    }
    try {
      await apiFetch('/api/seating/assign', {
        method: 'POST',
        body: JSON.stringify({ tableId, guestId }),
      });
      notify('success', 'Guest assigned to table.');
      await loadSeating();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not assign guest.');
    }
  };

  const moveGuest = async (guestId: string, toTableId: string) => {
    if (!toTableId) return;
    try {
      await apiFetch('/api/seating/move', {
        method: 'POST',
        body: JSON.stringify({ guestId, toTableId }),
      });
      notify('success', 'Moved guest to selected table.');
      await loadSeating();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not move guest.');
    }
  };

  const removeGuest = async (tableId: string, guestId: string) => {
    try {
      await apiFetch('/api/seating/remove', {
        method: 'POST',
        body: JSON.stringify({ tableId, guestId }),
      });
      notify('success', 'Removed guest assignment.');
      await loadSeating();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not unseat guest.');
    }
  };
