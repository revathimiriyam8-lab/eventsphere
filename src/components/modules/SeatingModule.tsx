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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="heading-4 text-[#252322]">Seating Planner</h1>
          <p className="body-6 text-[#6B5E52] mt-1">
            Organize room areas, interactive table shapes, and guest seat assignments with capacity safeguards.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="es-input w-auto min-w-[220px]"
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            aria-label="Select event"
          >
            {events.map((evt) => (
              <option key={evt.id} value={evt.id}>
                {evt.name}
              </option>
            ))}
          </select>
          <button type="button" className="btn-secondary" onClick={() => setAreaModal(true)}>
            <Plus size={16} />
            <span>Add area</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              if (!data?.areas.length) {
                notify('info', 'Create a seating area before adding tables.');
                setAreaModal(true);
                return;
              }
              setTableForm((prev) => ({ ...prev, areaId: prev.areaId || data.areas[0].id }));
              setTableModal(true);
            }}
          >
            <Plus size={16} />
            <span>Add table</span>
          </button>
        </div>
      </div>

      {/* Capacity Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="es-surface p-4">
          <p className="caption-4 text-[#6B5E52]">Total seats</p>
          <p className="heading-4 text-[#252322] tabular-nums mt-1">{totalSeats}</p>
        </div>
        <div className="es-surface p-4">
          <p className="caption-4 text-[#6B5E52]">Seated guests</p>
          <p className="heading-4 text-[#572B35] tabular-nums mt-1">{occupiedSeats}</p>
        </div>
        <div className="es-surface p-4">
          <p className="caption-4 text-[#6B5E52]">Available seats</p>
          <p className="heading-4 text-[#2d6a4f] tabular-nums mt-1">{availableSeats}</p>
        </div>
        <div className="es-surface p-4">
          <p className="caption-4 text-[#6B5E52]">Unassigned guests</p>
          <p className="heading-4 text-[#A94D58] tabular-nums mt-1">
            {data?.unassignedGuests.length ?? 0}
          </p>
        </div>
      </div>

      {data && data.duplicateGuestIds.length > 0 && (
        <div
          className="rounded-xl p-4 border flex items-center gap-3"
          style={{ backgroundColor: 'var(--surface-warning-subtle)', borderColor: 'var(--border-warning)' }}
        >
          <WarningCircle size={20} className="text-[#78500d]" />
          <p className="body-6 text-[#78500d]">
            Duplicate seating detected for {data.duplicateGuestIds.length} guest record(s). Move or unseat duplicate entries.
          </p>
        </div>
      )}

      {error && <ErrorBanner message={error} onRetry={loadSeating} />}

      {loading || !data ? (
        <div className="es-surface p-6">
          <SkeletonRows rows={6} />
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Interactive Visual Floor Chart */}
          <div className="xl:col-span-2 flex flex-col gap-6">
            {data.areas.length === 0 ? (
              <EmptyState
                icon={<GridFour size={24} />}
                title="No seating areas configured"
                description="Create a room area such as Main Hall or Terrace, then place round, oval, or banquet tables."
                actionLabel="Add area"
                onAction={() => setAreaModal(true)}
              />
            ) : (
              data.areas.map((area) => {
                const areaTables = data.tables.filter((t) => t.areaId === area.id);
                return (
                  <section key={area.id} className="es-surface p-6 flex flex-col gap-4">
                    <div>
                      <h2 className="title-1 text-[#252322]">{area.name}</h2>
                      {area.description && (
                        <p className="caption-2 text-[#6B5E52] mt-0.5">{area.description}</p>
                      )}
                    </div>
                    <div className="es-divider" />
                    {areaTables.length === 0 ? (
                      <p className="body-6 text-[#6B5E52]">No tables placed in this area yet.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {areaTables.map((table) => {
                          const isSelected = table.id === activeTableId;
                          const isFull = table.guestIds.length >= table.capacity;
                          const seatRatio = table.capacity > 0 ? (table.guestIds.length / table.capacity) * 100 : 0;
                          const radiusClass =
                            table.shape === 'Round'
                              ? 'rounded-full w-20 h-20'
                              : table.shape === 'Oval'
                              ? 'rounded-full w-28 h-16'
                              : table.shape === 'Banquet'
                              ? 'rounded-lg w-28 h-12'
                              : 'rounded-lg w-24 h-16';

                          return (
                            <div
                              key={table.id}
                              onClick={() => setActiveTableId(table.id)}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') setActiveTableId(table.id);
                              }}
                              className={`p-4 rounded-xl border transition-colors cursor-pointer flex flex-col gap-3 ${
                                isSelected
                                  ? 'bg-[#FBF6F7] border-[#572B35]'
                                  : 'bg-[#FCF9F4] border-[#ECE0CF] hover:border-[#D1BDA2]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <h3 className="title-3 text-[#252322]">{table.name}</h3>
                                  <p className="caption-5 text-[#6B5E52] tabular-nums">
                                    {table.shape} · {table.guestIds.length} / {table.capacity} seats{' '}
                                    {isFull ? '· Full' : `· ${table.capacity - table.guestIds.length} open`}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteTable(table.id);
                                  }}
                                  className="btn-ghost min-h-[32px] p-1.5 text-[#771f29]"
                                  aria-label={`Delete ${table.name}`}
                                >
                                  <Trash size={14} />
                                </button>
                              </div>

                              {/* Visual table diagram */}
                              <div className="flex items-center justify-center py-3 bg-[#FFFFFF] rounded-lg border border-[#ECE0CF]">
                                <div
                                  className={`${radiusClass} border-2 flex flex-col items-center justify-center`}
                                  style={{
                                    borderColor: isFull ? '#A94D58' : '#572B35',
                                    backgroundColor: isSelected ? '#F3E6E9' : '#F4EBDD',
                                  }}
                                >
                                  <span className="caption-3 text-[#252322] tabular-nums">
                                    {table.guestIds.length}/{table.capacity}
                                  </span>
                                  <span className="caption-5 text-[#6B5E52]">{table.shape}</span>
                                </div>
                              </div>

                              <div className="w-full h-1.5 rounded-full bg-[#ECE0CF] overflow-hidden">
                                <div
                                  className="h-full"
                                  style={{
                                    width: `${Math.min(100, seatRatio)}%`,
                                    backgroundColor: isFull ? '#A94D58' : '#572B35',
                                  }}
                                />
                              </div>

                              {/* Seated guests */}
                              <div className="flex flex-col gap-1.5">
                                {table.guestIds.length === 0 ? (
                                  <p className="caption-5 text-[#6B5E52]">
                                    No guests assigned. Click Assign from the right panel.
                                  </p>
                                ) : (
                                  table.guestIds.map((gid) => {
                                    const g = guestMap.get(gid);
                                    if (!g) return null;
                                    return (
                                      <div
                                        key={gid}
                                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-[#ECE0CF]"
                                      >
                                        <span className="caption-2 text-[#252322] truncate">{g.name}</span>
                                        <div className="flex items-center gap-1 shrink-0">
                                          <select
                                            className="caption-5 bg-transparent border border-[#E3D3BD] rounded px-1 py-0.5 text-[#4B433D]"
                                            value=""
                                            onClick={(e) => e.stopPropagation()}
                                            onChange={(e) => moveGuest(gid, e.target.value)}
                                            aria-label={`Move ${g.name} to another table`}
                                          >
                                            <option value="">Move...</option>
                                            {data.tables
                                              .filter((other) => other.id !== table.id)
                                              .map((other) => (
                                                <option key={other.id} value={other.id}>
                                                  {other.name}
                                                </option>
                                              ))}
                                          </select>
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              removeGuest(table.id, gid);
                                            }}
                                            className="p-1 text-[#771f29] hover:bg-[#FAECEE] rounded"
                                            aria-label={`Unseat ${g.name}`}
                                          >
                                            <UserMinus size={14} />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })
            )}
          </div>

          {/* Unassigned Guests Panel */}
          <aside className="es-surface p-6 flex flex-col gap-4 h-fit sticky top-6">
            <div>
              <h2 className="title-1 text-[#252322]">Unassigned guests</h2>
              <p className="caption-2 text-[#6B5E52] mt-0.5">
                {activeTableId
                  ? `Assigning to ${data.tables.find((t) => t.id === activeTableId)?.name ?? 'selected table'}`
                  : 'Select a table on the chart first.'}
              </p>
            </div>
            <div className="relative">
              <MagnifyingGlass size={16} className="absolute left-3 top-3 text-[#6B5E52]" />
              <input
                type="search"
                className="es-input pl-9"
                placeholder="Search unassigned guests"
                value={guestSearch}
                onChange={(e) => setGuestSearch(e.target.value)}
              />
            </div>
            <div className="es-divider" />
            {filteredUnassigned.length === 0 ? (
              <p className="body-6 text-[#6B5E52]">Every matching guest has been seated.</p>
            ) : (
              <div className="flex flex-col gap-2 max-h-[520px] overflow-y-auto pr-1">
                {filteredUnassigned.map((g) => (
                  <div
                    key={g.id}
                    className="p-3 rounded-lg bg-[#FCF9F4] border border-[#ECE0CF] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="body-5 text-[#252322] truncate">{g.name}</p>
                      <p className="caption-5 text-[#6B5E52] truncate">
                        {g.category} · {g.rsvpStatus}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-secondary min-h-[34px] px-2.5 button-xsm shrink-0"
                      onClick={() => assignGuest(g.id, activeTableId)}
                      disabled={!activeTableId}
                    >
                      Assign
                    </button>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Add Area Modal */}
      <Modal open={areaModal} title="Add seating area" onClose={() => setAreaModal(false)} maxWidth="max-w-md">
        <form onSubmit={handleAddArea} className="flex flex-col gap-4">
          <Field label="Area name" required>
            <input
              type="text"
              className="es-input"
              value={areaName}
              onChange={(e) => setAreaName(e.target.value)}
              placeholder="Garden Courtyard"
            />
          </Field>
          <Field label="Description">
            <input
              type="text"
              className="es-input"
              value={areaDesc}
              onChange={(e) => setAreaDesc(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setAreaModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save area
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Table Modal */}
      <Modal open={tableModal} title="Add seating table" onClose={() => setTableModal(false)} maxWidth="max-w-md">
        <form onSubmit={handleAddTable} className="flex flex-col gap-4">
          <Field label="Area" required>
            <select
              className="es-input"
              value={tableForm.areaId}
              onChange={(e) => setTableForm({ ...tableForm, areaId: e.target.value })}
            >
              {(data?.areas ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Table name" required>
            <input
              type="text"
              className="es-input"
              value={tableForm.name}
              onChange={(e) => setTableForm({ ...tableForm, name: e.target.value })}
              placeholder="Table 04 · Terrace"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Shape">
              <select
                className="es-input"
                value={tableForm.shape}
                onChange={(e) => setTableForm({ ...tableForm, shape: e.target.value as TableShape })}
              >
                {SHAPES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Seat capacity">
              <input
                type="number"
                min={1}
                max={40}
                className="es-input tabular-nums"
                value={tableForm.capacity}
                onChange={(e) => setTableForm({ ...tableForm, capacity: Number(e.target.value) })}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setTableModal(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Add table
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
