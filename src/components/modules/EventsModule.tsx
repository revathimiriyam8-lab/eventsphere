import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CalendarBlank,
  Copy,
  List,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react';
import { AppSettings, EventCategory, EventRecord, EventStatus } from '../../types';
import { apiFetch } from '../../lib/api';
import { formatCurrency, formatDateReadable, formatTime12h } from '../../lib/money';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  EventCoverImage,
  Field,
  Modal,
  SkeletonRows,
} from '../ui/Primitives';

interface EnrichedEvent extends EventRecord {
  guestCount: number;
  acceptedCount: number;
  actualSpend: number;
  openTaskCount: number;
}

const CATEGORIES: EventCategory[] = [
  'Wedding',
  'Birthday',
  'Corporate',
  'Conference',
  'Workshop',
  'Exhibition',
  'Concert',
  'Other',
];

const STATUSES: EventStatus[] = [
  'Draft',
  'Planning',
  'Confirmed',
  'Ongoing',
  'Completed',
  'Cancelled',
  'Archived',
];

const EMPTY_FORM = {
  name: '',
  category: 'Corporate' as EventCategory,
  description: '',
  date: '2027-02-20',
  startTime: '18:00',
  endTime: '22:00',
  venue: '',
  address: '',
  organizer: 'Claire Beaumont',
  expectedGuests: 80,
  maxCapacity: 120,
  estimatedBudget: 15000,
  status: 'Planning' as EventStatus,
  coverImage: '/src/assets/images/hero_gala_ballroom_1797917346976.jpg',
};

const COVER_PRESETS = [
  { label: 'Conservatory Gala', url: '/src/assets/images/hero_gala_ballroom_1797917346976.jpg' },
  { label: 'Vineyard Wedding', url: '/src/assets/images/category_wedding_1797917346927.jpg' },
  { label: 'Oak Auditorium', url: '/src/assets/images/category_conference_1797917347342.jpg' },
  { label: 'Limestone Gallery', url: '/src/assets/images/category_exhibition_1797917345023.jpg' },
  { label: 'Executive Salon', url: '/src/assets/images/category_corporate_1797917349536.jpg' },
  { label: 'Chamber Hall', url: '/src/assets/images/category_concert_1797917348844.jpg' },
];

