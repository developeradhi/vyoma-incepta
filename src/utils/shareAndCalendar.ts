import type { EventItem } from '../types';

export function getGoogleCalendarUrl(ev: EventItem) {
  const parsed = new Date(ev.startIso);
  const start = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates: `${fmt(start)}/${fmt(end)}`,
    location: ev.venueName,
    details: `${ev.tagline}\n${window.location.origin}/event/${ev.id}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function getEventShareUrl(ev: EventItem) {
  return `${window.location.origin}/event/${ev.id}`;
}

export function getWhatsAppShareUrl(ev: EventItem) {
  const text = `Check out *${ev.title}* at INCEPTA!\n${ev.date} • ${ev.venueName}\nDeadline: ${ev.deadline}\n${getEventShareUrl(ev)}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
