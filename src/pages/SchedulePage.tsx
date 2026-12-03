import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, MapPin, Trophy, Gift, Utensils, ArrowRight } from 'lucide-react';
import { useCampus } from '../store/CampusContext';

interface ScheduleItem {
  id: string;
  day: 1 | 2;
  timeSlot: string;
  title: string;
  category: 'Hackathon' | 'Cultural' | 'Gaming' | 'Workshop' | 'General';
  venue: string;
  venueId: string;
  description: string;
  eventId?: string;
  prize?: string;
  providesKit?: boolean;
  providesMeal?: boolean;
  mealType?: string;
  isKeynote?: boolean;
}

const SCHEDULE_ITEMS: ScheduleItem[] = [
  // DAY 1
  {
    id: 's-1',
    day: 1,
    timeSlot: '08:30 AM – 09:30 AM',
    title: 'Fest Check-In & Welcome Kit Distribution',
    category: 'General',
    venue: 'BIET Administrative Block Entrance',
    venueId: 'v-admin',
    description: 'Reporting desk for all registered students and external participant teams. Collect ID badges and official fest kits.',
    providesKit: true,
  },
  {
    id: 's-2',
    day: 1,
    timeSlot: '09:30 AM – 10:30 AM',
    title: 'Grand Inauguration & Keynote Address',
    category: 'General',
    venue: 'Main Auditorium',
    venueId: 'v-audi',
    description: 'Welcome address by Principal Dr. H. B. Aravinda & Chief Guest from Google & Intel.',
    isKeynote: true,
  },
  {
    id: 's-3',
    day: 1,
    timeSlot: '10:30 AM – 10:30 AM (Next Day)',
    title: 'INCEPTA: Flagship Event Kickoff (Conducted by Vyoma)',
    category: 'Hackathon',
    venue: 'BIET Workshop Lab 3',
    venueId: 'v-mech',
    description: 'Round 1 begins! Teams start prototyping software & AI solutions. Problem statements revealed.',
    eventId: 'evt-hackbiet',
    prize: '₹35,000 Pool',
    providesKit: true,
    providesMeal: true,
    mealType: 'Dinner, Midnight Coffee & Breakfast',
  },
  {
    id: 's-4',
    day: 1,
    timeSlot: '11:30 AM – 02:00 PM',
    title: 'Hands-on AI Agents Workshop',
    category: 'Workshop',
    venue: 'Admin Block Seminar Hall',
    venueId: 'v-admin',
    description: 'Build local autonomous agents with Ollama and Node.js. Hands-on coding session.',
    eventId: 'evt-ai-workshop',
    prize: 'Certificate of Excellence',
  },
  {
    id: 's-5',
    day: 1,
    timeSlot: '01:30 PM – 02:30 PM',
    title: 'Networking Lunch',
    category: 'General',
    venue: 'Campus Food Court',
    venueId: 'v-plaza',
    description: 'Lunch served for all registered participants and delegates.',
    providesMeal: true,
  },
  {
    id: 's-6',
    day: 1,
    timeSlot: '02:30 PM – 05:30 PM',
    title: 'Campus Cipher Hunt: Tech Treasure Hunt',
    category: 'Gaming',
    venue: 'BIET Road Plaza & Library Greens',
    venueId: 'v-plaza',
    description: 'Campus-wide cryptographic puzzle solving and QR riddle hunt across collegiate landmarks.',
    eventId: 'evt-cipher-hunt',
    prize: '₹8,000',
  },
  {
    id: 's-7',
    day: 1,
    timeSlot: '05:30 PM – 09:00 PM',
    title: 'BIET Valorant Esports Cup: Qualifiers',
    category: 'Gaming',
    venue: 'CS Gaming Arena - Block 2',
    venueId: 'v-cs',
    description: '5v5 tactical shooter knockout bracket. High-speed LAN server setup.',
    eventId: 'evt-valorant',
    prize: '₹12,000',
  },

  // DAY 2
  {
    id: 's-8',
    day: 2,
    timeSlot: '09:00 AM – 10:30 AM',
    title: 'INCEPTA: Final Jury Pitch & Demos',
    category: 'Hackathon',
    venue: 'BIET Workshop Lab 3',
    venueId: 'v-mech',
    description: 'Top 10 shortlisted hackathon teams pitch to industry judges on stage.',
    eventId: 'evt-hackbiet',
    prize: '₹35,000 Pool',
  },
  {
    id: 's-9',
    day: 2,
    timeSlot: '10:30 AM – 02:00 PM',
    title: 'StepUp: Street & Classical Dance Showdown',
    category: 'Cultural',
    venue: 'Central Courtyard Stage',
    venueId: 'v-court',
    description: 'Solo and crew dance showdown. Live judging and high-voltage choreography.',
    eventId: 'evt-groove-fest',
    prize: '₹15,000',
  },
  {
    id: 's-10',
    day: 2,
    timeSlot: '02:30 PM – 05:30 PM',
    title: 'Valorant Cup: Grand Finals (Best of 5)',
    category: 'Gaming',
    venue: 'Main Auditorium Giant Screen',
    venueId: 'v-audi',
    description: 'Grand finals streamed live to auditorium audience with live shoutcasting.',
    eventId: 'evt-valorant',
    prize: '₹12,000',
  },
  {
    id: 's-11',
    day: 2,
    timeSlot: '06:00 PM – 10:30 PM',
    title: 'Utsav: Battle of the Bands & Rock Night',
    category: 'Cultural',
    venue: 'Central Courtyard Open Air Arena',
    venueId: 'v-court',
    description: 'Inter-collegiate battle of acoustic, fusion & metal bands followed by celebrity DJ night.',
    eventId: 'evt-neon-beats',
    prize: '₹20,000',
  },
  {
    id: 's-12',
    day: 2,
    timeSlot: '10:30 PM – 11:00 PM',
    title: 'Valedictory & Prize Distribution Ceremony',
    category: 'General',
    venue: 'Central Courtyard Open Air Arena',
    venueId: 'v-court',
    description: 'Awarding of trophies, cash prizes, and championship shields to college winners.',
  },
];

