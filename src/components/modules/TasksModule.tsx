import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Kanban,
  List,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Trash,
} from '@phosphor-icons/react';
import {
  AppSettings,
  EventRecord,
  Task,
  TaskChecklistItem,
  TaskPriority,
  TaskStatus,
} from '../../types';
import { apiFetch } from '../../lib/api';
import { formatDateReadable } from '../../lib/money';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Field,
  Modal,
  SkeletonRows,
} from '../ui/Primitives';

const STATUSES: TaskStatus[] = ['To do', 'In progress', 'Review', 'Completed'];
const PRIORITIES: TaskPriority[] = ['Low', 'Medium', 'High', 'Urgent'];

export function TasksModule({
  settings,
  notify,
}: {
  settings: AppSettings;
  notify: (tone: 'success' | 'error' | 'info', message: string) => void;
}) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban');
  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | TaskPriority>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null);
  const [newCheckItem, setNewCheckItem] = useState('');

  const [form, setForm] = useState({
    eventId: '',
    title: '',
    description: '',
    assignee: 'Claire Beaumont',
    priority: 'Medium' as TaskPriority,
    status: 'To do' as TaskStatus,
    dueDate: '',
    checklist: [] as TaskChecklistItem[],
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tRes, eRes] = await Promise.all([
        apiFetch<{ tasks: Task[] }>('/api/tasks'),
        apiFetch<{ events: EventRecord[] }>('/api/events'),
      ]);
      setTasks(tRes.tasks);
      setEvents(eRes.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tasks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const today = new Date().toISOString().slice(0, 10);
  const eventNameMap = useMemo(() => new Map(events.map((e) => [e.id, e.name])), [events]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (eventFilter !== 'All' && t.eventId !== eventFilter) return false;
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (q && !`${t.title} ${t.description} ${t.assignee}`.toLowerCase().includes(q)) return false;
      return true;
    });
