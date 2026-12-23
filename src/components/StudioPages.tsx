import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowCounterClockwise,
  Bell,
  Check,
  ClockCounterClockwise,
  Info,
  WarningCircle,
} from '@phosphor-icons/react';
import {
  ActivityLog,
  AppRoute,
  AppSettings,
  NotificationItem,
  SafeUser,
} from '../types';
import { apiFetch } from '../lib/api';
import { ConfirmDialog, EmptyState, Field, SkeletonRows } from './ui/Primitives';

export function ProfilePage({
  user,
  onUserUpdate,
  notify,
}: {
  user: SafeUser;
  onUserUpdate: (u: SafeUser) => void;
  notify: (tone: 'success' | 'error' | 'info', message: string) => void;
}) {
  const [form, setForm] = useState({
    name: user.name,
    role: user.role,
    organization: user.organization,
    phone: user.phone,
  });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [saving, setSaving] = useState(false);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ user: SafeUser }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      onUserUpdate(res.user);
      notify('success', 'Profile details saved.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword.length < 8) {
      notify('error', 'New password must be at least 8 characters.');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      notify('error', 'New password confirmation does not match.');
      return;
    }
    try {
      await apiFetch('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword: pwForm.currentPassword,
          newPassword: pwForm.newPassword,
        }),
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      notify('success', 'Password updated cleanly.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not update password.');
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div>
        <h1 className="heading-4 text-[#252322]">User Profile</h1>
        <p className="body-6 text-[#6B5E52] mt-1">Manage your local producer identity and password.</p>
      </div>

      <form onSubmit={saveProfile} className="es-surface p-6 flex flex-col gap-4">
        <h2 className="title-1 text-[#252322]">Personal details</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Display name" required>
            <input
              type="text"
              className="es-input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <Field label="Email address">
            <input type="email" className="es-input bg-[#FCF9F4]" value={user.email} disabled />
          </Field>
          <Field label="Role">
            <input
              type="text"
              className="es-input"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
            />
          </Field>
          <Field label="Organization">
            <input
              type="text"
              className="es-input"
              value={form.organization}
              onChange={(e) => setForm({ ...form, organization: e.target.value })}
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
        </div>
        <div className="flex justify-end pt-2">
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save profile'}
          </button>
        </div>
      </form>

      <form onSubmit={changePassword} className="es-surface p-6 flex flex-col gap-4">
        <h2 className="title-1 text-[#252322]">Change local password</h2>
        <p className="caption-2 text-[#6B5E52]">
          Local accounts use salted scrypt hashing for demonstration security.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Current password" required>
            <input
              type="password"
              className="es-input"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
            />
          </Field>
          <Field label="New password" required>
            <input
              type="password"
              className="es-input"
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
            />
          </Field>
          <Field label="Confirm password" required>
            <input
              type="password"
              className="es-input"
              value={pwForm.confirmPassword}
              onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
            />
          </Field>
        </div>
        <div className="flex justify-end pt-2">
          <button type="submit" className="btn-secondary">
            Update password
          </button>
        </div>
      </form>
    </div>
  );
}

