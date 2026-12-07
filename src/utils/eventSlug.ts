/**
 * Maps internal database event IDs to clean public URL slugs without altering
 * any Supabase, Google Sheets, or backend records.
 */
export function getEventPath(eventId: string): string {
  return `/event/${eventId === 'evt-hackbiet' ? 'incepta' : eventId}`;
}

export function resolveEventIdFromSlug(slug?: string): string {
  if (!slug || slug === 'incepta') return 'evt-hackbiet';
  return slug;
}
