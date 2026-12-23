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

          <div className="flex flex-col gap-6">
            <div>
              <h1 className="heading-4 text-[#252322]">
                {mode === 'login' ? 'Sign in to EventSphere' : 'Create your local studio'}
              </h1>
              <p className="body-6 text-[#6B5E52] mt-2">
                {mode === 'login'
                  ? 'Access your events, guest directory, seating charts, and budgets.'
                  : 'Register a local account stored with salted password hashing inside data/users.json.'}
              </p>
            </div>

            {mode === 'login' && (
              <div className="rounded-xl p-3 bg-[#FCF9F4] border border-[#E3D3BD] flex items-start gap-2.5">
                <Info size={18} className="text-[#572B35] shrink-0 mt-0.5" />
                <div className="caption-2 text-[#4B433D]">
                  Demo studio account prefilled: <strong>claire@eventsphere.local</strong> /{' '}
                  <strong>EventSphere2026</strong>. Local authentication is for demonstration use.
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              {mode === 'register' && (
                <>
                  <Field label="Full name" required>
                    <input
                      type="text"
                      className="es-input"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Claire Beaumont"
                      autoComplete="name"
                    />
                  </Field>
                  <Field label="Studio or organization">
                    <input
                      type="text"
                      className="es-input"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="EventSphere Atelier"
                    />
                  </Field>
                </>
              )}

              <Field label="Email address" required>
                <input
                  type="email"
                  className="es-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@studio.local"
                  autoComplete="email"
                />
              </Field>

              <Field label="Password" required hint="Minimum 8 characters.">
                <input
                  type="password"
                  className="es-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                />
              </Field>

              {error && (
                <div
                  className="p-3 rounded-lg border text-[#771f29] caption-2"
                  style={{
                    backgroundColor: 'var(--surface-error-subtle)',
                    borderColor: 'var(--border-error)',
                  }}
                  role="alert"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="btn-primary w-full min-h-[44px] mt-1"
                disabled={loading}
              >
                {loading
                  ? mode === 'login'
                    ? 'Signing in...'
                    : 'Creating account...'
                  : mode === 'login'
                  ? 'Sign in'
                  : 'Create account'}
              </button>
            </form>
          </div>

          <div className="caption-2 text-[#6B5E52]">
            {mode === 'login' ? (
              <>
                New to EventSphere?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="text-[#572B35] font-semibold hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="text-[#572B35] font-semibold hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>

        {/* Right visual editorial panel */}
        <div className="hidden lg:block relative rounded-xl overflow-hidden min-h-[540px]">
          <EventCoverImage
            src={AUTH_IMG}
            alt="Refined wedding banquet table dressed in ivory linen with deep burgundy dahlias"
            className="w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 flex flex-col justify-end p-8"
            style={{
              background:
                'linear-gradient(180deg, rgba(37,35,34,0) 45%, rgba(37,35,34,0.82) 100%)',
            }}
          >
            <p className="heading-5 text-[#FFFFFF]">
              Calm control from guest list to final invoice.
            </p>
            <p className="caption-2 text-[#F4EBDD] mt-2">
              Stored locally in structured JSON files. Zero external databases required.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
