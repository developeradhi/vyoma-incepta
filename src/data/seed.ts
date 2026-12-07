import type { EventCategory, EventItem, Submission, Ticket, User, Venue } from '../types';

export const CATEGORY_THEME: Record<
  EventCategory,
  { color: string; bgTint: string; label: string }
> = {
  Hackathon: { color: '#D94E28', bgTint: '#FFF3EE', label: 'Hackathon' },
  Cultural: { color: '#7C3AED', bgTint: '#F5F0FF', label: 'Cultural' },
  Dance: { color: '#DB2777', bgTint: '#FDF2F8', label: 'Dance' },
  Quiz: { color: '#0D9488', bgTint: '#F0FDFA', label: 'Quiz' },
  Gaming: { color: '#B45309', bgTint: '#FFFBEB', label: 'Gaming' },
  Workshop: { color: '#1D4ED8', bgTint: '#EFF6FF', label: 'Workshop' },
  Sports: { color: '#15803D', bgTint: '#F0FDF4', label: 'Sports' },
};

export const CAMPUS_VENUES: Venue[] = [
  {
    id: 'v-audi',
    name: 'BIET Administrative Block',
    building: 'BIET Administrative Block',
    floor: 'Ground Floor',
    capacity: 600,
    description: 'Main Auditorium, keynotes, and hackathon opening ceremony.',
  },
  {
    id: 'v-ilab',
    name: 'BIET Workshop',
    building: 'BIET Workshop',
    floor: 'Ground & 1st Floor',
    capacity: 150,
    description: '24-hour hackathon workspace, hardware bay, and maker terminals.',
  },
  {
    id: 'v-oat',
    name: 'Central Courtyard',
    building: 'Campus Grounds',
    floor: 'Outdoor',
    capacity: 1200,
    description: 'Open-air stage for Battle of Bands, Dance Night, and evening fests.',
  },
  {
    id: 'v-cs3',
    name: 'BIET Block',
    building: 'BIET Block',
    floor: '1st Floor',
    capacity: 250,
    description: 'Main academic block, CS labs, and LAN esports arena.',
  },
  {
    id: 'v-lawn',
    name: 'BIET Road Plaza',
    building: 'BIET Road Entrance',
    floor: 'Outdoor',
    capacity: 800,
    description: 'Registration helpdesk, outsider pass check-in, and food stalls.',
  },
];

export const SEED_USERS: User[] = [
  {
    id: 'u-stu-1',
    name: 'Diya Patel',
    email: 'diya@bietdvg.edu',
    college: 'BIET',
    role: 'participant',
  },
  {
    id: 'u-org-1',
    name: 'Aarav Sharma',
    email: 'aarav@bietdvg.edu',
    college: 'BIET Fest Committee',
    role: 'organizer',
  },
  {
    id: 'u-out-1',
    name: 'Rohan Kulkarni',
    email: 'rohan@gmail.com',
    college: 'RVCE (External Participant)',
    role: 'participant',
  },
];

