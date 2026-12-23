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
