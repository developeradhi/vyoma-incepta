import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CalendarPlus, ArrowUpRight } from 'lucide-react';
import type { EventItem } from '../types';
import { CATEGORY_THEME } from '../data/seed';
import { getGoogleCalendarUrl } from '../utils/shareAndCalendar';
import { ShareMenu } from './ShareMenu';
import { getSiteOverrides } from '../utils/siteContent';

interface EventCardProps {
  event: EventItem;
  index: number;
  bookedCount: number;
}

const BACK_TILTS = ['-rotate-2', 'rotate-2', '-rotate-1', 'rotate-1', '-rotate-[1.5deg]', 'rotate-[1.5deg]'];

export function EventCard({ event, index, bookedCount }: EventCardProps) {
  const theme = CATEGORY_THEME[event.category] ?? CATEGORY_THEME.Hackathon;
  const seatsLeft = Math.max(0, event.capacity - bookedCount);
  const [hovered, setHovered] = useState(false);

  const backTilt = BACK_TILTS[index % BACK_TILTS.length];
  const attachment = index % 6; // 6 unique designs: pushpin, clips, tape, twin pins, binder clip, corner tab

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{
        duration: 0.32,
        delay: Math.min(index * 0.05, 0.25),
        ease: [0.22, 1, 0.36, 1],
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative pt-2"
    >
      {/* Colored backing sheet (tilted behind main obsidian card) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 top-2 rounded-2xl transition-transform duration-200 ${backTilt}`}
        style={{
          backgroundColor: theme.color,
          opacity: hovered ? 0.35 : 0.16,
          transform: hovered ? 'translate(-4px, 5px) rotate(-2deg)' : undefined,
        }}
      />

      {/* Foreground obsidian rose-gold card */}
      <div
        className="group relative flex h-full flex-col justify-between rounded-2xl border border-[#2A2229] bg-[#101016] p-5 md:bg-[#101016]/95 md:backdrop-blur-sm transition-[transform,border-color,box-shadow] duration-200 ease-out hover:border-[#E8C4B0]/60"
        style={{
          transform: hovered ? 'translateY(-4px)' : 'translateY(0px)',
          boxShadow: hovered
            ? '0 20px 38px -12px rgba(232, 196, 176, 0.18)'
            : '0 8px 20px -6px rgba(0, 0, 0, 0.5)',
        }}
      >
        {/* Top attachment: 6 unique stationery styles */}
        {attachment === 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-2.5 right-5 h-5 w-5 rounded-full border-2 border-[#141413] shadow-sm"
            style={{ backgroundColor: theme.color }}
          />
        )}
        {attachment === 1 && (
          <div aria-hidden="true" className="absolute -top-3 right-6 flex gap-1.5">
            <span className="h-6 w-2 rounded-full border-2 border-[#6B6861] bg-transparent" />
            <span className="h-6 w-2 rounded-full border-2 border-[#6B6861] bg-transparent" />
          </div>
        )}
        {attachment === 2 && (
          <span
            aria-hidden="true"
            className="absolute -top-2.5 right-6 h-4 w-16 -rotate-2 border border-[#141413]/15 bg-[#EFE8D8]/90 shadow-xs"
          />
        )}
        {attachment === 3 && (
          <div
            aria-hidden="true"
            className="absolute -top-1 right-6 flex items-start gap-0.5"
          >
            <span
              className="h-7 w-4 rounded-b-sm border border-[#141413]/25 shadow-xs"
              style={{
                backgroundColor: theme.color,
                clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%)',
              }}
            />
          </div>
        )}
        {attachment === 4 && (
          <div
            aria-hidden="true"
            className="absolute -top-3 left-1/2 flex -translate-x-1/2 flex-col items-center"
          >
            <span className="h-2.5 w-3.5 rounded-t-full border-2 border-[#141413]" />
            <span className="h-2 w-7 rounded-sm border-2 border-[#141413] bg-[#141413]" />
          </div>
        )}
        {attachment === 5 && (
          <span
            aria-hidden="true"
            className="absolute -top-2 left-6 h-4 w-12 rotate-3 border border-[#141413]/20"
            style={{ backgroundColor: theme.bgTint }}
          />
        )}

        <div>
          {/* Index card header row + thin colored rule */}
          <div
            className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5"
            style={{ borderColor: `${theme.color}55` }}
          >
            <span
              className="font-mono text-[11px] font-bold uppercase tracking-wider"
              style={{ color: theme.color }}
            >
              {event.category}
            </span>

            <div className="flex items-center gap-2">
              {event.status === 'live' && (
                <span className="live-badge-glow rounded-full bg-[#DC2626] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-white">
                  Live Now
                </span>
              )}
              <span className="font-mono text-[11px] font-semibold text-[#F2D9A6]">
                Closes {event.deadline}
              </span>
            </div>
          </div>

          {getSiteOverrides(event.id).bannerImage && (
            <Link to={`/event/${event.id}`} className="mt-3 block overflow-hidden rounded-lg border border-[#2A2229]">
              <img
                src={getSiteOverrides(event.id).bannerImage}
                alt={`${event.title} banner`}
                className="h-36 w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </Link>
          )}

          <Link to={`/event/${event.id}`} className="mt-3 block">
            <h2 className="font-serif text-xl font-bold tracking-[-0.02em] text-[#F4E9E4] decoration-[#E8C4B0] decoration-1 underline-offset-4 group-hover:underline">
              {event.title}
            </h2>
          </Link>
          <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#B89AA2]">
            {event.tagline}
          </p>

          {/* Clean numbered / ruled note lines */}
          <ol className="mt-3.5 space-y-1.5 border-t border-dashed border-[#2A2229] pt-3 font-mono text-[11px] text-[#B89AA2]">
            <li>
              <span className="text-[#B89AA2]">1. When: </span>
              <span className="font-semibold text-[#F4E9E4]">{event.date}</span>
            </li>
            <li className="truncate">
              <span className="text-[#B89AA2]">2. Where: </span>
              <span className="font-semibold text-[#F4E9E4]">{event.venueName}</span>
            </li>
            <li className="flex items-center justify-between">
              <span>
                <span className="text-[#B89AA2]">3. Prize: </span>
                <span className="font-semibold text-[#F2D9A6]">
                  {event.prize ?? 'Certificates'}
                </span>
              </span>
              <span className="font-semibold text-[#E8C4B0]">
                {seatsLeft} seats left
              </span>
            </li>
          </ol>
        </div>

        {/* Actions */}
        <div className="mt-4 flex items-center justify-between gap-2 pt-2">
          <Link
            to={`/event/${event.id}`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8C4B0] px-3.5 py-2 text-xs font-semibold text-[#07070A] transition-[background-color,transform] duration-150 hover:bg-[#F2D9A6] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E8C4B0]"
          >
            Register <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <div className="flex items-center gap-1.5">
            <a
              href={getGoogleCalendarUrl(event)}
              target="_blank"
              rel="noopener noreferrer"
              title="Add to Google Calendar"
              aria-label={`Add ${event.title} to Google Calendar`}
              className="rounded-lg border border-[#2A2229] bg-[#07070A] p-2 text-[#B89AA2] transition-[border-color,color,transform] duration-150 hover:border-[#E8C4B0] hover:text-[#E8C4B0] active:scale-[0.95]"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
            </a>
            <ShareMenu event={event} compact />
          </div>
        </div>
      </div>
    </motion.div>
  );
}
