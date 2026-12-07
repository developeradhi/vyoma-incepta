import { useMemo, useState } from 'react';
import { Volume2, X, ChevronRight } from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import { getEventPath } from '../utils/eventSlug';
import { Link } from 'react-router-dom';

export function CampusBroadcastTicker() {
  const { events } = useCampus();
  const [dismissed, setDismissed] = useState(false);

  // Show only INCEPTA announcements
  const announcements = useMemo(() => {
    const mainEvent = events.find((e) => e.id === 'evt-hackbiet') ?? events[0];
    if (!mainEvent?.announcements?.length) return [];
    const title = /hack\s*biet/i.test(mainEvent.title) ? 'INCEPTA' : mainEvent.title;
    return mainEvent.announcements.map((ann) => ({
      eventId: mainEvent.id,
      eventTitle: title,
      title: ann.title,
      message: ann.message,
      createdAt: ann.createdAt,
    }));
  }, [events]);

  if (dismissed || announcements.length === 0) return null;

  return (
    <div className="relative z-30 flex items-center justify-between overflow-hidden border-b border-[#2A2229] bg-[#101015] px-4 py-2 text-xs text-[#F4E9E4]">
      <div className="flex items-center gap-3 overflow-hidden">
        <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#E8C4B0] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#07070A]">
          <Volume2 className="h-3 w-3" /> INCEPTA Live
        </div>

        <div className="flex items-center gap-6 truncate text-[#F4E9E4]">
          {announcements.slice(0, 3).map((item, idx) => (
            <Link
              key={idx}
              to={getEventPath(item.eventId)}
              className="group inline-flex shrink-0 items-center gap-1.5 transition-colors hover:text-[#E8C4B0]"
            >
              <span className="font-semibold text-[#F2D9A6]">[{item.eventTitle}]:</span>
              <span className="underline-offset-4 group-hover:underline">{item.title}</span>
              <span className="font-mono text-[10px] text-[#B89AA2]">({item.createdAt})</span>
              <ChevronRight className="h-3 w-3 text-[#B89AA2] transition-transform group-hover:translate-x-0.5" />
            </Link>
          ))}
        </div>
      </div>

      <button
        onClick={() => setDismissed(true)}
        className="ml-4 shrink-0 text-[#B89AA2] transition-colors hover:text-[#F4E9E4]"
        aria-label="Dismiss banner"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