export function SchedulePage() {
  const { events } = useCampus();
  const [activeDay, setActiveDay] = useState<1 | 2>(1);
  const [filterCat, setFilterCat] = useState<string>('All');

  const filteredItems = SCHEDULE_ITEMS.filter((item) => {
    if (item.day !== activeDay) return false;
    if (filterCat !== 'All' && item.category !== filterCat) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 animate-fade-up space-y-8">
      {/* Header */}
      <div className="border-b border-[#2A2229] pb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-[#E8C4B0] flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" /> Official Campus Timeline
          </span>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-[#F4E9E4]">
            INCEPTA Schedule &amp; Itinerary
          </h1>
          <p className="mt-1 text-sm text-[#B89AA2]">
            Day-by-day venue timeline for INCEPTA, cultural showdowns, esports &amp; workshops.
          </p>
        </div>

        {/* Day Toggle */}
        <div className="flex bg-[#101015] p-1 rounded-xl border border-[#2A2229]">
          <button
            onClick={() => setActiveDay(1)}
            className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${
              activeDay === 1
                ? 'bg-[#E8C4B0] text-[#07070A] shadow-sm'
                : 'text-[#B89AA2] hover:text-[#F4E9E4]'
            }`}
          >
            Day 1: Dec 12 (Tech &amp; Hack)
          </button>
          <button
            onClick={() => setActiveDay(2)}
            className={`px-5 py-2 rounded-lg text-xs font-bold transition-all ${
              activeDay === 2
                ? 'bg-[#E8C4B0] text-[#07070A] shadow-sm'
                : 'text-[#B89AA2] hover:text-[#F4E9E4]'
            }`}
          >
            Day 2: Dec 13 (Cultural Finale)
          </button>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap gap-2 text-xs">
        {['All', 'Hackathon', 'Cultural', 'Gaming', 'Workshop', 'General'].map((cat) => (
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

      {/* Timeline List */}
      <div className="relative border-l-2 border-[#2A2229] ml-4 md:ml-6 pl-6 md:pl-8 space-y-6">
        {filteredItems.map((item) => {
          const liveEvent = item.eventId ? events.find((e) => e.id === item.eventId) : null;
          return (
            <div key={item.id} className="relative group">
              {/* Dot */}
              <div className="absolute -left-[31px] md:-left-[39px] top-1.5 w-4 h-4 rounded-full border-2 border-[#2A2229] bg-[#07070A] group-hover:bg-[#E8C4B0] group-hover:border-[#E8C4B0] transition-colors" />

              {/* Card */}
              <div className="bg-[#101015] border border-[#2A2229] p-5 rounded-2xl hover:border-[#E8C4B0]/40 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#2A2229]/80">
                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#E8C4B0]">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{item.timeSlot}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.prize && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 px-2.5 py-0.5 rounded-full">
                        <Trophy className="w-3 h-3" /> {item.prize}
                      </span>
                    )}
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-[#18151D] text-[#C8B2B9] border border-[#2A2229] rounded">
                      {item.category}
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

                    {item.providesKit && (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#F2D9A6] bg-[#F2D9A6]/10 border border-[#F2D9A6]/25 px-2 py-0.5 rounded">
                        <Gift className="w-3 h-3 text-[#F2D9A6]" /> Welcome Kit
                      </span>
                    )}

                    {item.providesMeal && (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-rose-300 bg-rose-500/10 border border-rose-500/25 px-2 py-0.5 rounded">
                        <Utensils className="w-3 h-3 text-rose-300" /> Meal Token
                      </span>
                    )}
                  </div>

                  {liveEvent && (
                    <Link
                      to={`/event/${liveEvent.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#E8C4B0] hover:text-[#F2D9A6] hover:underline"
                    >
                      Event Details <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
