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
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <div className="es-surface p-6">
          <SkeletonRows rows={6} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<CheckSquare size={24} />}
          title="No tasks match your filters"
          description="Create production tasks with deadlines, priorities, and checklists for your team."
          actionLabel="New task"
          onAction={() => openCreate('To do')}
        />
      ) : viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {STATUSES.map((colStatus) => {
            const colTasks = filtered.filter((t) => t.status === colStatus);
            return (
              <section key={colStatus} className="es-surface p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h2 className="title-3 text-[#252322]">{colStatus}</h2>
                  <span className="caption-4 text-[#6B5E52] tabular-nums">{colTasks.length}</span>
                </div>
                <div className="es-divider" />
                <div className="flex flex-col gap-3">
                  {colTasks.map((t) => {
                    const isOverdue = Boolean(t.status !== 'Completed' && t.dueDate && t.dueDate < today);
                    const doneCount = t.checklist.filter((c) => c.done).length;
                    return (
                      <article
                        key={t.id}
                        className="p-3 rounded-xl border flex flex-col gap-2"
                        style={{
                          backgroundColor: isOverdue ? 'var(--surface-error-subtle)' : '#FCF9F4',
                          borderColor: isOverdue ? 'var(--border-error)' : '#ECE0CF',
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`caption-4 ${
                              t.priority === 'Urgent'
                                ? 'text-[#771f29]'
                                : t.priority === 'High'
                                ? 'text-[#A94D58]'
                                : 'text-[#6B5E52]'
                            }`}
                          >
                            {t.priority}
                            {isOverdue ? ' · Overdue' : ''}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(t)}
                              className="p-1 text-[#6B5E52] hover:text-[#252322]"
                              aria-label={`Edit ${t.title}`}
                            >
                              <PencilSimple size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(t)}
                              className="p-1 text-[#771f29]"
                              aria-label={`Delete ${t.title}`}
                            >
                              <Trash size={14} />
                            </button>
                          </div>
                        </div>
                        <p className="body-4 text-[#252322]">{t.title}</p>
                        <p className="caption-5 text-[#6B5E52]">
                          {eventNameMap.get(t.eventId) ?? 'General'} · {t.assignee}
                        </p>
                        {t.dueDate && (
                          <p className="caption-5 text-[#6B5E52] tabular-nums">
                            Due {formatDateReadable(t.dueDate, settings.dateFormat)}
                          </p>
                        )}
                        {t.checklist.length > 0 && (
                          <div className="flex flex-col gap-1 pt-1">
                            <p className="caption-5 text-[#6B5E52] tabular-nums">
                              Checklist {doneCount}/{t.checklist.length}
                            </p>
                            {t.checklist.slice(0, 3).map((chk) => (
                              <label key={chk.id} className="flex items-center gap-2 caption-5 text-[#4B433D]">
                                <input
                                  type="checkbox"
                                  checked={chk.done}
                                  onChange={() => toggleChecklistOnCard(t, chk.id)}
                                />
                                <span className={chk.done ? 'line-through text-[#8F7B65]' : ''}>
                                  {chk.text}
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                        <select
                          className="es-input min-h-[34px] caption-5 mt-1"
                          value={t.status}
                          onChange={(e) => quickStatus(t, e.target.value as TaskStatus)}
                          aria-label={`Move ${t.title} status`}
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </article>
                    );
                  })}
                  <button
                    type="button"
                    className="btn-ghost w-full min-h-[34px] button-xsm"
                    onClick={() => openCreate(colStatus)}
                  >
                    <Plus size={14} />
                    <span>Add task</span>
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="es-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FCF9F4] caption-4 text-[#6B5E52]">
                  <th className="py-3 px-4 font-semibold">Task</th>
                  <th className="py-3 px-4 font-semibold">Event</th>
                  <th className="py-3 px-4 font-semibold">Assignee</th>
                  <th className="py-3 px-4 font-semibold">Priority</th>
                  <th className="py-3 px-4 font-semibold">Due date</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => {
                  const isOverdue = Boolean(t.status !== 'Completed' && t.dueDate && t.dueDate < today);
                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-[#FCF9F4]"
                      style={{ boxShadow: 'inset 0 1px 0 #ECE0CF' }}
                    >
                      <td className="py-3 px-4">
                        <p className="body-4 text-[#252322]">{t.title}</p>
                        {t.checklist.length > 0 && (
                          <p className="caption-5 text-[#6B5E52] tabular-nums">
                            {t.checklist.filter((c) => c.done).length}/{t.checklist.length} steps done
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 caption-2 text-[#4B433D]">
                        {eventNameMap.get(t.eventId) ?? 'General'}
                      </td>
                      <td className="py-3 px-4 caption-2 text-[#4B433D]">{t.assignee}</td>
                      <td className="py-3 px-4 caption-4 text-[#252322]">{t.priority}</td>
                      <td
                        className={`py-3 px-4 caption-2 tabular-nums ${
                          isOverdue ? 'text-[#771f29] font-semibold' : 'text-[#4B433D]'
                        }`}
                      >
                        {t.dueDate ? formatDateReadable(t.dueDate, settings.dateFormat) : 'No deadline'}
                        {isOverdue ? ' (Overdue)' : ''}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          className="es-input min-h-[34px] caption-5 w-auto"
                          value={t.status}
                          onChange={(e) => quickStatus(t, e.target.value as TaskStatus)}
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          className="btn-ghost min-h-[34px] px-2"
                        >
                          <PencilSimple size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(t)}
                          className="btn-ghost min-h-[34px] px-2 text-[#771f29]"
                        >
                          <Trash size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Completion History */}
      {completedHistory.length > 0 && (
        <section className="es-surface p-6 flex flex-col gap-3">
          <h2 className="title-2 text-[#252322]">Recent task completion history</h2>
          <div className="es-divider" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {completedHistory.map((t) => (
              <div key={t.id} className="p-3 rounded-lg bg-[#FCF9F4] border border-[#ECE0CF]">
                <p className="body-5 text-[#252322]">{t.title}</p>
                <p className="caption-5 text-[#6B5E52] mt-1 tabular-nums">
                  {t.assignee} · Completed {(t.completedAt ?? '').slice(0, 10)}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Create/Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Edit task' : 'Create task'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <Field label="Task title" required>
            <input
              type="text"
              className="es-input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Event">
              <select
                className="es-input"
                value={form.eventId}
                onChange={(e) => setForm({ ...form, eventId: e.target.value })}
              >
                <option value="">General studio</option>
                {events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Assignee">
              <input
                type="text"
                className="es-input"
                value={form.assignee}
                onChange={(e) => setForm({ ...form, assignee: e.target.value })}
              />
            </Field>
            <Field label="Priority">
              <select
                className="es-input"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select
                className="es-input"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as TaskStatus })}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Due date">
              <input
                type="date"
                className="es-input"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Description">
            <textarea
              rows={2}
              className="es-input"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <div className="flex flex-col gap-2">
            <span className="title-4 text-[#252322]">Checklist items</span>
            <div className="flex gap-2">
              <input
                type="text"
                className="es-input flex-1"
                placeholder="Add checklist step"
                value={newCheckItem}
                onChange={(e) => setNewCheckItem(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addChecklistItem();
                  }
                }}
              />
              <button type="button" className="btn-secondary" onClick={addChecklistItem}>
                Add
              </button>
            </div>
            {form.checklist.map((chk) => (
              <div key={chk.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FCF9F4] border border-[#ECE0CF]">
                <label className="flex items-center gap-2 caption-2 flex-1">
                  <input
                    type="checkbox"
                    checked={chk.done}
                    onChange={() =>
                      setForm((prev) => ({
                        ...prev,
                        checklist: prev.checklist.map((item) =>
                          item.id === chk.id ? { ...item, done: !item.done } : item
                        ),
                      }))
                    }
                  />
                  <span>{chk.text}</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      checklist: prev.checklist.filter((item) => item.id !== chk.id),
                    }))
                  }
                  className="text-[#771f29]"
                  aria-label="Remove step"
                >
                  <Trash size={14} />
                </button>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save task
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete task"
        description={`Remove "${deleteTarget?.title}" permanently?`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
