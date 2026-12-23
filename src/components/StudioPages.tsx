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
