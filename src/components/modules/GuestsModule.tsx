import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle,
  DownloadSimple,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Printer,
  Trash,
  UploadSimple,
  Users,
} from '@phosphor-icons/react';
import {
  AttendanceStatus,
  EventRecord,
  Guest,
  GuestCategory,
  InvitationStatus,
  RsvpStatus,
} from '../../types';
import { apiFetch } from '../../lib/api';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  Field,
  Modal,
  SkeletonRows,
} from '../ui/Primitives';

interface EnrichedGuest extends Guest {
  assignedTable: { tableId: string; tableName: string } | null;
}

const GUEST_CATS: GuestCategory[] = ['VIP', 'Speaker', 'Family', 'Press', 'Partner', 'General'];
const INVITE_STATUSES: InvitationStatus[] = ['Not sent', 'Sent', 'Reminded', 'Bounced'];
const RSVP_STATUSES: RsvpStatus[] = ['Pending', 'Accepted', 'Declined', 'Maybe'];
const ATTENDANCE_STATUSES: AttendanceStatus[] = ['Not checked in', 'Checked in', 'No show'];

export function GuestsModule({
  notify,
}: {
  notify: (tone: 'success' | 'error' | 'info', message: string) => void;
}) {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [guests, setGuests] = useState<EnrichedGuest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [eventFilter, setEventFilter] = useState('All');
  const [rsvpFilter, setRsvpFilter] = useState<'All' | RsvpStatus>('All');
  const [attendanceFilter, setAttendanceFilter] = useState<'All' | AttendanceStatus>('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EnrichedGuest | null>(null);
  const [detailGuest, setDetailGuest] = useState<EnrichedGuest | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnrichedGuest | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState(
    'name,email,phone,company,category,rsvp,dietary\nClaire Moreau,c.moreau@studio.org,+1 415 555 0198,Moreau Press,Press,Accepted,Vegetarian'
  );
  const [importEventId, setImportEventId] = useState('');

  const [form, setForm] = useState({
    eventId: '',
    name: '',
    email: '',
    phone: '',
    company: '',
    category: 'General' as GuestCategory,
    invitationStatus: 'Not sent' as InvitationStatus,
    rsvpStatus: 'Pending' as RsvpStatus,
    plusOne: false,
    plusOneName: '',
    dietaryPreferences: 'None',
    specialRequirements: '',
    attendanceStatus: 'Not checked in' as AttendanceStatus,
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [evRes, gstRes] = await Promise.all([
        apiFetch<{ events: EventRecord[] }>('/api/events'),
        apiFetch<{ guests: EnrichedGuest[] }>(
          eventFilter !== 'All' ? `/api/guests?eventId=${eventFilter}` : '/api/guests'
        ),
      ]);
      setEvents(evRes.events);
      setGuests(gstRes.guests);
      if (!importEventId && evRes.events[0]) setImportEventId(evRes.events[0].id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load guest directory.');
    } finally {
      setLoading(false);
    }
  }, [eventFilter, importEventId]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return guests.filter((g) => {
      if (rsvpFilter !== 'All' && g.rsvpStatus !== rsvpFilter) return false;
      if (attendanceFilter !== 'All' && g.attendanceStatus !== attendanceFilter) return false;
      if (q && !`${g.name} ${g.email} ${g.company} ${g.dietaryPreferences}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [guests, rsvpFilter, attendanceFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const eventNameMap = useMemo(() => new Map(events.map((e) => [e.id, e.name])), [events]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      eventId: eventFilter !== 'All' ? eventFilter : (events[0]?.id ?? ''),
      name: '',
      email: '',
      phone: '',
      company: '',
      category: 'General',
      invitationStatus: 'Not sent',
      rsvpStatus: 'Pending',
      plusOne: false,
      plusOneName: '',
      dietaryPreferences: 'None',
      specialRequirements: '',
      attendanceStatus: 'Not checked in',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (g: EnrichedGuest) => {
    setEditing(g);
    setForm({
      eventId: g.eventId,
      name: g.name,
      email: g.email,
      phone: g.phone,
      company: g.company,
      category: g.category,
      invitationStatus: g.invitationStatus,
      rsvpStatus: g.rsvpStatus,
      plusOne: g.plusOne,
      plusOneName: g.plusOneName,
      dietaryPreferences: g.dietaryPreferences,
      specialRequirements: g.specialRequirements,
      attendanceStatus: g.attendanceStatus,
      notes: g.notes,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.eventId) {
      notify('error', 'Guest name and event selection are required.');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/api/guests/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        notify('success', `Updated guest record for ${form.name}.`);
      } else {
        await apiFetch('/api/guests', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        notify('success', `Added ${form.name} to guest directory.`);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save guest.');
    } finally {
      setSaving(false);
    }
  };

  const toggleCheckIn = async (g: EnrichedGuest) => {
    const next: AttendanceStatus = g.attendanceStatus === 'Checked in' ? 'Not checked in' : 'Checked in';
    try {
      await apiFetch(`/api/guests/${g.id}/checkin`, {
        method: 'POST',
        body: JSON.stringify({ attendanceStatus: next }),
      });
      notify('success', `${g.name} marked as ${next}.`);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Check in update failed.');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/api/guests/${deleteTarget.id}`, { method: 'DELETE' });
      notify('success', `Removed ${deleteTarget.name} from directory.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to remove guest.');
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ count: number }>('/api/guests/import', {
        method: 'POST',
        body: JSON.stringify({ eventId: importEventId, csvText }),
      });
      notify('success', `Imported ${res.count} guest records from CSV.`);
      setImportOpen(false);
      await load();
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'CSV import failed.');
    }
  };

  const exportUrl = eventFilter !== 'All' ? `/api/guests/export/csv?eventId=${eventFilter}` : '/api/guests/export/csv';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 no-print">
        <div>
          <h1 className="heading-4 text-[#252322]">Guest Management</h1>
          <p className="body-6 text-[#6B5E52] mt-1">
            Track invitations, RSVPs, dietary needs, seating links, check ins, and printable guest sheets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-secondary" onClick={() => setImportOpen(true)}>
            <UploadSimple size={16} />
            <span>Import CSV</span>
          </button>
          <a href={exportUrl} className="btn-secondary" download>
            <DownloadSimple size={16} />
            <span>Export CSV</span>
          </a>
          <button type="button" className="btn-secondary" onClick={() => window.print()}>
            <Printer size={16} />
            <span>Print list</span>
          </button>
          <button type="button" className="btn-primary" onClick={openCreate}>
            <Plus size={16} />
            <span>Add guest</span>
          </button>
        </div>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="es-surface p-4">
          <p className="caption-4 text-[#6B5E52]">Total listed</p>
          <p className="heading-4 text-[#252322] tabular-nums mt-1">{filtered.length}</p>
        </div>
        <div className="es-surface p-4">
          <p className="caption-4 text-[#6B5E52]">Accepted RSVP</p>
          <p className="heading-4 text-[#2d6a4f] tabular-nums mt-1">
            {filtered.filter((g) => g.rsvpStatus === 'Accepted').length}
          </p>
        </div>
        <div className="es-surface p-4">
          <p className="caption-4 text-[#6B5E52]">Pending RSVP</p>
          <p className="heading-4 text-[#9c6b17] tabular-nums mt-1">
            {filtered.filter((g) => g.rsvpStatus === 'Pending').length}
          </p>
        </div>
        <div className="es-surface p-4">
          <p className="caption-4 text-[#6B5E52]">Checked in</p>
          <p className="heading-4 text-[#572B35] tabular-nums mt-1">
            {filtered.filter((g) => g.attendanceStatus === 'Checked in').length}
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="es-surface p-4 grid grid-cols-1 md:grid-cols-4 gap-3 no-print">
        <div className="relative">
          <MagnifyingGlass size={16} className="absolute left-3 top-3 text-[#6B5E52]" />
          <input
            type="search"
            className="es-input pl-9"
            placeholder="Search guests or dietary notes"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          className="es-input"
          value={eventFilter}
          onChange={(e) => {
            setEventFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by event"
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
          value={rsvpFilter}
          onChange={(e) => {
            setRsvpFilter(e.target.value as 'All' | RsvpStatus);
            setPage(1);
          }}
          aria-label="Filter by RSVP status"
        >
          <option value="All">All RSVP states</option>
          {RSVP_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          className="es-input"
          value={attendanceFilter}
          onChange={(e) => {
            setAttendanceFilter(e.target.value as 'All' | AttendanceStatus);
            setPage(1);
          }}
          aria-label="Filter by attendance"
        >
          <option value="All">All attendance states</option>
          {ATTENDANCE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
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
          icon={<Users size={24} />}
          title="No guests found"
          description="Add individual guests or import a CSV spreadsheet to manage RSVPs, seating, and arrival check in."
          actionLabel="Add guest"
          onAction={openCreate}
        />
      ) : (
        <div className="es-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FCF9F4] caption-4 text-[#6B5E52]">
                  <th className="py-3 px-4 font-semibold">Guest</th>
                  <th className="py-3 px-4 font-semibold">Event</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold">RSVP</th>
                  <th className="py-3 px-4 font-semibold">Table</th>
                  <th className="py-3 px-4 font-semibold">Dietary</th>
                  <th className="py-3 px-4 font-semibold">Attendance</th>
                  <th className="py-3 px-4 font-semibold text-right no-print">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((g) => (
                  <tr
                    key={g.id}
                    className="hover:bg-[#FCF9F4] transition-colors"
                    style={{ boxShadow: 'inset 0 1px 0 #ECE0CF' }}
                  >
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setDetailGuest(g)}
                        className="text-left body-4 text-[#252322] hover:text-[#572B35]"
                      >
                        {g.name}
                      </button>
                      <p className="caption-5 text-[#6B5E52]">
                        {g.email || g.phone || g.company || 'No contact listed'}
                      </p>
                    </td>
                    <td className="py-3 px-4 caption-2 text-[#4B433D]">
                      {eventNameMap.get(g.eventId) ?? 'Event'}
                    </td>
                    <td className="py-3 px-4 caption-2 text-[#4B433D]">{g.category}</td>
                    <td className="py-3 px-4 caption-4">
                      <span
                        className={
                          g.rsvpStatus === 'Accepted'
                            ? 'text-[#1e4d38]'
                            : g.rsvpStatus === 'Declined'
                            ? 'text-[#771f29]'
                            : g.rsvpStatus === 'Maybe'
                            ? 'text-[#78500d]'
                            : 'text-[#6B5E52]'
                        }
                      >
                        {g.rsvpStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 caption-2 text-[#4B433D]">
                      {g.assignedTable ? g.assignedTable.tableName : 'Unassigned'}
                    </td>
                    <td className="py-3 px-4 caption-2 text-[#4B433D]">
                      {g.dietaryPreferences || 'None'}
                    </td>
                    <td className="py-3 px-4 caption-4">
                      <span
                        className={
                          g.attendanceStatus === 'Checked in'
                            ? 'text-[#1e4d38]'
                            : g.attendanceStatus === 'No show'
                            ? 'text-[#771f29]'
                            : 'text-[#6B5E52]'
                        }
                      >
                        {g.attendanceStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 no-print">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => toggleCheckIn(g)}
                          className="btn-ghost min-h-[34px] px-2 button-xsm"
                          title={g.attendanceStatus === 'Checked in' ? 'Undo check in' : 'Check in guest'}
                        >
                          <CheckCircle size={16} />
                          <span>{g.attendanceStatus === 'Checked in' ? 'Undo' : 'Check in'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(g)}
                          className="btn-ghost min-h-[34px] px-2"
                          aria-label={`Edit ${g.name}`}
                        >
                          <PencilSimple size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(g)}
                          className="btn-ghost min-h-[34px] px-2 text-[#771f29]"
                          aria-label={`Remove ${g.name}`}
                        >
                          <Trash size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="p-4 flex items-center justify-between gap-4 no-print" style={{ boxShadow: 'inset 0 1px 0 #ECE0CF' }}>
              <span className="caption-2 text-[#6B5E52] tabular-nums">
                Page {page} of {totalPages} ({filtered.length} guests)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn-secondary min-h-[34px] button-xsm"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="btn-secondary min-h-[34px] button-xsm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Guest Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Edit guest record' : 'Add guest'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Event" required>
              <select
                className="es-input"
                value={form.eventId}
                onChange={(e) => setForm({ ...form, eventId: e.target.value })}
              >
                {events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Full name" required>
              <input
                type="text"
                className="es-input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="Email">
              <input
                type="email"
                className="es-input"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Field>
            <Field label="Phone">
              <input
                type="text"
                className="es-input"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Field>
            <Field label="Organization">
              <input
                type="text"
                className="es-input"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
              />
            </Field>
            <Field label="Guest category">
              <select
                className="es-input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as GuestCategory })}
              >
                {GUEST_CATS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Invitation status">
              <select
                className="es-input"
                value={form.invitationStatus}
                onChange={(e) =>
                  setForm({ ...form, invitationStatus: e.target.value as InvitationStatus })
                }
              >
                {INVITE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="RSVP status">
              <select
                className="es-input"
                value={form.rsvpStatus}
                onChange={(e) => setForm({ ...form, rsvpStatus: e.target.value as RsvpStatus })}
              >
                {RSVP_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Dietary preferences">
              <input
                type="text"
                className="es-input"
                value={form.dietaryPreferences}
                onChange={(e) => setForm({ ...form, dietaryPreferences: e.target.value })}
              />
            </Field>
            <Field label="Attendance status">
              <select
                className="es-input"
                value={form.attendanceStatus}
                onChange={(e) =>
                  setForm({ ...form, attendanceStatus: e.target.value as AttendanceStatus })
                }
              >
                {ATTENDANCE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <label className="flex items-center gap-2 body-6 text-[#252322]">
            <input
              type="checkbox"
              checked={form.plusOne}
              onChange={(e) => setForm({ ...form, plusOne: e.target.checked })}
            />
            Includes plus one guest
          </label>

          {form.plusOne && (
            <Field label="Plus one name">
              <input
                type="text"
                className="es-input"
                value={form.plusOneName}
                onChange={(e) => setForm({ ...form, plusOneName: e.target.value })}
              />
            </Field>
          )}

          <Field label="Special requirements">
            <input
              type="text"
              className="es-input"
              value={form.specialRequirements}
              onChange={(e) => setForm({ ...form, specialRequirements: e.target.value })}
              placeholder="Accessibility seating, valet pass, AV check"
            />
          </Field>

          <Field label="Notes">
            <textarea
              rows={2}
              className="es-input"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </Field>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save guest' : 'Add guest'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Guest Detail Modal */}
      <Modal
        open={detailGuest !== null}
        title={detailGuest?.name ?? ''}
        subtitle={detailGuest ? `${detailGuest.category} · ${eventNameMap.get(detailGuest.eventId) ?? ''}` : ''}
        onClose={() => setDetailGuest(null)}
        maxWidth="max-w-lg"
      >
        {detailGuest && (
          <div className="flex flex-col gap-3 caption-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-[#6B5E52]">Email</p>
                <p className="body-5 text-[#252322]">{detailGuest.email || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Phone</p>
                <p className="body-5 text-[#252322]">{detailGuest.phone || 'Not provided'}</p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Invitation</p>
                <p className="body-5 text-[#252322]">{detailGuest.invitationStatus}</p>
              </div>
              <div>
                <p className="text-[#6B5E52]">RSVP</p>
                <p className="body-5 text-[#252322]">{detailGuest.rsvpStatus}</p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Seating assignment</p>
                <p className="body-5 text-[#252322]">
                  {detailGuest.assignedTable?.tableName ?? 'Unassigned'}
                </p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Attendance</p>
                <p className="body-5 text-[#252322]">{detailGuest.attendanceStatus}</p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Dietary</p>
                <p className="body-5 text-[#252322]">{detailGuest.dietaryPreferences || 'None'}</p>
              </div>
              <div>
                <p className="text-[#6B5E52]">Plus one</p>
                <p className="body-5 text-[#252322]">
                  {detailGuest.plusOne ? detailGuest.plusOneName || 'Confirmed' : 'No'}
                </p>
              </div>
            </div>
            {detailGuest.specialRequirements && (
              <div className="pt-2">
                <p className="text-[#6B5E52]">Special requirements</p>
                <p className="body-6 text-[#252322]">{detailGuest.specialRequirements}</p>
              </div>
            )}
            {detailGuest.checkInTime && (
              <p className="caption-5 text-[#6B5E52] tabular-nums">
                Checked in at {detailGuest.checkInTime.replace('T', ' ').slice(0, 16)}
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        title="Import guests from CSV"
        subtitle="Include a header row containing at least name. Optional columns: email, phone, company, category, rsvp, dietary."
        onClose={() => setImportOpen(false)}
      >
        <form onSubmit={handleImportCsv} className="flex flex-col gap-4">
          <Field label="Target event" required>
            <select
              className="es-input"
              value={importEventId}
              onChange={(e) => setImportEventId(e.target.value)}
            >
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="CSV content" required>
            <textarea
              rows={6}
              className="es-input font-mono caption-2"
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setImportOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Import rows
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Remove guest"
        description={`Removing ${deleteTarget?.name} will also clear any linked seating assignment for this event.`}
        confirmLabel="Remove guest"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