export function EventsModule({
  settings,
  notify,
}: {
  settings: AppSettings;
  notify: (tone: 'success' | 'error' | 'info', message: string) => void;
}) {
  const [events, setEvents] = useState<EnrichedEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'All' | EventCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | EventStatus>('All');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EnrichedEvent | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState('');

  const [detailEvent, setDetailEvent] = useState<EnrichedEvent | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnrichedEvent | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ events: EnrichedEvent[] }>('/api/events');
      setEvents(res.events);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (catFilter !== 'All' && e.category !== catFilter) return false;
      if (statusFilter !== 'All' && e.status !== statusFilter) return false;
      if (q && !`${e.name} ${e.venue} ${e.organizer} ${e.category}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [events, search, catFilter, statusFilter]);

  const groupedByMonth = useMemo(() => {
    const map = new Map<string, EnrichedEvent[]>();
    for (const evt of filtered) {
      const key = evt.date.slice(0, 7);
      const list = map.get(key) ?? [];
      list.push(evt);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filtered]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, maxCapacity: settings.defaultEventCapacity });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (evt: EnrichedEvent) => {
    setEditing(evt);
    setForm({
      name: evt.name,
      category: evt.category,
      description: evt.description,
      date: evt.date,
      startTime: evt.startTime,
      endTime: evt.endTime,
      venue: evt.venue,
      address: evt.address,
      organizer: evt.organizer,
      expectedGuests: evt.expectedGuests,
      maxCapacity: evt.maxCapacity,
      estimatedBudget: evt.estimatedBudget,
      status: evt.status,
      coverImage: evt.coverImage,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleUploadCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiFetch<{ url: string }>('/api/uploads', { method: 'POST', body: fd });
      setForm((prev) => ({ ...prev, coverImage: res.url }));
      notify('success', 'Cover image uploaded locally.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim()) {
      setFormError('Event name is required.');
      return;
    }
    if (Number(form.expectedGuests) > Number(form.maxCapacity)) {
      setFormError('Expected guests cannot exceed maximum venue capacity.');
      return;
    }
    if (Number(form.estimatedBudget) < 0) {
      setFormError('Estimated budget cannot be negative.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/api/events/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        notify('success', `Saved changes to ${form.name}.`);
      } else {
        await apiFetch('/api/events', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        notify('success', `Created event ${form.name}.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save event.');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (evt: EnrichedEvent) => {
    try {
      await apiFetch(`/api/events/${evt.id}/duplicate`, { method: 'POST' });
      notify('success', `Created draft copy of ${evt.name}.`);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not duplicate event.');
    }
  };

  const handleArchive = async (evt: EnrichedEvent) => {
    try {
      await apiFetch(`/api/events/${evt.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: evt.status === 'Archived' ? 'Planning' : 'Archived' }),
      });
      notify(
        'success',
        evt.status === 'Archived' ? `Restored ${evt.name}.` : `Archived ${evt.name}.`
      );
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not update status.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/events/${deleteTarget.id}?cascade=true`, { method: 'DELETE' });
      notify('success', `Deleted ${deleteTarget.name} and linked records.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="heading-4 text-[#252322]">Event Planner</h1>
          <p className="body-6 text-[#6B5E52] mt-1">
            Create, duplicate, archive, and schedule events connected to every studio module.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#ECE0CF] rounded-lg border border-[#E3D3BD]">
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
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1.5 rounded-md button-xsm flex items-center gap-1.5 ${
                viewMode === 'calendar' ? 'bg-white text-[#252322]' : 'text-[#6B5E52]'
              }`}
            >
              <CalendarBlank size={14} />
              Calendar
            </button>
          </div>
          <button type="button" className="btn-primary" onClick={openCreate}>
            <Plus size={16} />
            <span>Create event</span>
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
            placeholder="Search by event name, venue, or organizer"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="es-input"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as 'All' | EventCategory)}
          aria-label="Filter by category"
        >
          <option value="All">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          className="es-input"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | EventStatus)}
          aria-label="Filter by status"
        >
          <option value="All">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <div className="es-surface p-6">
          <SkeletonRows rows={5} />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarBlank size={24} />}
          title="No matching events"
          description="Adjust your search filters or create a new event record to start coordinating guests, vendors, and budgets."
          actionLabel="Create event"
          onAction={openCreate}
        />
      ) : viewMode === 'list' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filtered.map((evt) => (
            <article key={evt.id} className="es-surface p-2 flex flex-col gap-3">
              <div className="aspect-[16/9] w-full overflow-hidden rounded-lg">
                <EventCoverImage src={evt.coverImage} alt={evt.name} />
              </div>
              <div className="px-3 pb-3 flex flex-col gap-3 flex-1 justify-between">
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 caption-4 text-[#6B5E52]">
                    <span>
                      {evt.category} · {evt.status}
                    </span>
                    <span className="tabular-nums">
                      {formatDateReadable(evt.date, settings.dateFormat)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailEvent(evt)}
                    className="text-left title-1 text-[#252322] hover:text-[#572B35] transition-colors"
                  >
                    {evt.name}
                  </button>
                  <p className="caption-2 text-[#4B433D]">{evt.venue}</p>
                  <p className="caption-2 text-[#6B5E52] line-clamp-2">{evt.description}</p>
                </div>

                <div className="flex flex-col gap-3">
                  <div className="es-divider" />
                  <div className="grid grid-cols-3 gap-2 caption-4 tabular-nums">
                    <div>
                      <span className="text-[#6B5E52] block">Guests</span>
                      <span className="text-[#252322]">
                        {evt.guestCount} / {evt.maxCapacity}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6B5E52] block">Budget</span>
                      <span className="text-[#252322]">
                        {formatCurrency(evt.estimatedBudget, settings.currency)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6B5E52] block">Spend</span>
                      <span className="text-[#572B35]">
                        {formatCurrency(evt.actualSpend, settings.currency)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      className="btn-secondary min-h-[36px] button-xsm"
                      onClick={() => setDetailEvent(evt)}
                    >
                      View
                    </button>
                    <button
                      type="button"
                      className="btn-secondary min-h-[36px] button-xsm"
                      onClick={() => openEdit(evt)}
                    >
                      <PencilSimple size={14} />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn-ghost min-h-[36px] button-xsm"
                      onClick={() => handleDuplicate(evt)}
                      title="Duplicate event"
                    >
                      <Copy size={14} />
                      Duplicate
                    </button>
                    <button
                      type="button"
                      className="btn-ghost min-h-[36px] button-xsm"
                      onClick={() => handleArchive(evt)}
                    >
                      <Archive size={14} />
                      {evt.status === 'Archived' ? 'Restore' : 'Archive'}
                    </button>
                    <button
                      type="button"
                      className="btn-ghost min-h-[36px] button-xsm text-[#771f29] ml-auto"
                      onClick={() => setDeleteTarget(evt)}
                      aria-label={`Delete ${evt.name}`}
                    >
                      <Trash size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {groupedByMonth.map(([monthKey, monthEvents]) => (
            <div key={monthKey} className="es-surface p-6 flex flex-col gap-4">
              <h2 className="title-1 text-[#572B35] tabular-nums">{monthKey}</h2>
              <div className="es-divider" />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {monthEvents.map((evt) => (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => setDetailEvent(evt)}
                    className="text-left p-4 rounded-xl bg-[#FCF9F4] border border-[#ECE0CF] hover:border-[#572B35] transition-colors flex flex-col gap-2"
                  >
                    <p className="caption-3 text-[#A94D58] tabular-nums">
                      {formatDateReadable(evt.date, settings.dateFormat)} · {formatTime12h(evt.startTime)}
                    </p>
                    <p className="title-3 text-[#252322]">{evt.name}</p>
                    <p className="caption-5 text-[#6B5E52]">
                      {evt.category} · {evt.status} · {evt.venue}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Edit event' : 'Create new event'}
        subtitle="All nine studio modules reference this shared event profile."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Event name" required>
              <input
                type="text"
                className="es-input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Autumn Design Dinner"
              />
            </Field>
            <Field label="Category" required>
              <select
                className="es-input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as EventCategory })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Event date" required>
              <input
                type="date"
                className="es-input"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </Field>
            <Field label="Status">
              <select
                className="es-input"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as EventStatus })}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Start time">
              <input
                type="time"
                className="es-input"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              />
            </Field>
            <Field label="End time">
              <input
                type="time"
                className="es-input"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              />
            </Field>
            <Field label="Venue">
              <input
                type="text"
                className="es-input"
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                placeholder="Alderwood Conservatory"
              />
            </Field>
            <Field label="Organizer">
              <input
                type="text"
                className="es-input"
                value={form.organizer}
                onChange={(e) => setForm({ ...form, organizer: e.target.value })}
              />
            </Field>
            <Field label="Expected guests">
              <input
                type="number"
                min={0}
                className="es-input tabular-nums"
                value={form.expectedGuests}
                onChange={(e) => setForm({ ...form, expectedGuests: Number(e.target.value) })}
              />
            </Field>
            <Field label="Maximum capacity">
              <input
                type="number"
                min={1}
                className="es-input tabular-nums"
                value={form.maxCapacity}
                onChange={(e) => setForm({ ...form, maxCapacity: Number(e.target.value) })}
              />
            </Field>
            <Field label={`Estimated budget (${settings.currency})`}>
              <input
                type="number"
                min={0}
                step="0.01"
                className="es-input tabular-nums"
                value={form.estimatedBudget}
                onChange={(e) => setForm({ ...form, estimatedBudget: Number(e.target.value) })}
              />
            </Field>
            <Field label="Address">
              <input
                type="text"
                className="es-input"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </Field>
          </div>

          <Field label="Description">
            <textarea
              rows={3}
              className="es-input"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Outline program mood, hospitality style, and production notes."
            />
          </Field>

          <Field label="Cover image">
            <div className="flex flex-wrap gap-2">
              <select
                className="es-input flex-1 min-w-[200px]"
                value={COVER_PRESETS.some((p) => p.url === form.coverImage) ? form.coverImage : ''}
                onChange={(e) => {
                  if (e.target.value) setForm({ ...form, coverImage: e.target.value });
                }}
              >
                <option value="">Uploaded custom image</option>
                {COVER_PRESETS.map((p) => (
                  <option key={p.url} value={p.url}>
                    {p.label}
                  </option>
                ))}
              </select>
              <label className="btn-secondary cursor-pointer">
                <UploadSimple size={16} />
                <span>{uploading ? 'Uploading...' : 'Upload file'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={handleUploadCover}
                  disabled={uploading}
                />
              </label>
            </div>
          </Field>

          {formError && (
            <p className="caption-2 text-[#771f29]" role="alert">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Create event'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Event Details Modal */}
      <Modal
        open={detailEvent !== null}
        title={detailEvent?.name ?? ''}
        subtitle={detailEvent ? `${detailEvent.category} · ${detailEvent.status}` : ''}
        onClose={() => setDetailEvent(null)}
      >
        {detailEvent && (
          <div className="flex flex-col gap-5">
            <div className="aspect-[16/9] w-full rounded-xl overflow-hidden">
              <EventCoverImage src={detailEvent.coverImage} alt={detailEvent.name} />
            </div>
            <p className="body-6 text-[#4B433D]">{detailEvent.description || 'No description added.'}</p>
            <div className="es-divider" />
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 caption-2">
              <div>
                <p className="text-[#6B5E52]">Date</p>
                <p className="body-5 text-[#252322] tabular-nums">
                  {formatDateReadable(detailEvent.date, settings.dateFormat)}
                </p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Time</p>
                <p className="body-5 text-[#252322] tabular-nums">
                  {formatTime12h(detailEvent.startTime)} to {formatTime12h(detailEvent.endTime)}
                </p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Organizer</p>
                <p className="body-5 text-[#252322]">{detailEvent.organizer}</p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Venue</p>
                <p className="body-5 text-[#252322]">{detailEvent.venue}</p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Registered guests</p>
                <p className="body-5 text-[#252322] tabular-nums">
                  {detailEvent.guestCount} ({detailEvent.acceptedCount} accepted)
                </p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Open tasks</p>
                <p className="body-5 text-[#252322] tabular-nums">{detailEvent.openTaskCount}</p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Estimated budget</p>
                <p className="body-5 text-[#252322] tabular-nums">
                  {formatCurrency(detailEvent.estimatedBudget, settings.currency)}
                </p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Actual spend</p>
                <p className="body-5 text-[#572B35] tabular-nums">
                  {formatCurrency(detailEvent.actualSpend, settings.currency)}
                </p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Max capacity</p>
                <p className="body-5 text-[#252322] tabular-nums">{detailEvent.maxCapacity}</p>
              </div>
            </div>
            {detailEvent.address && (
              <p className="caption-2 text-[#6B5E52]">Address: {detailEvent.address}</p>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete event and linked records"
        description={`Deleting "${deleteTarget?.name}" will also remove its associated guests, seating tables, budget categories, expenses, agenda sessions, and tasks so no orphaned records remain. This cannot be undone.`}
        confirmLabel="Delete permanently"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
}
