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
  unreadNotifications: number;
  studioName: string;
  onNavigate: (r: AppRoute) => void;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const studioLinks = NAV_ITEMS.filter((i) => i.group === 'studio');
  const accountLinks = NAV_ITEMS.filter((i) => i.group === 'account');

  const handleSelect = (r: AppRoute) => {
    setDrawerOpen(false);
    onNavigate(r);
  };

  const SidebarContent = (
    <div className="h-full flex flex-col gap-6 p-4 bg-[#FFFFFF] border border-[#E3D3BD] rounded-2xl">
      <div className="flex items-center justify-between gap-2 px-2 pt-1">
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="text-left focus-visible:outline-2"
        >
          <BrandMark />
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden btn-ghost min-h-[36px] p-2"
          aria-label="Close navigation menu"
        >
          <X size={18} />
        </button>
      </div>

      <div className="es-divider" />

      <nav aria-label="Studio modules" className="flex-1 overflow-y-auto flex flex-col gap-6 pr-1">
        <div className="flex flex-col gap-1">
          <p className="caption-4 text-[#6B5E52] px-3 pb-1">Workspace</p>
          {studioLinks.map((item) => {
            const Icon = item.icon;
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleSelect(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors duration-300 whitespace-nowrap ${
                  active
                    ? 'bg-[#572B35] text-[#FFFFFF]'
                    : 'text-[#4B433D] hover:bg-[#F4EBDD] hover:text-[#252322]'
                }`}
              >
                <Icon size={18} weight={active ? 'fill' : 'regular'} />
                <span className="title-4">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="es-divider" />

        <div className="flex flex-col gap-1">
          <p className="caption-4 text-[#6B5E52] px-3 pb-1">Studio</p>
          {accountLinks.map((item) => {
            const Icon = item.icon;
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleSelect(item.route)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left transition-colors duration-300 whitespace-nowrap ${
                  active
                    ? 'bg-[#572B35] text-[#FFFFFF]'
                    : 'text-[#4B433D] hover:bg-[#F4EBDD] hover:text-[#252322]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon size={18} weight={active ? 'fill' : 'regular'} />
                  <span className="title-4">{item.label}</span>
                </span>
                {item.route === 'notifications' && unreadNotifications > 0 && (
                  <span
                    className={`caption-3 tabular-nums ${
                      active ? 'text-[#F4EBDD]' : 'text-[#A94D58]'
                    }`}
                  >
                    {unreadNotifications}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="es-divider" />

      <div className="flex flex-col gap-3 px-1">
        <div className="flex items-center gap-3 min-w-0 px-1">
          <div className="w-9 h-9 rounded-lg bg-[#572B35] text-[#F4EBDD] flex items-center justify-center title-4 shrink-0">
            {user.name
              .split(' ')
              .map((w) => w[0])
              .slice(0, 2)
              .join('')
              .toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="body-4 text-[#252322] truncate">{user.name}</p>
            <p className="caption-5 text-[#6B5E52] truncate">{user.role || studioName}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="btn-secondary w-full justify-center"
        >
          <SignOut size={16} />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4EBDD] text-[#252322] flex">
      <a href="#workspace-main" className="skip-link">
        Skip to content
      </a>

      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 p-4 sticky top-0 h-screen no-print">
        {SidebarContent}
      </aside>

      {/* Mobile full height drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex no-print"
          style={{ backgroundColor: 'rgba(37, 35, 34, 0.42)', backdropFilter: 'blur(4px)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="w-72 max-w-[85vw] h-full p-3">{SidebarContent}</div>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex-1 min-w-0 flex flex-col p-4 lg:pl-0 gap-4">
        <header className="es-surface px-4 py-3 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden btn-secondary min-h-[40px] px-2.5"
              aria-label="Open navigation menu"
            >
              <List size={18} />
            </button>
            <div className="min-w-0">
              <nav aria-label="Breadcrumb" className="flex items-center gap-2 caption-4 text-[#6B5E52]">
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="hover:text-[#572B35] whitespace-nowrap"
                >
                  {studioName}
                </button>
                <span aria-hidden="true">/</span>
                <span className="text-[#252322] truncate">{ROUTE_TITLES[route]}</span>
              </nav>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('notifications')}
              className="btn-secondary min-h-[40px] px-3 relative"
              aria-label="Open notifications"
            >
              <Bell size={18} />
              <span className="hidden sm:inline">Alerts</span>
              {unreadNotifications > 0 && (
                <span className="caption-3 text-[#A94D58] tabular-nums">{unreadNotifications}</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="btn-primary min-h-[40px]"
            >
              <span>New event</span>
            </button>
          </div>
        </header>

        <main id="workspace-main" className="flex-1 min-w-0 pb-8 print-full">
          {children}
        </main>
      </div>
    </div>
  );
}
