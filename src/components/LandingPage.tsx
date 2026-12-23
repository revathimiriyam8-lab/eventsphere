import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarBlank,
  CaretDown,
  ChartBar,
  CheckSquare,
  Clock,
  CurrencyDollar,
  GridFour,
  List,
  ShieldCheck,
  SquaresFour,
  Storefront,
  Users,
  X,
} from '@phosphor-icons/react';
import { AppRoute } from '../types';
import { BrandMark } from './AppShell';
import { EventCoverImage, Modal } from './ui/Primitives';

const HERO_IMG = '/src/assets/images/hero_gala_ballroom_1797917346976.jpg';
const CATEGORY_CARDS = [
  {
    name: 'Wedding',
    detail: 'Ceremony timelines, family seating blocks, floral retainers, and shuttle logistics.',
    image: '/src/assets/images/category_wedding_1797917346927.jpg',
  },
  {
    name: 'Conference',
    detail: 'Multi session schedules, speaker decks, overlap detection, and press check in.',
    image: '/src/assets/images/category_conference_1797917347342.jpg',
  },
  {
    name: 'Exhibition',
    detail: 'Opening night guest lists, catalog budgets, plinth vendors, and attendance logs.',
    image: '/src/assets/images/category_exhibition_1797917345023.jpg',
  },
  {
    name: 'Corporate',
    detail: 'Executive salon dinners, partner tables, underwriting totals, and approval tasks.',
    image: '/src/assets/images/category_corporate_1797917349536.jpg',
  },
  {
    name: 'Concert',
    detail: 'Recital schedules, acoustic load in windows, ensemble contracts, and seat counts.',
    image: '/src/assets/images/category_concert_1797917348844.jpg',
  },
];

const EXTRA_CATEGORIES = [
  { name: 'Birthday', note: 'Milestone dinners, private dining rooms, dietary notes, and gift vendor tracking.' },
  { name: 'Workshop', note: 'Small group capacity caps, material expense categories, and run of show sheets.' },
  { name: 'Other', note: 'Community gatherings, fundraisers, and seasonal pop up programs tailored freely.' },
];

const FEATURES = [
  {
    num: '01',
    title: 'Event Dashboard',
    body: 'Track upcoming gatherings, guest RSVP totals, spent budgets, pending balances, and urgent deadlines calculated straight from your saved records.',
    icon: SquaresFour,
    span: 'lg:col-span-2',
  },
  {
    num: '02',
    title: 'Event Planner',
    body: 'Manage full event profiles, cover imagery, venue capacities, status changes, calendar views, duplication, and clean deletion.',
    icon: CalendarBlank,
    span: 'lg:col-span-1',
  },
  {
    num: '03',
    title: 'Guest Management',
    body: 'Maintain invitation states, RSVP answers, plus one names, dietary notes, check in timestamps, CSV imports, and printable lists.',
    icon: Users,
    span: 'lg:col-span-1',
  },
  {
    num: '04',
    title: 'Seating Planner',
    body: 'Group tables by room area, choose round or banquet shapes, seat guests visually, and block duplicate or over capacity entries.',
    icon: GridFour,
    span: 'lg:col-span-2',
  },
  {
    num: '05',
    title: 'Vendor Management',
    body: 'Track supplier contracts, ratings, contact details, attached events, and payment milestones that sync directly into your budget ledger.',
    icon: Storefront,
    span: 'lg:col-span-1',
  },
  {
    num: '06',
    title: 'Budget Management',
    body: 'Set spending limits per category, record expenses and partial settlements with exact cent math, and review remaining balances clearly.',
    icon: CurrencyDollar,
    span: 'lg:col-span-1',
  },
  {
    num: '07',
    title: 'Schedule & Agenda',
    body: 'Arrange sessions chronologically, assign speakers and rooms, spot overlapping time blocks immediately, and print clean run sheets.',
    icon: Clock,
    span: 'lg:col-span-1',
  },
  {
    num: '08',
    title: 'Task Management',
    body: 'Coordinate production work across Kanban columns or sorted tables with priorities, checklists, due dates, and overdue reminders.',
    icon: CheckSquare,
    span: 'lg:col-span-1',
  },
  {
    num: '09',
    title: 'Reports & Analytics',
    body: 'Compare events with live charts grounded in stored JSON data, then export formatted CSV spreadsheets or local PDF summaries.',
    icon: ChartBar,
    span: 'lg:col-span-2',
  },
];

