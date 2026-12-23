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
      </div>

      {/* Print header */}
      {currentEvent && (
        <div className="hidden print:block pb-4">
          <h1 className="heading-4 text-[#252322]">{currentEvent.name} — Program Agenda</h1>
          <p className="caption-2 text-[#6B5E52]">
            {formatDateReadable(currentEvent.date, settings.dateFormat)} · {currentEvent.venue}
          </p>
        </div>
      )}

      {overlapCount > 0 && (
        <div
          className="rounded-xl p-4 border flex items-center gap-3"
          style={{ backgroundColor: 'var(--surface-warning-subtle)', borderColor: 'var(--border-warning)' }}
          role="alert"
        >
          <WarningCircle size={20} className="text-[#78500d] shrink-0" />
          <p className="body-6 text-[#78500d]">
            Overlap warning: {overlapCount} sessions share overlapping time windows on this agenda. Adjust start or end times to resolve conflicts.
          </p>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={loadSchedules} />}

      {loading ? (
        <div className="es-surface p-6">
          <SkeletonRows rows={5} />
        </div>
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={<Clock size={24} />}
          title="No sessions scheduled"
          description="Add keynote talks, doors open windows, musical interludes, or dinner service blocks."
          actionLabel="Add session"
          onAction={openCreate}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {sessions.map((s, idx) => {
            const conflicts = overlaps[s.id] ?? [];
            const hasConflict = conflicts.length > 0;
            return (
              <article
                key={s.id}
                className="es-surface p-5 flex flex-col md:flex-row md:items-start justify-between gap-4"
                style={{
                  borderColor: hasConflict ? 'var(--border-warning)' : 'var(--border-primary)',
                  backgroundColor: hasConflict ? 'var(--surface-warning-subtle)' : '#FFFFFF',
                }}
              >
                <div className="flex flex-col sm:flex-row sm:items-start gap-4 flex-1 min-w-0">
                  <div className="sm:w-40 shrink-0 tabular-nums">
                    <p className="body-4 text-[#572B35]">
                      {formatTime12h(s.startTime)} to {formatTime12h(s.endTime)}
                    </p>
                    <p className="caption-5 text-[#6B5E52] mt-0.5">
                      {formatDateReadable(s.date, settings.dateFormat)}
                    </p>
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <h2 className="title-2 text-[#252322]">{s.title}</h2>
                    <p className="caption-2 text-[#4B433D]">
                      {s.speaker || 'Team'} · {s.location || 'Main venue'}
                    </p>
                    {s.description && <p className="body-6 text-[#6B5E52] mt-1">{s.description}</p>}
                    {hasConflict && (
                      <p className="caption-4 text-[#78500d] mt-1">
                        Overlaps with: {conflicts.join(', ')}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 no-print">
                  <button
                    type="button"
                    className="btn-ghost min-h-[34px] px-2"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    aria-label="Move session earlier"
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost min-h-[34px] px-2"
                    disabled={idx === sessions.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    aria-label="Move session later"
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost min-h-[34px] px-2"
                    onClick={() => openEdit(s)}
                    aria-label={`Edit ${s.title}`}
                  >
                    <PencilSimple size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn-ghost min-h-[34px] px-2 text-[#771f29]"
                    onClick={() => setDeleteTarget(s)}
                    aria-label={`Delete ${s.title}`}
                  >
                    <Trash size={15} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit agenda session' : 'Add agenda session'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <Field label="Session title" required>
            <input
              type="text"
              className="es-input"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label="Date" required>
              <input
                type="date"
                className="es-input"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </Field>
            <Field label="Start time" required>
              <input
                type="time"
                className="es-input"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              />
            </Field>
            <Field label="End time" required>
              <input
                type="time"
                className="es-input"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Speaker or lead">
              <input
                type="text"
                className="es-input"
                value={form.speaker}
                onChange={(e) => setForm({ ...form, speaker: e.target.value })}
              />
            </Field>
            <Field label="Room or location">
              <input
                type="text"
                className="es-input"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </Field>
          </div>
          <Field label="Description">
            <textarea
              rows={3}
              className="es-input"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save session
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete session"
        description={`Remove "${deleteTarget?.title}" from this agenda?`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
