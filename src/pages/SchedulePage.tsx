import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, MapPin, Trophy, ArrowRight } from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import { getEventPath } from '../utils/eventSlug';

interface LiveScheduleEntry {
  id: string;
  eventId: string;
  timeSlot: string;
  title: string;
  category: string;
  venue: string;
  description: string;
  prize?: string;
  providesKit?: boolean;
  providesMeal?: boolean;
  mealType?: string;
  roundStatus?: 'upcoming' | 'live' | 'paused' | 'ended';
  isMainEvent?: boolean;
  requiredPlatform?: string;
  instructions?: string;
  judgingCriteria?: string;
  rules?: string;
  bannerUrl?: string;
}

function formatTimeIst(d: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

export function SchedulePage() {
  const { events } = useCampus();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<string>('All');

  const scheduleEntries = useMemo<LiveScheduleEntry[]>(() => {
    const items: LiveScheduleEntry[] = [];
    for (const ev of events) {
      const startMs = ev.startIso ? Date.parse(ev.startIso) : NaN;
      const hasValidStart = !Number.isNaN(startMs);

      items.push({
        id: `ev-${ev.id}`,
        eventId: ev.id,
        timeSlot: [ev.date, ev.time].filter(Boolean).join(' • ') || 'Schedule TBA',
        title: `${ev.title}${ev.tagline ? ` — ${ev.tagline}` : ''}`,
        category: ev.category,
        venue: ev.venueName || 'BIET Campus',
        description: ev.description || ev.tagline,
        prize: ev.prize,
        providesKit: ev.providesKit,
        providesMeal: ev.providesMeal,
        mealType: ev.mealType,
        isMainEvent: true,
      });

      let cursorMs = hasValidStart ? startMs : 0;
      for (const r of ev.rounds || []) {
        const mins = Math.max(5, Number(r.durationMinutes) || 30);
        let timeLabel = `${mins} mins`;
        if (hasValidStart) {
          const endMs = cursorMs + mins * 60_000;
          timeLabel = `${formatTimeIst(new Date(cursorMs))} – ${formatTimeIst(new Date(endMs))} (${mins}m)`;
          cursorMs = endMs;
        }
        items.push({
          id: `round-${ev.id}-${r.id}`,
          eventId: ev.id,
          timeSlot: timeLabel,
          title: r.title,
          category: ev.category,
          venue: ev.venueName || 'BIET Campus',
          description: r.description || `${r.type} • ${mins} minutes`,
          roundStatus: r.status,
          requiredPlatform: r.requiredPlatform,
          instructions: r.instructions,
          judgingCriteria: r.judgingCriteria,
          rules: r.rules,
          bannerUrl: r.bannerUrl,
        });
      }
    }
    return items;
  }, [events]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(scheduleEntries.map((i) => i.category)));
    return ['All', ...unique];
  }, [scheduleEntries]);

  const filteredItems = useMemo(
    () =>
      filterCat === 'All'
        ? scheduleEntries
        : scheduleEntries.filter((item) => item.category === filterCat),
    [scheduleEntries, filterCat]
  );

  const statusBadgeClass: Record<string, string> = {
    live: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    paused: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    ended: 'bg-[#18151D] text-[#B89AA2] border-[#2A2229]',
    upcoming: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 animate-fade-up space-y-8">
      {/* Header */}
      <div className="border-b border-[#2A2229] pb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-[#E8C4B0] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" /> Official Live Campus Timeline
          </span>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-[#F4E9E4]">
            INCEPTA Schedule &amp; Rounds
          </h1>
          <p className="mt-1 text-sm text-[#B89AA2]">
            Synced directly from Organizer Event Details &amp; Round Controls.
          </p>
        </div>
      </div>

      {/* Category Pills */}
      {categories.length > 2 && (
        <div className="flex flex-wrap gap-2 text-xs">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setFilterCat(cat)}
              className={`px-3.5 py-1.5 rounded-lg border font-medium transition-colors ${
                filterCat === cat
                  ? 'bg-[#E8C4B0] border-[#E8C4B0] text-[#07070A] font-bold'
                  : 'bg-[#101015] border-[#2A2229] text-[#B89AA2] hover:border-[#E8C4B0]/50 hover:text-[#F4E9E4]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Timeline List */}
      <div className="relative border-l-2 border-[#2A2229] ml-4 md:ml-6 pl-6 md:pl-8 space-y-6">
        {filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-8 text-center text-xs text-[#B89AA2]">
            No scheduled events or rounds published yet.
          </div>
        ) : (
          filteredItems.map((item) => (
            <div key={item.id} className={`relative group ${item.isMainEvent ? '' : 'ml-5 sm:ml-9 pl-4 sm:pl-6 border-l-2 border-[#2A2229]'}`}>
              {/* Dot */}
              <div
                className={`absolute top-2 rounded-full border-2 transition-colors ${
                  item.roundStatus === 'live'
                    ? '-left-[33px] md:-left-[41px] w-4 h-4 border-emerald-400 bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]'
                    : item.isMainEvent
                      ? '-left-[33px] md:-left-[41px] w-4 h-4 border-[#E8C4B0] bg-[#E8C4B0]'
                      : '-left-[7px] w-3 h-3 border-[#E8C4B0]/60 bg-[#07070A] group-hover:bg-[#E8C4B0] group-hover:border-[#E8C4B0]'
                }`}
              />

              {/* Card */}
              <div
                onClick={() => {
                  if (item.requiredPlatform || item.instructions || item.judgingCriteria || item.rules) {
                    setExpandedId((prev) => (prev === item.id ? null : item.id));
                  }
                }}
                className={`p-5 rounded-2xl border transition-colors ${
                  item.roundStatus === 'live'
                    ? 'border-emerald-500/60 bg-emerald-950/15 shadow-lg shadow-emerald-500/10'
                    : 'border-[#2A2229] bg-[#101015] hover:border-[#E8C4B0]/40'
                } ${
                  item.requiredPlatform || item.instructions || item.judgingCriteria || item.rules
                    ? 'cursor-pointer'
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2A2229]/80">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#E8C4B0]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{item.timeSlot}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.roundStatus && (
                      <span
                        className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full border ${
                          statusBadgeClass[item.roundStatus] ?? statusBadgeClass.upcoming
                        }`}
                      >
                        {item.roundStatus}
                      </span>
                    )}
                    {item.prize && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 px-2.5 py-0.5 rounded-full">
                        <Trophy className="w-3 h-3" /> {item.prize}
                      </span>
                    )}
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-[#18151D] text-[#C8B2B9] border border-[#2A2229] rounded">
                      {item.isMainEvent ? 'Main Event' : item.category}
                    </span>
                  </div>
                </div>

                <div className="mt-3">
                  <h3 className="text-lg font-serif font-bold text-[#F4E9E4] group-hover:text-[#E8C4B0] transition-colors">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#B89AA2] leading-relaxed">
                    {item.description}
                  </p>
                </div>

                {/* Badges & Actions */}
                <div className="mt-4 pt-3 border-t border-[#2A2229]/70 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 text-[#C8B2B9] font-medium">
                      <MapPin className="w-3.5 h-3.5 text-[#E8C4B0]" />
                      <span>{item.venue}</span>
                    </span>
                  </div>

                  {item.isMainEvent ? (
                    <Link
                      to={getEventPath(item.eventId)}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#E8C4B0] hover:text-[#F2D9A6] hover:underline"
                    >
                      Event Details <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#E8C4B0]">
                      {expandedId === item.id ? 'Hide Details' : 'Round Details'} <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                {expandedId === item.id && (
                  <div className="mt-4 space-y-3 border-t border-[#2A2229]/80 pt-4 text-xs text-[#B89AA2]">
                    {item.bannerUrl && (
                      <img
                        src={item.bannerUrl}
                        alt={item.title}
                        className="w-full h-auto rounded-xl object-contain border border-[#2A2229]"
                      />
                    )}
                    {item.requiredPlatform && (
                      <div>
                        <div className="font-mono text-[10px] font-bold uppercase text-[#E8C4B0]">Required Platform &amp; Formats</div>
                        <p className="mt-1 whitespace-pre-line">{item.requiredPlatform}</p>
                      </div>
                    )}
                    {item.instructions && (
                      <div>
                        <div className="font-mono text-[10px] font-bold uppercase text-[#E8C4B0]">Step-by-Step Instructions</div>
                        <p className="mt-1 whitespace-pre-line">{item.instructions}</p>
                      </div>
                    )}
                    {item.judgingCriteria && (
                      <div>
                        <div className="font-mono text-[10px] font-bold uppercase text-[#E8C4B0]">Judging Criteria</div>
                        <p className="mt-1 whitespace-pre-line">{item.judgingCriteria}</p>
                      </div>
                    )}
                    {item.rules && (
                      <div>
                        <div className="font-mono text-[10px] font-bold uppercase text-[#E8C4B0]">Rules &amp; Regulations</div>
                        <p className="mt-1 whitespace-pre-line">{item.rules}</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
