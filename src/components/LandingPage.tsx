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
