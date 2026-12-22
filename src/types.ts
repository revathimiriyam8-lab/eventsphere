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