const FAQS = [
  {
    q: 'Does EventSphere require an external database or cloud account?',
    a: 'No. Every event, guest, table assignment, vendor payment, expense, session, task, and preference is written locally to structured JSON files inside your data folder with atomic writes and file locking.',
  },
  {
    q: 'Do all nine modules share the same live event records?',
    a: 'Yes. Creating an event makes it selectable across guests, seating, budgets, schedules, tasks, and reports immediately. Vendor payments also record matching expenses so dashboard totals stay exact.',
  },
  {
    q: 'How does EventSphere prevent mistakes with seating capacity?',
    a: 'The seating planner verifies every assignment before saving. It blocks placing the same guest at two tables within one event and prevents exceeding the configured seat count on any table.',
  },
  {
    q: 'Are monetary calculations rounded accurately without floating point errors?',
    a: 'Yes. All budget allocations, expenses, vendor balances, and report totals run through exact integer cent arithmetic, matching decimal ledger precision.',
  },
  {
    q: 'Can I import guest lists and export printable reports or PDFs?',
    a: 'Yes. You can import guests via CSV, download filtered guest and expense CSV files, print clean formatted agendas and guest lists directly from the browser, and export local binary PDF analytics reports.',
  },
  {
    q: 'What happens when an event is deleted?',
    a: 'EventSphere asks for confirmation and clearly explains the record policy before removing the event together with its associated guests, seating tables, budget categories, expenses, schedules, and tasks so no orphaned entries remain.',
  },
  {
    q: 'Is local authentication intended for public internet production?',
    a: 'No. Local studio registration, salted scrypt password hashing, and session cookies are built for private local workspace demonstrations rather than enterprise multi tenant production hosting.',
  },
  {
    q: 'Can I restore the initial sample events after testing edits?',
    a: 'Yes. Inside Settings and Preferences, the reset control restores all demonstration JSON records cleanly while keeping your studio account accessible.',
  },
];

function RevealSection({
  children,
  className = '',
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id={id}
      ref={ref}
      className={`${visible ? 'reveal-visible' : 'reveal-hidden'} ${className}`}
    >
      {children}
    </section>
  );
}

function TaglineReveal() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lines = [
    'Every seat, supplier, and deadline',
    'held together in one calm studio',
    'with zero spreadsheets left drifting.',
  ];
  const allWords = lines.flatMap((line, lineIdx) =>
    line.split(' ').map((word, wordIdx) => ({ word, lineIdx, wordIdx }))
  );
  const [activeCount, setActiveCount] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setActiveCount(allWords.length);
      return;
    }
    let ticking = false;
    const update = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const start = vh * 0.85;
      const end = vh * 0.25;
      const progress = Math.min(1, Math.max(0, (start - rect.top) / (start - end)));
      setActiveCount(Math.round(progress * allWords.length));
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [allWords.length]);

  let globalIndex = 0;

  return (
    <section className="py-24 px-6">
      <div ref={containerRef} className="max-w-[680px] mx-auto text-center">
        <h2 className="heading-2">
          {lines.map((line, lIdx) => (
            <span key={lIdx} className="block">
              {line.split(' ').map((word, wIdx) => {
                const idx = globalIndex++;
                const isLit = idx < activeCount;
                return (
                  <span
                    key={`${lIdx}-${wIdx}`}
                    className="inline-block mr-[0.28em] transition-opacity duration-500"
                    style={{
                      color: '#252322',
                      opacity: isLit ? 1 : 0.26,
                      transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    {word}
                  </span>
                );
              })}
            </span>
          ))}
        </h2>
      </div>
    </section>
  );
}

export function LandingPage({
  isAuthenticated,
  onNavigate,
}: {
  isAuthenticated: boolean;
  onNavigate: (r: AppRoute) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);

  const navLinks = [
    { href: '#features', label: 'Features' },
    { href: '#process', label: 'Process' },
    { href: '#categories', label: 'Categories' },
    { href: '#faq', label: 'FAQ' },
  ];

  const primaryAction = () => onNavigate(isAuthenticated ? 'dashboard' : 'register');
  const primaryLabel = isAuthenticated ? 'Open workspace' : 'Get started';

  return (
    <div className="min-h-screen bg-[#F4EBDD] text-[#252322]">
      <a href="#landing-main" className="skip-link">
        Skip to content
      </a>

      {/* Floating centered navigation bar (B7) */}
