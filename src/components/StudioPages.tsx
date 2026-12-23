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
