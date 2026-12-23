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
    try {
      await apiFetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        body: JSON.stringify({ checklist: nextChecklist }),
      });
      await load();
    } catch {
      notify('error', 'Could not update checklist.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/tasks/${deleteTarget.id}`, { method: 'DELETE' });
      notify('success', `Deleted task ${deleteTarget.title}.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not delete task.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="heading-4 text-[#252322]">Task Management</h1>
          <p className="body-6 text-[#6B5E52] mt-1">
            Coordinate production checklists across Kanban columns or sorted task tables with overdue indicators.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#ECE0CF] rounded-lg border border-[#E3D3BD]">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`px-3 py-1.5 rounded-md button-xsm flex items-center gap-1.5 ${
                viewMode === 'kanban' ? 'bg-white text-[#252322]' : 'text-[#6B5E52]'
              }`}
            >
              <Kanban size={14} />
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3 py-1.5 rounded-md button-xsm flex items-center gap-1.5 ${
                viewMode === 'list' ? 'bg-white text-[#252322]' : 'text-[#6B5E52]'
              }`}
            >
              <List size={14} />
              List
            </button>
          </div>
          <button type="button" className="btn-primary" onClick={() => openCreate('To do')}>
            <Plus size={16} />
            <span>New task</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="es-surface p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <MagnifyingGlass size={16} className="absolute left-3 top-3 text-[#6B5E52]" />
          <input
            type="search"
            className="es-input pl-9"
            placeholder="Search tasks or assignees"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="es-input"
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
        >
          <option value="All">All events</option>
          {events.map((evt) => (
            <option key={evt.id} value={evt.id}>
              {evt.name}
            </option>
          ))}
        </select>
        <select
          className="es-input"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as 'All' | TaskPriority)}
        >
          <option value="All">All priorities</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
