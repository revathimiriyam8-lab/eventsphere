import React, { useCallback, useEffect, useState } from 'react';
import { AppRoute, AppSettings, SafeUser } from './types';
import { apiFetch } from './lib/api';
import { AppShell, BrandMark } from './components/AppShell';
import { LandingPage } from './components/LandingPage';
import { AuthPage } from './components/AuthPages';
import { ToastItem, ToastStack } from './components/ui/Primitives';
import { DashboardModule } from './components/modules/DashboardModule';
import { EventsModule } from './components/modules/EventsModule';
import { GuestsModule } from './components/modules/GuestsModule';
import { SeatingModule } from './components/modules/SeatingModule';
import { VendorsModule } from './components/modules/VendorsModule';
import { BudgetsModule } from './components/modules/BudgetsModule';
import { SchedulesModule } from './components/modules/SchedulesModule';
import { TasksModule } from './components/modules/TasksModule';
import { ReportsModule } from './components/modules/ReportsModule';
import {
  ActivityPage,
  HelpPage,
  NotificationsPage,
  ProfilePage,
  SettingsPage,
} from './components/StudioPages';

const DEFAULT_SETTINGS: AppSettings = {
  currency: 'USD',
  dateFormat: 'MMM d, yyyy',
  studioName: 'EventSphere Atelier',
  defaultEventCapacity: 120,
  sessionTimeoutHours: 24,
  notificationsEnabled: true,
  emailDigestEnabled: false,
  autoCheckInAlert: true,
  dismissedNotificationIds: [],
};

const VALID_ROUTES: Record<string, AppRoute> = {
  '': 'landing',
  '/': 'landing',
  '/login': 'login',
  '/register': 'register',
  '/dashboard': 'dashboard',
  '/events': 'events',
  '/guests': 'guests',
  '/seating': 'seating',
  '/vendors': 'vendors',
  '/budgets': 'budgets',
  '/schedules': 'schedules',
  '/tasks': 'tasks',
  '/reports': 'reports',
  '/settings': 'settings',
  '/profile': 'profile',
  '/notifications': 'notifications',
  '/activity': 'activity',
  '/help': 'help',
};

const PROTECTED_ROUTES = new Set<AppRoute>([
  'dashboard',
  'events',
  'guests',
  'seating',
  'vendors',
  'budgets',
  'schedules',
  'tasks',
  'reports',
  'settings',
  'profile',
  'notifications',
  'activity',
  'help',
]);

function readRouteFromPath(): AppRoute {
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  return VALID_ROUTES[path] ?? 'not-found';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() => readRouteFromPath());
  const [user, setUser] = useState<SafeUser | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [booting, setBooting] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((tone: ToastItem['tone'], message: string) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    const path = next === 'landing' ? '/' : next === 'not-found' ? '/404' : `/${next}`;
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(readRouteFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    apiFetch<{ user: SafeUser | null; settings: AppSettings }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        if (res.settings) setSettings(res.settings);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setBooting(false);
      });
  }, []);

  // Protect workspace routes — redirect unauthenticated visitors to login
  useEffect(() => {
    if (!booting && !user && PROTECTED_ROUTES.has(route)) {
      navigate('login');
    }
  }, [booting, user, route, navigate]);

  // Keep unread notification badge current when authenticated
  useEffect(() => {
    if (!user) return;
    apiFetch<{ notifications: Array<{ dismissed: boolean }> }>('/api/notifications')
      .then((res) => setUnreadNotifications(res.notifications.filter((n) => !n.dismissed).length))
      .catch(() => {});
  }, [user, route]);

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local state regardless
    }
    setUser(null);
    setUnreadNotifications(0);
    navigate('landing');
    notify('info', 'Signed out of EventSphere.');
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-[#F4EBDD] flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-4">
          <BrandMark />
          <p className="caption-2 text-[#6B5E52]">Preparing studio workspace...</p>
        </div>
      </div>
    );
  }

  let view: React.ReactNode;

  if (route === 'landing') {
    view = <LandingPage isAuthenticated={Boolean(user)} onNavigate={navigate} />;
  } else if (route === 'login' || route === 'register') {
    view = (
      <AuthPage
        mode={route}
        onNavigate={navigate}
        onSuccess={(authedUser, studioSettings) => {
          setUser(authedUser);
          setSettings(studioSettings);
          navigate('dashboard');
          notify('success', `Welcome back, ${authedUser.name}.`);
        }}
      />
    );
  } else if (route === 'not-found') {
    view = (
      <div className="min-h-screen bg-[#F4EBDD] flex items-center justify-center p-6">
        <div className="es-surface p-10 max-w-md w-full text-center flex flex-col items-center gap-4">
          <BrandMark />
          <h1 className="heading-3 text-[#572B35]">404</h1>
          <p className="title-2 text-[#252322]">Page not found</p>
          <p className="body-6 text-[#6B5E52]">
            The studio view you requested does not exist. Return to the overview or landing page.
          </p>
          <button
            type="button"
            className="btn-primary mt-2"
            onClick={() => navigate(user ? 'dashboard' : 'landing')}
          >
            {user ? 'Go to dashboard' : 'Back to home'}
          </button>
        </div>
      </div>
    );
  } else if (user) {
    let moduleContent: React.ReactNode = null;
    switch (route) {
      case 'dashboard':
        moduleContent = (
          <DashboardModule
            settings={settings}
            onNavigate={navigate}
            onUnreadChange={setUnreadNotifications}
          />
        );
        break;
      case 'events':
        moduleContent = <EventsModule settings={settings} notify={notify} />;
        break;
      case 'guests':
        moduleContent = <GuestsModule notify={notify} />;
        break;
      case 'seating':
        moduleContent = <SeatingModule notify={notify} />;
        break;
      case 'vendors':
        moduleContent = <VendorsModule settings={settings} notify={notify} />;
        break;
      case 'budgets':
        moduleContent = <BudgetsModule settings={settings} notify={notify} />;
        break;
      case 'schedules':
        moduleContent = <SchedulesModule settings={settings} notify={notify} />;
        break;
      case 'tasks':
        moduleContent = <TasksModule settings={settings} notify={notify} />;
        break;
      case 'reports':
        moduleContent = <ReportsModule settings={settings} />;
        break;
      case 'profile':
        moduleContent = (
          <ProfilePage user={user} onUserUpdate={setUser} notify={notify} />
        );
        break;
      case 'settings':
        moduleContent = (
          <SettingsPage
            settings={settings}
            onSettingsUpdate={setSettings}
            notify={notify}
          />
        );
        break;
      case 'notifications':
        moduleContent = (
          <NotificationsPage
            onNavigate={navigate}
            onUnreadChange={setUnreadNotifications}
            notify={notify}
          />
        );
        break;
      case 'activity':
        moduleContent = <ActivityPage />;
        break;
      case 'help':
        moduleContent = <HelpPage />;
        break;
    }

    view = (
      <AppShell
        route={route}
        user={user}
        unreadNotifications={unreadNotifications}
        studioName={settings.studioName}
        onNavigate={navigate}
        onLogout={handleLogout}
      >
        {moduleContent}
      </AppShell>
    );
  } else {
    view = <LandingPage isAuthenticated={false} onNavigate={navigate} />;
  }

  return (
    <>
      {view}
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((item) => item.id !== id))}
      />
    </>
  );
}
