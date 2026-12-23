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
      <div className="fixed top-4 left-0 right-0 z-40 px-4 flex justify-center pointer-events-none">
        <header
          className="pointer-events-auto w-full max-w-4xl px-4 py-2 rounded-xl border border-[#D1BDA2] flex items-center justify-between gap-6"
          style={{
            backgroundColor: 'rgba(244, 235, 221, 0.84)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <a href="#top" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </a>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="title-4 text-[#4B433D] hover:text-[#572B35] transition-colors duration-300 whitespace-nowrap shrink-0"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-2 shrink-0">
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="btn-ghost"
              >
                Log in
              </button>
            )}
            <button type="button" onClick={primaryAction} className="btn-primary">
              <span>{primaryLabel}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="md:hidden btn-secondary min-h-[40px] px-2.5"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            <span
              className="inline-flex transition-transform duration-500"
              style={{
                transform: menuOpen ? 'rotate(90deg)' : 'rotate(0deg)',
                transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {menuOpen ? <X size={18} /> : <List size={18} />}
            </span>
          </button>
        </header>
      </div>

      {/* Full height mobile menu panel */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-30 md:hidden flex flex-col justify-between p-6 pt-24"
          style={{
            backgroundColor: 'rgba(244, 235, 221, 0.96)',
            backdropFilter: 'blur(16px)',
          }}
        >
          <nav className="flex flex-col gap-4">
            {navLinks.map((link, idx) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="heading-4 text-[#252322] py-2"
                style={{
                  animation: `fadeUpLink 400ms cubic-bezier(0.22, 1, 0.36, 1) ${Math.min(idx * 60, 360)}ms both`,
                }}
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex flex-col gap-3">
            {!isAuthenticated && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigate('login');
                }}
                className="btn-secondary w-full min-h-[48px]"
              >
                Log in
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                primaryAction();
              }}
              className="btn-primary w-full min-h-[48px]"
            >
              <span>{primaryLabel}</span>
            </button>
          </div>
        </div>
      )}

      <main id="landing-main">
        {/* 1. Hero section — no eyebrow pills, max-width 680px, gradient heading text only */}
        <section id="top" className="pt-32 md:pt-40 pb-16 px-6">
          <div className="max-w-[1200px] mx-auto flex flex-col items-center text-center">
            <div className="max-w-[680px] flex flex-col items-center gap-6">
              <h1 className="heading-1 hero-heading-gradient">
                Run every event
                <br />
                from one quiet desk
              </h1>
              <p className="body-3 text-[#4B433D] max-w-[600px]">
                EventSphere brings guest lists, visual seating, vendor contracts, exact budgets,
                run sheets, tasks, and analytics into one private local studio backed by plain JSON files.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={primaryAction}
                  className="btn-primary min-h-[44px] px-4"
                >
                  <span>{primaryLabel}</span>
                  <ArrowRight size={16} />
                </button>
              </div>
              <p className="caption-2 text-[#6B5E52]">
                Runs locally with zero external databases, zero API keys, and full record ownership.
              </p>
            </div>

            {/* Hero 16:9 Product & Atmosphere Visual */}
            <div className="mt-12 w-full rounded-2xl border border-[#E3D3BD] bg-[#FFFFFF] p-2 md:p-3">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl">
                <EventCoverImage
                  src={HERO_IMG}
                  alt="Candlelit gala dining tables dressed in warm ivory linen with burgundy floral arrangements"
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 flex flex-col justify-end p-6 md:p-8 text-left"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(37,35,34,0) 40%, rgba(37,35,34,0.78) 100%)',
                  }}
                >
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div>
                      <p className="caption-4 text-[#F4EBDD] opacity-90">
                        Live studio workspace preview
                      </p>
                      <p className="heading-5 text-[#FFFFFF] mt-1">
                        Winter Conservatory Gala
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-[#F4EBDD] caption-2 tabular-nums">
                      <span>Jan 22, 2027</span>
                      <span aria-hidden="true">·</span>
                      <span>180 capacity</span>
                      <span aria-hidden="true">·</span>
                      <span>Confirmed</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Core benefits section */}
        <RevealSection className="py-16 px-6">
          <div className="max-w-[1200px] mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="es-surface p-6 flex flex-col gap-3">
                <ShieldCheck size={24} className="text-[#572B35]" />
                <h2 className="title-1 text-[#252322]">Local file sovereignty</h2>
                <p className="body-6 text-[#4B433D]">
                  All event records stay on your own disk in readable JSON files with atomic writes
                  and corruption backups instead of locking data inside a third party cloud.
                </p>
              </div>
              <div className="es-surface p-6 flex flex-col gap-3">
                <GridFour size={24} className="text-[#572B35]" />
                <h2 className="title-1 text-[#252322]">Connected across modules</h2>
                <p className="body-6 text-[#4B433D]">
                  Seat assignments respect guest counts, vendor payments update budget totals, and
                  guest check ins refresh attendance reports with no manual copying.
                </p>
              </div>
              <div className="es-surface p-6 flex flex-col gap-3">
                <CurrencyDollar size={24} className="text-[#572B35]" />
                <h2 className="title-1 text-[#252322]">Exact financial ledger</h2>
                <p className="body-6 text-[#4B433D]">
                  Track allocations, deposits, and remaining vendor balances using integer cent math
                  so every invoice and summary report balances to the penny.
                </p>
              </div>
            </div>
          </div>
        </RevealSection>

        {/* 3. Mandatory Tagline Reveal Section (B11) */}
        <TaglineReveal />

        {/* 4. Problem and solution */}
        <RevealSection className="py-16 px-6">
          <div className="max-w-[1200px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            <div className="es-surface p-8 flex flex-col justify-between gap-6 bg-[#FCF9F4]">
              <div className="flex flex-col gap-3">
                <p className="caption-3 text-[#A94D58]">The usual friction</p>
                <h2 className="heading-4 text-[#252322]">
                  Scattered tabs break down right before doors open
                </h2>
                <p className="body-3 text-[#4B433D]">
                  Guest replies sit in email threads, table counts live in a separate slide deck,
                  vendor deposits vanish inside spreadsheets, and agenda edits never reach the stage crew.
                </p>
              </div>
              <ul className="flex flex-col gap-3 body-6 text-[#4B433D]">
                <li>Duplicate guest assignments discovered on event morning</li>
                <li>Overlooked supplier balances and outdated budget sheets</li>
                <li>Overlapping stage sessions hidden across disconnected documents</li>
              </ul>
            </div>

            <div className="rounded-2xl border border-[#572B35] bg-[#572B35] text-[#F4EBDD] p-8 flex flex-col justify-between gap-6">
              <div className="flex flex-col gap-3">
                <p className="caption-3 text-[#ECC3C8]">The EventSphere approach</p>
                <h2 className="heading-4 text-[#FFFFFF]">
                  Nine focused tools wired to one shared event record
                </h2>
                <p className="body-3 text-[#F4EBDD]">
                  Change a guest status, pay a floral deposit, or reorder a keynote slot once. Every
                  summary card, printable sheet, CSV export, and PDF report reflects the update immediately.
                </p>
              </div>
              <ul className="flex flex-col gap-3 body-6 text-[#F4EBDD]">
                <li>Automatic duplicate and capacity checks during seating</li>
                <li>Vendor payment history synced directly into budget expenses</li>
                <li>Live overlap alerts inside every chronological event agenda</li>
              </ul>
            </div>
          </div>
        </RevealSection>

        {/* 5. Nine feature showcase (asymmetric bento grid) */}
        <RevealSection id="features" className="py-20 px-6">
          <div className="max-w-[1200px] mx-auto flex flex-col gap-10">
            <div className="max-w-[680px]">
              <h2 className="heading-3 text-[#252322]">Nine integrated modules built for calm execution</h2>
              <p className="body-3 text-[#4B433D] mt-3">
                Move from initial event brief through guest check in and post event accounting inside
                one consistent workspace.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <article
                    key={feat.num}
                    className={`es-surface p-6 flex flex-col justify-between gap-6 ${feat.span}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <span className="title-4 text-[#A94D58] tabular-nums">{feat.num}</span>
                      <Icon size={22} className="text-[#572B35] shrink-0" />
                    </div>
                    <div>
                      <h3 className="title-1 text-[#252322]">{feat.title}</h3>
                      <p className="body-6 text-[#4B433D] mt-2">{feat.body}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </RevealSection>

        {/* 6. How EventSphere works (3 steps) */}
        <RevealSection id="process" className="py-20 px-6">
          <div className="max-w-[1200px] mx-auto flex flex-col gap-10">
            <div className="max-w-[680px]">
              <h2 className="heading-3 text-[#252322]">How EventSphere works</h2>
              <p className="body-3 text-[#4B433D] mt-3">
                Three deliberate steps take a gathering from concept to reconciled closeout.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  step: 'Step 01',
                  title: 'Create the event brief',
                  detail:
                    'Set venue capacity, estimated budget, cover imagery, schedule times, and category rules once inside Event Planner.',
                },
                {
                  step: 'Step 02',
                  title: 'Coordinate people and logistics',
                  detail:
                    'Import guests, assign seats safely, attach vendors, log partial payments, and track deadlines across Kanban or list views.',
                },
                {
                  step: 'Step 03',
                  title: 'Run the room and close the books',
                  detail:
                    'Check guests in at the door, print chronological run sheets, verify zero unpaid balances, and export PDF or CSV summaries.',
                },
              ].map((item) => (
                <div key={item.step} className="es-surface p-6 flex flex-col gap-3">
                  <p className="caption-3 text-[#A94D58]">{item.step}</p>
                  <h3 className="title-1 text-[#252322]">{item.title}</h3>
                  <p className="body-6 text-[#4B433D]">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </RevealSection>

        {/* 7. Realistic product interface previews */}
        <RevealSection className="py-20 px-6">
          <div className="max-w-[1200px] mx-auto flex flex-col gap-10">
            <div className="max-w-[680px]">
              <h2 className="heading-3 text-[#252322]">Interface snapshots from the studio</h2>
              <p className="body-3 text-[#4B433D] mt-3">
                Designed with generous spacing, tabular numerals, and clear editorial hierarchy so
                dense event schedules stay readable on laptops and phones.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Preview 1: Seating summary */}
              <div className="es-surface p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h3 className="title-2 text-[#252322]">Table allocation</h3>
                  <span className="caption-4 text-[#6B5E52] tabular-nums">Round · 8 seats</span>
                </div>
                <div className="es-divider" />
                <div className="flex flex-col gap-2 caption-2">
                  {[
                    { name: 'Table 01 · Patron', seats: '3 / 8 occupied' },
                    { name: 'Table 02 · Underwriters', seats: '1 / 10 occupied' },
                    { name: 'Table 03 · Editorial', seats: '1 / 6 occupied' },
                  ].map((t) => (
                    <div
                      key={t.name}
                      className="flex items-center justify-between p-3 rounded-lg bg-[#FCF9F4] border border-[#ECE0CF]"
                    >
                      <span className="body-5 text-[#252322]">{t.name}</span>
                      <span className="caption-4 text-[#6B5E52] tabular-nums">{t.seats}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preview 2: Budget ledger */}
              <div className="es-surface p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h3 className="title-2 text-[#252322]">Budget reconciliation</h3>
                  <span className="caption-4 text-[#572B35] tabular-nums">Sample ledger</span>
                </div>
                <div className="es-divider" />
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between body-5">
                    <span className="text-[#4B433D]">Catering & Beverage</span>
                    <span className="text-[#252322] tabular-nums">$12,820.00 / $19,500.00</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#ECE0CF] overflow-hidden">
                    <div className="h-full bg-[#572B35]" style={{ width: '66%' }} />
                  </div>
                  <div className="flex items-center justify-between body-5 pt-2">
                    <span className="text-[#4B433D]">Floral & Tableware</span>
                    <span className="text-[#252322] tabular-nums">$7,405.00 / $8,400.00</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#ECE0CF] overflow-hidden">
                    <div className="h-full bg-[#A94D58]" style={{ width: '88%' }} />
                  </div>
                </div>
              </div>

              {/* Preview 3: Agenda overlap check */}
              <div className="es-surface p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h3 className="title-2 text-[#252322]">Schedule check</h3>
                  <span className="caption-4 text-[#9C6B17]">Overlap detected</span>
                </div>
                <div className="es-divider" />
                <div className="flex flex-col gap-2">
                  <div className="p-3 rounded-lg bg-[#FCF9F4] border border-[#ECE0CF]">
                    <p className="caption-4 text-[#6B5E52] tabular-nums">18:00 to 18:45</p>
                    <p className="body-5 text-[#252322]">Doors Open & Coat Check</p>
                  </div>
                  <div className="p-3 rounded-lg bg-[#FBF3E2] border border-[#E6C67E]">
                    <p className="caption-4 text-[#78500D] tabular-nums">18:30 to 19:15</p>
                    <p className="body-5 text-[#252322]">Chamber Quartet Prelude</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </RevealSection>

        {/* 8. Event categories */}
        <RevealSection id="categories" className="py-20 px-6">
          <div className="max-w-[1200px] mx-auto flex flex-col gap-10">
            <div className="max-w-[680px]">
              <h2 className="heading-3 text-[#252322]">Structured for eight event formats</h2>
              <p className="body-3 text-[#4B433D] mt-3">
                From intimate vineyard receptions to multi track architectural forums, every event
                shares clean records and tailored reporting.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {CATEGORY_CARDS.map((cat) => (
                <article
                  key={cat.name}
                  className="es-surface p-2 flex flex-col gap-3 overflow-hidden"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-lg">
                    <EventCoverImage
                      src={cat.image}
                      alt={`${cat.name} venue photographed in editorial lighting`}
                    />
                  </div>
                  <div className="px-3 pb-3">
                    <h3 className="title-2 text-[#252322]">{cat.name}</h3>
                    <p className="caption-2 text-[#4B433D] mt-1">{cat.detail}</p>
                  </div>
                </article>
              ))}

              <div className="es-surface p-6 flex flex-col justify-between gap-4 bg-[#FCF9F4]">
                <h3 className="title-1 text-[#252322]">Additional formats</h3>
                <div className="flex flex-col gap-4">
                  {EXTRA_CATEGORIES.map((extra) => (
                    <div key={extra.name} className="flex flex-col gap-1">
                      <p className="body-4 text-[#572B35]">{extra.name}</p>
                      <p className="caption-2 text-[#4B433D]">{extra.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </RevealSection>

        {/* 9. FAQ section (8 questions) */}
        <RevealSection id="faq" className="py-20 px-6">
          <div className="max-w-[820px] mx-auto flex flex-col gap-8">
            <div className="text-center max-w-[680px] mx-auto">
              <h2 className="heading-3 text-[#252322]">Frequently asked questions</h2>
              <p className="body-3 text-[#4B433D] mt-3">
                Straight answers about storage, exports, module integration, and local studio access.
              </p>
            </div>

            <div className="flex flex-col gap-3">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q} className="es-surface overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full p-5 flex items-center justify-between gap-4 text-left hover:bg-[#FCF9F4] transition-colors duration-300"
                    >
                      <span className="title-3 text-[#252322]">{item.q}</span>
                      <CaretDown
                        size={18}
                        className="text-[#572B35] shrink-0 transition-transform duration-300"
                        style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-5 pb-5">
                        <div className="es-divider mb-4" />
                        <p className="body-6 text-[#4B433D]">{item.a}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </RevealSection>

        {/* 10. Final CTA */}
        <RevealSection className="py-20 px-6">
          <div className="max-w-[1200px] mx-auto rounded-2xl border border-[#572B35] bg-[#572B35] p-10 md:p-16 text-center flex flex-col items-center gap-6">
            <h2 className="heading-3 text-[#FFFFFF] max-w-[680px]">
              Bring every event detail into one calm studio
            </h2>
            <p className="body-3 text-[#F4EBDD] max-w-[560px]">
              Sign in with the preloaded demonstration studio or register a local account to start
              managing events immediately.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={primaryAction}
                className="btn-secondary min-h-[44px] px-4"
              >
                <span>{primaryLabel}</span>
                <ArrowRight size={16} />
              </button>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="px-4 py-2 min-h-[44px] rounded-lg border border-[#A94D58] text-[#FFFFFF] button-sm hover:bg-[#49232C] transition-colors duration-300"
                >
                  Log in to demo studio
                </button>
              )}
            </div>
          </div>
        </RevealSection>
      </main>

      {/* 11. Footer */}
      <footer className="py-12 px-6">
        <div className="max-w-[1200px] mx-auto flex flex-col gap-8">
          <div className="es-divider" />
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex flex-col gap-2">
              <BrandMark />
              <p className="caption-2 text-[#6B5E52]">
                Local event management studio with JSON file persistence.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-6 caption-2 text-[#4B433D]">
              <a href="#features" className="hover:text-[#572B35]">
                Features
              </a>
              <a href="#process" className="hover:text-[#572B35]">
                Process
              </a>
              <a href="#categories" className="hover:text-[#572B35]">
                Categories
              </a>
              <a href="#faq" className="hover:text-[#572B35]">
                FAQ
              </a>
              <button
                type="button"
                onClick={() => setLegalModal('privacy')}
                className="hover:text-[#572B35]"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => setLegalModal('terms')}
                className="hover:text-[#572B35]"
              >
                Terms
              </button>
            </div>
          </div>
          <p className="caption-5 text-[#6B5E52]">
            © 2026 EventSphere Studio. Local demonstration authentication is provided for single
            workspace use and is not intended for public production deployment.
          </p>
        </div>
      </footer>

      <Modal
        open={legalModal !== null}
        title={legalModal === 'privacy' ? 'Local Privacy Notice' : 'Demonstration Terms'}
        onClose={() => setLegalModal(null)}
        maxWidth="max-w-lg"
      >
        {legalModal === 'privacy' ? (
          <p className="body-6 text-[#4B433D]">
            EventSphere stores all workspace data inside local JSON files inside this application
            folder. No external AI APIs, third party tracking scripts, or remote databases receive
            your guest, vendor, or budget records.
          </p>
        ) : (
          <p className="body-6 text-[#4B433D]">
            This application is a local event management studio built for demonstration and
            internal workflow planning. Local accounts use salted password hashing and cookie
            sessions, and should not be exposed directly as a public multi tenant internet service.
          </p>
        )}
      </Modal>
    </div>
  );
}
