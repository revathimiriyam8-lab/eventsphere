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
  }, [tasks, search, eventFilter, priorityFilter]);

  const completedHistory = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'Completed' && t.completedAt)
        .sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
        .slice(0, 5),
    [tasks]
  );

  const openCreate = (initialStatus: TaskStatus = 'To do') => {
    setEditing(null);
    setForm({
      eventId: eventFilter !== 'All' ? eventFilter : (events[0]?.id ?? ''),
      title: '',
      description: '',
      assignee: 'Claire Beaumont',
      priority: 'Medium',
      status: initialStatus,
      dueDate: '',
      checklist: [],
    });
    setNewCheckItem('');
    setModalOpen(true);
  };

  const openEdit = (t: Task) => {
    setEditing(t);
    setForm({
      eventId: t.eventId,
      title: t.title,
      description: t.description,
      assignee: t.assignee,
      priority: t.priority,
      status: t.status,
      dueDate: t.dueDate,
      checklist: t.checklist ?? [],
    });
    setNewCheckItem('');
    setModalOpen(true);
  };

  const addChecklistItem = () => {
    if (!newCheckItem.trim()) return;
    setForm((prev) => ({
      ...prev,
      checklist: [
        ...prev.checklist,
        { id: `chk_${Date.now()}`, text: newCheckItem.trim(), done: false },
      ],
    }));
    setNewCheckItem('');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      notify('error', 'Task title is required.');
      return;
    }
    try {
      if (editing) {
        await apiFetch(`/api/tasks/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        notify('success', `Saved task ${form.title}.`);
      } else {
        await apiFetch('/api/tasks', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        notify('success', `Created task ${form.title}.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save task.');
    }
  };

  const quickStatus = async (task: Task, status: TaskStatus) => {
    try {
      await apiFetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      notify('success', `Moved "${task.title}" to ${status}.`);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const toggleChecklistOnCard = async (task: Task, itemId: string) => {
    const nextChecklist = task.checklist.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c));
