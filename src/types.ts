export type EventCategory =
  | 'Wedding'
  | 'Birthday'
  | 'Corporate'
  | 'Conference'
  | 'Workshop'
  | 'Exhibition'
  | 'Concert'
  | 'Other';

export type EventStatus =
  | 'Draft'
  | 'Planning'
  | 'Confirmed'
  | 'Ongoing'
  | 'Completed'
  | 'Cancelled'
  | 'Archived';

export type GuestCategory = 'VIP' | 'Speaker' | 'Family' | 'Press' | 'Partner' | 'General';
export type InvitationStatus = 'Not sent' | 'Sent' | 'Reminded' | 'Bounced';
export type RsvpStatus = 'Pending' | 'Accepted' | 'Declined' | 'Maybe';
export type AttendanceStatus = 'Not checked in' | 'Checked in' | 'No show';

export type VendorCategory =
  | 'Catering'
  | 'Photography'
  | 'Decoration'
  | 'Entertainment'
  | 'Venue'
  | 'Transportation'
  | 'Equipment'
  | 'Security'
  | 'Other';

export type TaskStatus = 'To do' | 'In progress' | 'Review' | 'Completed';
export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  organization: string;
  phone: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

export type SafeUser = Omit<User, 'passwordHash' | 'salt'>;

export interface EventRecord {
  id: string;
  name: string;
  category: EventCategory;
  description: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  venue: string;
  address: string;
  organizer: string;
  expectedGuests: number;
  maxCapacity: number;
  estimatedBudget: number;
  status: EventStatus;
  coverImage: string;
  createdAt: string;
  updatedAt: string;
}

export interface Guest {
  id: string;
  eventId: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  category: GuestCategory;
  invitationStatus: InvitationStatus;
  rsvpStatus: RsvpStatus;
  plusOne: boolean;
  plusOneName: string;
  dietaryPreferences: string;
  specialRequirements: string;
  attendanceStatus: AttendanceStatus;
  checkInTime: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type TableShape = 'Round' | 'Rectangular' | 'Oval' | 'Banquet';

export interface SeatingArea {
  id: string;
  eventId: string;
  name: string;
  description: string;
}

export interface SeatingTable {
  id: string;
  eventId: string;
  areaId: string;
  name: string;
  shape: TableShape;
  capacity: number;
  posX: number;
  posY: number;
  guestIds: string[];
}

export interface SeatingData {
  areas: SeatingArea[];
  tables: SeatingTable[];
}

export interface VendorPayment {
  id: string;
  amount: number;
  date: string;
  method: 'Bank transfer' | 'Card' | 'Check' | 'Cash';
  reference: string;
  note: string;
}

export interface Vendor {
  id: string;
  name: string;
  category: VendorCategory;
  contactName: string;
  email: string;
  phone: string;
  services: string;
  contractAmount: number;
  rating: number;
  notes: string;
  eventIds: string[];
  payments: VendorPayment[];
  createdAt: string;
  updatedAt: string;
}

export interface BudgetCategory {
  id: string;
  eventId: string;
  name: string;
  allocatedAmount: number;
  notes: string;
}

export interface Expense {
  id: string;
  eventId: string;
  categoryId: string;
  vendorId: string | null;
  title: string;
  amount: number;
  paidAmount: number;
  date: string;
  dueDate: string;
  status: 'Paid' | 'Partial' | 'Unpaid';
  reference: string;
  notes: string;
  source: 'manual' | 'vendor';
  vendorPaymentId?: string;
  createdAt: string;
}

export interface ScheduleSession {
  id: string;
  eventId: string;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  speaker: string;
  location: string;
  description: string;
  order: number;
  createdAt: string;
}

export interface TaskChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Task {
  id: string;
  eventId: string;
  title: string;
  description: string;
  assignee: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  checklist: TaskChecklistItem[];
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  module:
    | 'auth'