export function SettingsPage({
  settings,
  onSettingsUpdate,
  notify,
}: {
  settings: AppSettings;
  onSettingsUpdate: (s: AppSettings) => void;
  notify: (tone: 'success' | 'error' | 'info', message: string) => void;
}) {
  const [form, setForm] = useState<AppSettings>(settings);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ settings: AppSettings }>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      onSettingsUpdate(res.settings);
      notify('success', 'Studio preferences saved to data/settings.json.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save settings.');
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await apiFetch('/api/demo/reset', { method: 'POST' });
      const res = await apiFetch<{ settings: AppSettings }>('/api/settings');
      onSettingsUpdate(res.settings);
      setResetOpen(false);
      notify('success', 'Demonstration records restored cleanly.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not reset demo data.');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div>
        <h1 className="heading-4 text-[#252322]">Settings & Preferences</h1>
        <p className="body-6 text-[#6B5E52] mt-1">
          Configure formatting defaults, session timeouts, and local JSON demonstration storage.
        </p>
      </div>

      <form onSubmit={handleSave} className="es-surface p-6 flex flex-col gap-4">
        <h2 className="title-1 text-[#252322]">Application preferences</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Studio name">
            <input
              type="text"
              className="es-input"
              value={form.studioName}
              onChange={(e) => setForm({ ...form, studioName: e.target.value })}
            />
          </Field>
          <Field label="Currency">
            <select
              className="es-input"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
            >
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
              <option value="INR">INR (₹)</option>
              <option value="CAD">CAD ($)</option>
            </select>
          </Field>
          <Field label="Date display format">
            <select
              className="es-input"
              value={form.dateFormat}
              onChange={(e) =>
                setForm({
                  ...form,
                  dateFormat: e.target.value as AppSettings['dateFormat'],
                })
              }
            >
              <option value="MMM d, yyyy">Dec 21, 2026</option>
              <option value="dd/MM/yyyy">21/12/2026</option>
              <option value="yyyy-MM-dd">2026-12-21</option>
            </select>
          </Field>
          <Field label="Default venue capacity">
            <input
              type="number"
              min={10}
              className="es-input tabular-nums"
              value={form.defaultEventCapacity}
              onChange={(e) =>
                setForm({ ...form, defaultEventCapacity: Number(e.target.value) })
              }
            />
          </Field>
          <Field label="Session timeout (hours)">
            <input
              type="number"
              min={1}
              max={168}
              className="es-input tabular-nums"
              value={form.sessionTimeoutHours}
              onChange={(e) =>
                setForm({ ...form, sessionTimeoutHours: Number(e.target.value) })
              }
            />
          </Field>
        </div>

        <div className="flex flex-col gap-2 pt-2">
          <label className="flex items-center gap-2 body-6 text-[#252322]">
            <input
              type="checkbox"
              checked={form.notificationsEnabled}
              onChange={(e) => setForm({ ...form, notificationsEnabled: e.target.checked })}
            />
            Enable overdue task and payment alerts
          </label>
          <label className="flex items-center gap-2 body-6 text-[#252322]">
            <input
              type="checkbox"
              checked={form.autoCheckInAlert}
              onChange={(e) => setForm({ ...form, autoCheckInAlert: e.target.checked })}
            />
            Highlight newly checked in guests inside attendance reports
          </label>
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" className="btn-primary">
            Save preferences
          </button>
        </div>
      </form>

      <div className="es-surface p-6 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="title-1 text-[#252322]">Reset demonstration data</h2>
            <p className="body-6 text-[#6B5E52] mt-1">
              Restore events, guests, seating, vendors, budgets, expenses, schedules, and tasks inside
              local JSON storage back to the curated sample dataset. Your user login remains intact.
            </p>
          </div>
          <button
            type="button"
            className="btn-secondary shrink-0"
            onClick={() => setResetOpen(true)}
          >
            <ArrowCounterClockwise size={16} />
            <span>Reset data</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        title="Restore demonstration records"
        description="Any custom events, guests, expenses, or tasks created during testing will be replaced with the original sample dataset."
        confirmLabel="Restore sample data"
        onConfirm={handleResetDemo}
        onCancel={() => setResetOpen(false)}
        loading={resetting}
      />
    </div>
  );
}

