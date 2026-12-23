import React, { useState } from 'react';
import {
  Bell,
  CalendarBlank,
  ChartBar,
  CheckSquare,
  Clock,
  ClockCounterClockwise,
  CurrencyDollar,
  Gear,
  GridFour,
  List,
  Question,
  SignOut,
  SquaresFour,
  Storefront,
  UserCircle,
  Users,
  X,
} from '@phosphor-icons/react';
import { AppRoute, SafeUser } from '../types';

interface NavEntry {
  route: AppRoute;
  label: string;
  group: 'studio' | 'account';
  icon: React.ComponentType<{ size?: number; weight?: 'regular' | 'fill' }>;
}

const NAV_ITEMS: NavEntry[] = [
  { route: 'dashboard', label: 'Dashboard', group: 'studio', icon: SquaresFour },
  { route: 'events', label: 'Events', group: 'studio', icon: CalendarBlank },
  { route: 'guests', label: 'Guests', group: 'studio', icon: Users },
  { route: 'seating', label: 'Seating', group: 'studio', icon: GridFour },
  { route: 'vendors', label: 'Vendors', group: 'studio', icon: Storefront },
  { route: 'budgets', label: 'Budget', group: 'studio', icon: CurrencyDollar },
  { route: 'schedules', label: 'Schedule', group: 'studio', icon: Clock },
  { route: 'tasks', label: 'Tasks', group: 'studio', icon: CheckSquare },
  { route: 'reports', label: 'Reports', group: 'studio', icon: ChartBar },
  { route: 'notifications', label: 'Notifications', group: 'account', icon: Bell },
  { route: 'activity', label: 'Activity', group: 'account', icon: ClockCounterClockwise },
  { route: 'profile', label: 'Profile', group: 'account', icon: UserCircle },
  { route: 'settings', label: 'Settings', group: 'account', icon: Gear },
  { route: 'help', label: 'Help', group: 'account', icon: Question },
];

export const ROUTE_TITLES: Record<AppRoute, string> = {
  landing: 'EventSphere',
  login: 'Sign in',
  register: 'Create account',
  dashboard: 'Dashboard',
  events: 'Event Planner',
  guests: 'Guest Management',
  seating: 'Seating Planner',
  vendors: 'Vendor Management',
  budgets: 'Budget Management',
  schedules: 'Schedule & Agenda',
  tasks: 'Task Management',
  reports: 'Reports & Analytics',
  settings: 'Settings & Preferences',
  profile: 'User Profile',
  notifications: 'Notification Center',
  activity: 'Activity History',
  help: 'Help & Documentation',
  'not-found': 'Page Not Found',
};

export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
      <svg
        width="26"
        height="26"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill={light ? '#F4EBDD' : '#572B35'} />
        <circle
          cx="16"
          cy="16"
          r="7.5"
          stroke={light ? '#572B35' : '#F4EBDD'}
          strokeWidth="2"
        />
        <circle cx="16" cy="16" r="2.5" fill="#A94D58" />
      </svg>
      <span className={`title-2 font-semibold ${light ? 'text-[#F4EBDD]' : 'text-[#252322]'}`}>
        EventSphere
      </span>
    </span>
  );
}

export function AppShell({
  route,
  user,
  unreadNotifications,
  studioName,
  onNavigate,
  onLogout,
  children,
}: {
  route: AppRoute;
  user: SafeUser;
