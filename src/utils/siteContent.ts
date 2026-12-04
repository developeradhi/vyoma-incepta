import type { EventItem, User } from '../types';

export interface PrizeTrackItem {
  tier: string;
  reward: string;
  track: string;
  desc: string;
}

export interface OrganizerItem {
  name: string;
  email?: string;
}

export const DEFAULT_PRIZES_AND_TRACKS: PrizeTrackItem[] = [
  {
    tier: 'Grand Winner',
    reward: '₹35,000',
    track: 'Campus Sustainability & Smart Infra',
    desc: 'Best end-to-end working prototype with measurable campus or civic impact.',
  },
  {
    tier: 'Runner Up',
    reward: '₹20,000',
    track: 'AI, EdTech & Developer Tooling',
    desc: 'High-craft software or ML workflows built during the event.',
  },
  {
    tier: 'Best Hardware / FinTech',
    reward: '₹15,000',
    track: 'FinTech & Embedded Systems',
    desc: 'Strongest hardware integration, payment security, or financial inclusion build.',
  },
];

export const DEFAULT_ABOUT_HEADING = 'Where engineering rigor meets flagship campus craft.';

export const DEFAULT_ORGANIZERS: OrganizerItem[] = [
  { name: 'Adarsh B A', email: 'admin@adhi.is-a.dev' },
  { name: 'Akash R', email: 'akashakashr505@gmail.com' },
  { name: 'Aditya Gobbur', email: 'adityagobbur.21@gmail.com' },
  { name: 'Adithi V R' },
  { name: 'Bhoomika G S' },
  { name: 'Akash P', email: 'akash191112@gmail.com' },
];

const OVERRIDES_KEY = 'incepta_site_overrides_v1';

export type SiteOverrides = Partial<
  Pick<
    EventItem,
    | 'title'
    | 'tagline'
    | 'description'
    | 'date'
    | 'startIso'
    | 'venueName'
    | 'teamMin'
    | 'teamMax'
    | 'studentFee'
    | 'outsiderFee'
    | 'prize'
    | 'capacity'
    | 'aboutHeading'
    | 'prizesTracks'
    | 'organizersList'
    | 'rounds'
    | 'googleSheetsWebhook'
    | 'faqs'
  >
> & {
  bannerImage?: string;
  heroBadge?: string;
};

export function canEditSiteContent(user: User | null): boolean {
  return Boolean(user && ['superadmin', 'admin', 'organizer'].includes(user.role));
}

export function getSiteOverrides(eventId: string): SiteOverrides {
  try {
    const raw = localStorage.getItem(OVERRIDES_KEY);
    if (!raw) return {};
    const all = JSON.parse(raw) as Record<string, SiteOverrides>;
    const entry = all[eventId];
    if (!entry) return {};
    const { googleSheetsWebhook: _, ...safe } = entry;
    return safe;
  } catch {
    return {};
  }
}

export function saveSiteOverrides(eventId: string, patch: SiteOverrides): void {
  try {
    const raw = localStorage.getItem(OVERRIDES_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, SiteOverrides>) : {};
    const { googleSheetsWebhook: _, ...safePatch } = patch;
    all[eventId] = { ...(all[eventId] ?? {}), ...safePatch };
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(all));
  } catch {
    // ignore storage quota errors
  }
}