export function NotificationsPage({
  onNavigate,
  onUnreadChange,
  notify,
}: {
  onNavigate: (r: AppRoute) => void;
  onUnreadChange: (count: number) => void;
  notify: (tone: 'success' | 'error' | 'info', message: string) => void;
}) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ notifications: NotificationItem[] }>('/api/notifications');
      setItems(res.notifications);
      onUnreadChange(res.notifications.filter((n) => !n.dismissed).length);
    } finally {
      setLoading(false);
    }
  }, [onUnreadChange]);

  useEffect(() => {
    load();
  }, [load]);

  const dismiss = async (id: string) => {
    await apiFetch(`/api/notifications/${id}/dismiss`, { method: 'POST' });
    notify('info', 'Notification marked as read.');
    await load();
  };

  const active = items.filter((n) => !n.dismissed);

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div>
        <h1 className="heading-4 text-[#252322]">Notification Center</h1>
        <p className="body-6 text-[#6B5E52] mt-1">
          Live operational alerts derived from overdue tasks, unpaid balances, schedule overlaps, and upcoming events.
        </p>
      </div>

      {loading ? (
        <div className="es-surface p-6">
          <SkeletonRows rows={4} />
        </div>
      ) : active.length === 0 ? (
        <EmptyState
          icon={<Bell size={24} />}
          title="All caught up"
          description="No active overdue tasks, schedule overlaps, or urgent payment reminders require attention."
        />
      ) : (
        <div className="flex flex-col gap-3">
          {active.map((n) => {
            const target = n.targetPath.replace('/', '') as AppRoute;
            return (
              <div
                key={n.id}
                className="es-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                  borderColor:
                    n.severity === 'danger'
                      ? 'var(--border-error)'
                      : n.severity === 'warning'
                      ? 'var(--border-warning)'
                      : 'var(--border-primary)',
                }}
              >
                <div className="flex items-start gap-3">
                  {n.severity === 'info' ? (
                    <Info size={20} className="text-[#572B35] shrink-0 mt-0.5" />
                  ) : (
                    <WarningCircle
                      size={20}
                      className={`shrink-0 mt-0.5 ${
                        n.severity === 'danger' ? 'text-[#771f29]' : 'text-[#78500d]'
                      }`}
                    />
                  )}
                  <div>
                    <p className="body-4 text-[#252322]">{n.title}</p>
                    <p className="caption-2 text-[#4B433D] mt-0.5">{n.detail}</p>
                    <p className="caption-5 text-[#8F7B65] mt-1 tabular-nums">
                      {n.category} · {n.date}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    className="btn-secondary min-h-[34px] button-xsm"
                    onClick={() => onNavigate(target)}
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    className="btn-ghost min-h-[34px] button-xsm"
                    onClick={() => dismiss(n.id)}
                  >
                    <Check size={14} />
                    <span>Dismiss</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ActivityPage() {
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ activities: ActivityLog[] }>('/api/activities')
      .then((res) => setActivities(res.activities))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div>
        <h1 className="heading-4 text-[#252322]">Activity History</h1>
        <p className="body-6 text-[#6B5E52] mt-1">
          Audit log of recent changes persisted inside data/activities.json.
        </p>
      </div>

      {loading ? (
        <div className="es-surface p-6">
          <SkeletonRows rows={6} />
        </div>
      ) : activities.length === 0 ? (
        <EmptyState
          icon={<ClockCounterClockwise size={24} />}
          title="No activity logged"
          description="Changes across events, guests, vendors, and tasks will appear here chronologically."
        />
      ) : (
        <div className="es-surface p-6 flex flex-col gap-4">
          {activities.map((a, idx) => (
            <div key={a.id} className="flex flex-col gap-3">
              {idx > 0 && <div className="es-divider" />}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="body-4 text-[#252322]">{a.action}</p>
                  <p className="caption-2 text-[#4B433D] mt-0.5">{a.detail}</p>
                </div>
                <p className="caption-5 text-[#6B5E52] tabular-nums shrink-0">
                  {a.module} · {a.actor} · {a.createdAt.replace('T', ' ').slice(0, 16)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function HelpPage() {
  const sections = [
    {
      title: 'Local JSON Persistence',
      body: 'EventSphere writes all records into readable files inside the data/ directory using atomic temporary file swaps and per file write locks. If any JSON file becomes corrupted, it is automatically backed up and safely regenerated.',
    },
    {
      title: 'Cross Module Integration',
      body: 'All nine modules reference the same event IDs. Deleting an event cascades cleanly across guests, seating tables, budgets, expenses, schedules, and tasks. Recording a vendor payment automatically writes a synchronized expense row inside Budget Management.',
    },
    {
      title: 'Financial Precision & Validation',
      body: 'Every currency total uses exact integer cent arithmetic to eliminate floating point drift. Negative budgets, zero value expenses, and over capacity table assignments are blocked at both interface and server layers.',
    },
    {
      title: 'Demonstration Authentication Notice',
      body: 'Studio registration and login use salted scrypt password hashing with HttpOnly session cookies. It is engineered strictly as local demonstration functionality and is not intended for public multi tenant production deployment.',
    },
    {
      title: 'Printing & Exporting Data',
      body: 'Use Print list in Guests, Print agenda in Schedule, or Export CSV and Export PDF inside Reports & Analytics for offline distribution packets.',
    },
  ];

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div>
        <h1 className="heading-4 text-[#252322]">Help & Documentation</h1>
        <p className="body-6 text-[#6B5E52] mt-1">
          Reference guide for EventSphere workflows, data persistence, and local exports.
        </p>
      </div>
      <div className="flex flex-col gap-4">
        {sections.map((s) => (
          <section key={s.title} className="es-surface p-6 flex flex-col gap-2">
            <h2 className="title-1 text-[#252322]">{s.title}</h2>
            <p className="body-6 text-[#4B433D]">{s.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