export const SEED_EVENTS: EventItem[] = [
  {
    id: 'evt-hackbiet',
    title: 'INCEPTA',
    tagline: 'The Beginning of the Brilliance',
    description:
      'Three-round technical event across three days (8–10 December 2026, 2:00 PM – 4:00 PM) at SSM Cultural Hall: Round 1 Creative Design Challenge (Canva Free Version Only), Round 2 C Programming Quiz (Offline Written Test, 30 Questions), and Round 3 Website Building Challenge (Google AI Studio) — organized by VYOMA & UniCS Forum at BIET Davangere.',
    category: 'Workshop',
    date: '08, 09, 10 Dec 2026',
    time: '2:00 PM – 4:00 PM',
    deadline: '07 Dec, 11:59 PM',
    startIso: '2026-12-08T14:00:00+05:30',
    prize: 'To Be Announced',
    venueId: 'v-ssm',
    venueName: 'SSM Cultural Hall, BIET Davangere',
    teamMin: 2,
    teamMax: 4,
    capacity: 500,
    studentFee: 111,
    outsiderFee: 111,
    status: 'live',
    accentColor: CATEGORY_THEME.Workshop.color,
    leaderboardPublished: true,
    rounds: [
      {
        id: 'r-incepta-1',
        title: 'Round 1: CANVEXA — Creative Design Challenge',
        type: 'Canva (Free Version Only)',
        durationMinutes: 120,
        status: 'upcoming',
        description:
          'Day 1 (8 Dec 2026, 2:00 PM – 4:00 PM) • Five themes provided on-day (choose any ONE and create an original Digital Poster). Strictly Canva Free Version Only (Canva Pro or premium elements are not allowed). Judging (100 Marks): Creativity & Originality 30, Visual Design & Layout 25, Relevance to Selected Theme 25, Clarity of Communication 20.',
        maxScore: 100,
      },
      {
        id: 'r-incepta-2',
        title: 'Round 2: QUIZORA — C Programming Quiz',
        type: 'Offline Written Test (30 Questions)',
        durationMinutes: 120,
        status: 'upcoming',
        description:
          'Day 2 (9 Dec 2026, 2:00 PM – 4:00 PM) • Offline written test containing 30 questions answered on the provided answer sheet. No negative marking. Mobile phones, notes, or internet assistance are not allowed unless permitted by coordinators. No elimination — every team participates in all three rounds.',
        maxScore: 100,
      },
      {
        id: 'r-incepta-session',
        title: 'LinkedIn Session & Photo Session',
        type: 'On-Site Session',
        durationMinutes: 20,
        status: 'upcoming',
        description:
          'Covers LinkedIn profile setup (photo, headline, About, skills, projects, certificates), networking, and writing an event post, followed by an on-site team photo session mentioning INCEPTA – The Beginning of the Brilliance.',
        maxScore: 0,
      },
      {
        id: 'r-incepta-3',
        title: 'Round 3: VIBENEXIS — Website Building Challenge',
        type: 'Google AI Studio',
        durationMinutes: 120,
        status: 'upcoming',
        description:
          'Day 3 (10 Dec 2026, 2:00 PM – 4:00 PM) • Five problem statements provided on-day (choose any ONE and build a clean, responsive website using Google AI Studio — aistudio.google.com). Beginner-friendly with a live step-by-step demonstration; no prior website-building or AI experience required.',
        maxScore: 100,
      },
    ],
    announcements: [],
    faqs: [
      {
        q: 'What are the dates, timings, and venue for INCEPTA?',
        a: 'INCEPTA runs across 3 days from 8 December to 10 December 2026, 2:00 PM – 4:00 PM each day (same timing for all three rounds), at SSM Cultural Hall, BIET Davangere.',
      },
      {
        q: 'What is allowed in Round 1 (Creative Design Challenge)?',
        a: 'Teams choose any ONE of five on-day themes and create an original Digital Poster using Canva (Free Version Only). Canva Pro, any Pro plan, or premium elements are strictly not allowed. Judging (100 marks): Creativity & Originality (30), Visual Design & Layout (25), Relevance to Selected Theme (25), Clarity of Communication (20).',
      },
      {
        q: 'How is Round 2 (C Programming Quiz) conducted?',
        a: 'Round 2 on Day 2 (9 Dec 2026, 2:00 PM – 4:00 PM) is an offline written test with 30 questions on the provided answer sheet. There is no negative marking, and mobile phones, notes, or internet assistance are not allowed.',
      },
      {
        q: 'Do we need prior coding or AI experience for Round 3 (Website Building Challenge)?',
        a: 'No previous website-building or AI experience is required. On Day 3 (10 Dec 2026, 2:00 PM – 4:00 PM), coordinators give a live step-by-step demonstration on Google AI Studio (aistudio.google.com), and teams pick ONE of five problem statements to build a simple, responsive website.',
      },
    ],
  },
];

export const SEED_TICKETS: Ticket[] = [];

export const SEED_SUBMISSIONS: Submission[] = [];
