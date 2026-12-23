import React, { useState } from 'react';
import { ArrowLeft, Info } from '@phosphor-icons/react';
import { AppRoute, SafeUser, AppSettings } from '../types';
import { apiFetch } from '../lib/api';
import { BrandMark } from './AppShell';
import { EventCoverImage, Field } from './ui/Primitives';

const AUTH_IMG = '/src/assets/images/category_wedding_1797917346927.jpg';

export function AuthPage({
  mode,
  onNavigate,
  onSuccess,
}: {
  mode: 'login' | 'register';
  onNavigate: (r: AppRoute) => void;
  onSuccess: (user: SafeUser, settings: AppSettings) => void;
}) {
  const [name, setName] = useState('');
  const [organization, setOrganization] = useState('EventSphere Atelier');
  const [email, setEmail] = useState(mode === 'login' ? 'claire@eventsphere.local' : '');
  const [password, setPassword] = useState(mode === 'login' ? 'EventSphere2026' : '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const data = await apiFetch<{ user: SafeUser; settings: AppSettings }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(
          mode === 'login'
            ? { email: email.trim(), password }
            : { name: name.trim(), organization: organization.trim(), email: email.trim(), password }
        ),
      });
      onSuccess(data.user, data.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4EBDD] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl es-surface p-2 grid grid-cols-1 lg:grid-cols-2 gap-2 overflow-hidden">
        {/* Form panel */}
        <div className="p-6 md:p-10 flex flex-col justify-between gap-8">
          <div className="flex items-center justify-between gap-4">
            <button type="button" onClick={() => onNavigate('landing')}>
              <BrandMark />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="btn-ghost"
            >
              <ArrowLeft size={16} />
              <span>Back</span>
            </button>
          </div>
