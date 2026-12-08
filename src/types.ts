export type UserRole =
  | 'participant'
  | 'volunteer'
  | 'supervisor'
  | 'judge'
  | 'treasurer'
  | 'certificate_issuer'
  | 'organizer'
  | 'admin'
  | 'superadmin';

export type EventCategory = 'Hackathon' | 'Cultural' | 'Dance' | 'Workshop' | 'Quiz' | 'Gaming' | 'Sports';

export type RoundStatus = 'upcoming' | 'live' | 'paused' | 'ended';

export interface User {
  id: string;
  name: string;
  email: string;
  college: string;
  role: UserRole;
  assignedEventId?: string;
  assignedRoom?: string;
  appointedBy?: string;
  hasPassword?: boolean;
}

export interface Venue {
  id: string;
  name: string;
  building: string;
  floor: string;
  capacity: number;
  description: string;
}

export interface Round {
  id: string;
  title: string;
  type: string;
  durationMinutes: number;
  status: RoundStatus;
  description: string;
  maxScore: number;
  startedAt?: string | null;
  remainingSeconds?: number | null;
  requiredPlatform?: string;
  instructions?: string;
  judgingCriteria?: string;
  rules?: string;
  bannerUrl?: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  codeSnippet?: string;
  options: [string, string, string, string];
  points?: number;
}

export interface QuizQuestionAdmin extends QuizQuestion {
  correctIndex: 0 | 1 | 2 | 3;
}

export interface QuizAttemptSummary {
  ticketId: string;
  teamCode: string;
  teamName: string;
  leaderName: string;
  status: 'in_progress' | 'submitted';
  violations: number;
  terminatedByViolation: boolean;
  answeredCount: number;
  totalQuestions: number;
  score: number | null;
  startedAt: string;
  submittedAt?: string | null;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  createdAt: string;
}

export interface EventItem {
  id: string;
  title: string;
  tagline: string;
  description: string;
  category: EventCategory;
  date: string;
  time: string;
  deadline: string;
  startIso: string;
  prize?: string;
  venueId: string;
  venueName: string;
  teamMin: number;
  teamMax: number;
  capacity: number;
  studentFee: number; // 0 = Free
  outsiderFee: number;
  status: 'open' | 'live' | 'completed';
  accentColor: string; // e.g. '#D94E28'
  rounds: Round[];
  announcements: Announcement[];
  faqs: { q: string; a: string }[];
  aboutHeading?: string;
  prizesTracks?: { tier: string; reward: string; track: string; desc: string }[];
  organizersList?: { name: string; email?: string }[];
  googleSheetsWebhook?: string;
  leaderboardPublished: boolean;
  providesKit?: boolean;
  providesMeal?: boolean;
  mealType?: string;
  certificateEnabled?: boolean;
}

export interface Ticket {
  id: string;
  code: string;
  eventId: string;
  eventTitle: string;
  userId: string;
  userName: string;
  userEmail: string;
  visitorType: 'student' | 'outsider';
  teamName: string;
  leaderPhone?: string;
  members: string[];
  memberEmails?: string[];
  status: 'confirmed' | 'pending' | 'waitlisted';
  bookedAt: string;
  certificateIssued?: boolean;
  checkedIn?: boolean;
  checkedInAt?: string;
  checkedInBy?: string;
  day1CheckedIn?: boolean;
  day1CheckedInAt?: string;
  day1CheckedInBy?: string;
  day2CheckedIn?: boolean;
  day2CheckedInAt?: string;
  day2CheckedInBy?: string;
  day3CheckedIn?: boolean;
  day3CheckedInAt?: string;
  day3CheckedInBy?: string;
  kitCollected?: boolean;
  kitCollectedAt?: string;
  foodRedeemed?: boolean;
  foodRedeemedAt?: string;
  assignedRoom?: string;
  seatNumber?: string;
}

export interface Submission {
  id: string;
  eventId: string;
  roundId: string;
  userId: string;
  userName: string;
  teamName: string;
  content: string;
  score?: number;
  qualified?: boolean;
  submittedAt: string;
  rubric?: {
    innovation?: number;
    technical?: number;
    design?: number;
    presentation?: number;
  };
  feedback?: string;
  evaluatedBy?: string;
  evaluatedAt?: string;
}

export interface Payment {
  id: string;
  ticketId: string;
  eventId: string;
  eventTitle: string;
  userId: string;
  userName: string;
  userEmail: string;
  teamName: string;
  amount: number;
  utrNumber: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
}
