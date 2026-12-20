import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getStaffHomePath } from '../utils/roleRouting';
import { getEventPath } from '../utils/eventSlug';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  Edit3,
  MapPin,
  Radio,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import { BietEmblem, UnicsLogo, VyomaLogo } from '../components/BrandLogos';
const LandingContentEditor = lazy(() =>
  import('../components/LandingContentEditor').then((m) => ({ default: m.LandingContentEditor }))
);
import {
  canEditSiteContent,
  DEFAULT_ABOUT_HEADING,
  getSiteOverrides,
} from '../utils/siteContent';

function HeroCountdown({ targetIso }: { targetIso: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.max(0, new Date(targetIso).getTime() - now);
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff % 86400000) / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const tiles = [
    { val: pad(d), label: 'Days' },
    { val: pad(h), label: 'Hours' },
    { val: pad(m), label: 'Min' },
    { val: pad(s), label: 'Sec' },
  ];

  return (
    <div
      aria-label="Event countdown"
      className="relative mt-7 grid grid-cols-4 gap-2.5 sm:gap-4"
    >
      {tiles.map((tile) => (
        <div
          key={tile.label}
          className="flex min-w-[66px] flex-col items-center rounded-xl border border-[#2A2229] bg-[#101015]/90 px-3 py-2.5 sm:min-w-[84px] sm:py-3"
        >
          <span className="font-mono text-2xl font-bold text-[#F2D9A6] sm:text-3xl">
            {tile.val}
          </span>
          <span className="mt-0.5 font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
            {tile.label}
          </span>
        </div>
      ))}
    </div>
  );
}

export function HomePage() {
  const { currentUser, events, submissions, updateEvent, notify } = useCampus();
  const navigate = useNavigate();
  const scrollBarRef = useRef<HTMLDivElement | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [editorTab, setEditorTab] = useState<'hero' | 'rounds' | 'prizes' | 'faqs' | null>(null);

  useEffect(() => {
    const onScroll = () => {
      if (!scrollBarRef.current) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      scrollBarRef.current.style.transform = `scaleX(${progress})`;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const staffPath = getStaffHomePath(currentUser.role);
    if (!staffPath) return;
    if (sessionStorage.getItem('incepta_role_entry_routed') === currentUser.id) return;
    sessionStorage.setItem('incepta_role_entry_routed', currentUser.id);
    navigate(staffPath, { replace: true });
  }, [currentUser, navigate]);

  const canEdit = canEditSiteContent(currentUser);

  const rawMainEvent = useMemo(
    () => events.find((e) => e.id === 'evt-hackbiet') ?? events[0],
    [events]
  );

  const mainEvent = useMemo(() => {
    if (!rawMainEvent) return undefined;
    return { ...getSiteOverrides(rawMainEvent.id), ...rawMainEvent };
  }, [rawMainEvent]);

  const siteTitle =
    mainEvent?.title && !/hack\s*biet/i.test(mainEvent.title) ? mainEvent.title : 'INCEPTA';
  const aboutHeading = mainEvent?.aboutHeading || DEFAULT_ABOUT_HEADING;

  const notices = useMemo(
    () =>
      events.flatMap((e) =>
        e.announcements.map((a) => ({ ...a, eventTitle: e.title, eventId: e.id }))
      ),
    [events]
  );

  const topFive = useMemo(() => {
    return [...submissions]
      .filter((s) => !mainEvent || s.eventId === mainEvent.id)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
      .slice(0, 5);
  }, [submissions, mainEvent]);

  const faqs = useMemo(() => {
    return Array.isArray(mainEvent?.faqs) ? mainEvent.faqs : [];
  }, [mainEvent]);

  // Editor state is managed via editorTab + LandingContentEditor

  return (
    <div className="relative z-10 pb-20 md:pb-8">
      {/* Scroll Progress */}
      <div
        ref={scrollBarRef}
        style={{ transform: 'scaleX(0)' }}
        className="fixed left-0 right-0 top-0 z-50 h-0.5 origin-left bg-[#E8C4B0] will-change-transform"
        aria-hidden="true"
      />

      {/* 1. FULL-SCREEN HERO */}
      <section className="relative flex min-h-[calc(100dvh-3.5rem)] flex-col items-center justify-center overflow-hidden border-b border-[#2A2229] px-4 py-12 text-center sm:px-6 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none hidden sm:block absolute top-1/4 h-72 w-80 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(232,196,176,0.18)_0%,rgba(201,139,155,0.08)_45%,transparent_72%)] blur-3xl sm:h-96 sm:w-[38rem]"
        />

        <span className="relative inline-flex items-center gap-2 rounded-full border border-[#E8C4B0]/30 bg-[#101015]/80 px-4 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-[#F2D9A6]">
          <Sparkles className="h-3 w-3" />{' '}
          {(mainEvent && getSiteOverrides(mainEvent.id).heroBadge) ||
            'BIET Davangere • Presented By UniCS'}
        </span>

        <h1 className="relative mt-4 font-serif text-5xl font-bold tracking-[0.14em] text-[#F4E9E4] sm:text-7xl lg:text-8xl">
          {siteTitle}
        </h1>

        <div className="vyoma-hero-logo relative mt-3 flex justify-center">
          <VyomaLogo className="w-[62vw] max-w-[520px] h-auto" />
        </div>

        <p className="relative mt-3 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-[#B89AA2] sm:text-base">
          {mainEvent?.tagline ??
            'Flagship Campus Innovation & Tech Event Conducted by Vyoma'}
        </p>

        {/* Plain-text Date + Venue Chips */}
        <div className="relative mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2229] bg-[#101015] px-3.5 py-1.5 font-mono text-xs text-[#F4E9E4]">
            <Calendar className="h-3.5 w-3.5 text-[#E8C4B0]" />
            {mainEvent?.date ?? '12 Dec, 9:30 AM'}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2229] bg-[#101015] px-3.5 py-1.5 font-mono text-xs text-[#F4E9E4]">
            <MapPin className="h-3.5 w-3.5 text-[#C98B9B]" />
            {mainEvent?.venueName ?? 'BIET Administrative Block'}, BIET Davangere
          </span>
        </div>

        {/* Event Concluded Badge */}
        <div className="relative mt-6 inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-950/30 px-4 py-1.5 font-mono text-xs font-semibold text-emerald-300">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          INCEPTA 2026 Concluded &bull; Registrations Closed
        </div>

        {/* Primary CTA */}
        <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/verify"
            className="inline-flex items-center gap-2 rounded-full bg-[#E8C4B0] px-7 py-3 text-sm font-bold text-[#07070A] shadow-lg transition-[transform,background-color] duration-150 ease-out hover:-translate-y-0.5 hover:bg-[#F2D9A6] active:scale-[0.97]"
          >
            Verify Certificate <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/feedback"
            className="inline-flex items-center gap-2 rounded-full border border-[#2A2229] bg-[#101015] px-6 py-3 text-sm font-semibold text-[#F4E9E4] transition-colors hover:border-[#E8C4B0]"
          >
            Share Feedback
          </Link>
        </div>

        {/* 1st IQAC, 2nd College, 3rd Forum, 4th Team, 5th IIC Logo Strip */}
        <div className="relative mt-10 flex flex-wrap items-center justify-center gap-4 rounded-2xl border border-[#2A2229] bg-[#101015]/75 px-6 py-4">
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full sm:h-24 sm:w-24">
            <img
              src="/brand/iqac.jpg"
              alt="IQAC - Internal Quality Assurance Cell, BIET Davangere"
              className="h-full w-full bg-transparent object-contain scale-[1.82] translate-x-[5%] translate-y-[12%] select-none"
            />
          </div>
          <span className="hidden h-12 w-px bg-[#2A2229] sm:block" aria-hidden="true" />
          <BietEmblem className="h-20 w-20 shrink-0 sm:h-24 sm:w-24" />
          <span className="hidden h-12 w-px bg-[#2A2229] sm:block" aria-hidden="true" />
          <VyomaLogo className="h-16 w-auto shrink-0 sm:h-20" />
          <span className="hidden h-12 w-px bg-[#2A2229] sm:block" aria-hidden="true" />
          <UnicsLogo className="h-20 w-20 shrink-0 sm:h-24 sm:w-24" />
          <span className="hidden h-12 w-px bg-[#2A2229] sm:block" aria-hidden="true" />
          <div className="h-16 shrink-0 overflow-hidden rounded-lg sm:h-20">
            <img
              src="/brand/iic.jpg"
              alt="Institution's Innovation Council (Ministry of HRD Initiative)"
              className="h-full w-auto object-contain select-none"
            />
          </div>
          <div className="w-full text-center pt-1">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-[#C98B9B]">
              IQAC &bull; BIET Davangere &bull; Team Vyoma &bull; UniCS Forum (Beyond Academics) &bull; Institution&apos;s Innovation Council
            </span>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-20 px-4 pt-16 sm:px-6 lg:px-8">
        {canEdit && editorTab && mainEvent && (
          <Suspense fallback={null}>
            <LandingContentEditor
              event={mainEvent}
              initialTab={editorTab}
              onSave={updateEvent}
              onClose={() => setEditorTab(null)}
              notify={notify}
            />
          </Suspense>
        )}

        {/* 2. ABOUT INCEPTA (Two-column block + key facts) */}
        <section
          aria-labelledby="thanks-heading"
          className="mx-auto max-w-3xl rounded-2xl border border-[#2A2229] bg-[#0B0A0F] p-6 sm:p-10 shadow-xl space-y-4 text-[#D0BCC2] leading-relaxed"
        >
          <h2 id="thanks-heading" className="font-serif text-2xl sm:text-3xl font-bold text-[#F4E9E4]">
            Thank You for Making INCEPTA a Grand Success!
          </h2>
          <p className="text-sm sm:text-base">
            As <strong className="text-[#F4E9E4]">INCEPTA</strong> (December 8–10, 2026) comes to a close at SSM Culture Hall, BIET Davangere, we extend our heartfelt gratitude to everyone who made these three days truly unforgettable.
          </p>
          <p className="text-sm sm:text-base">
            <strong className="text-[#E8C4B0]">To our participants</strong> — thank you for bringing your energy, curiosity, teamwork, and sportsmanship into every single round. Your enthusiasm and active involvement turned this event into something far more meaningful than we could have imagined. Congratulations to all the winners, and sincere appreciation to every participant for giving your very best!
          </p>
          <p className="text-sm sm:text-base">
            <strong className="text-[#E8C4B0]">To our volunteers</strong> — thank you for your tireless dedication behind the scenes. Your coordination, readiness to step up, and passion kept everything running seamlessly from start to finish.
          </p>
          <p className="text-sm sm:text-base">
            Your support and trust in us are what drive our community forward. Keep learning, keep innovating, and we look forward to seeing you at our next milestone!
          </p>
          <div className="pt-4 border-t border-[#2A2229] text-sm text-[#B89AA2]">
            <strong className="text-[#F4E9E4]">With deepest appreciation,</strong>
            <br />
            <strong className="text-[#E8C4B0]">VYOMA &amp; UniCS Forum</strong>
            <br />
            Bapuji Institute of Engineering &amp; Technology (BIET), Davangere
          </div>
        </section>

        <section aria-labelledby="about-heading" className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className="font-mono text-xs uppercase tracking-widest text-[#C98B9B]">
              About {siteTitle}
            </span>
            <h2 id="about-heading" className="font-serif text-3xl font-bold text-[#F4E9E4] sm:text-4xl">
              {aboutHeading}
            </h2>
            <p className="text-sm leading-relaxed text-[#B89AA2]">
              {mainEvent?.description ??
                'Build a working software or hardware prototype around Campus Sustainability, EdTech, or FinTech — conducted by Vyoma at BIET Davangere.'}
            </p>
            <p className="font-mono text-xs text-[#E8C4B0]">
              Venue: {mainEvent?.venueName ?? 'BIET Workshop'} &bull; BIET Campus, Shamanur Road, Davangere
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:col-span-6">
            {[
              {
                label: 'Team Size',
                value: `${mainEvent?.teamMin ?? 2}–${mainEvent?.teamMax ?? 4} Members`,
                icon: Users,
                span: false,
                detail: '',
              },
              {
                label: 'Registration Fee',
                value:
                  (mainEvent?.studentFee ?? 0) === 0
                    ? 'Open to All Colleges (Free)'
                    : `₹${mainEvent?.studentFee} / Team`,
                icon: Sparkles,
                span: false,
                detail: '',
              },
              {
                label: 'Prize Pool & Recognition',
                value: mainEvent?.prize || 'To Be Announced',
                icon: Trophy,
                span: true,
                detail:
                  'Includes Cash Prizes for Winning Teams, Track Awards, Runner-Up Honors & Official E-Certificates for All Participants.',
              },
            ].map((fact) => (
              <div
                key={fact.label}
                className={`rounded-2xl border border-[#2A2229] bg-[#101015] p-5 ${
                  fact.span ? 'col-span-2' : ''
                }`}
              >
                <fact.icon className="h-5 w-5 text-[#E8C4B0]" />
                <div className="mt-3 font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
                  {fact.label}
                </div>
                <div className="mt-1 font-sans text-lg font-bold tracking-tight tabular-nums text-[#F4E9E4]">
                  {fact.value}
                </div>
                {fact.detail && (
                  <p className="mt-2 text-xs leading-relaxed text-[#B89AA2]">
                    {fact.detail}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* 3. VERTICAL TIMELINE FOR ROUNDS */}
        <section aria-labelledby="timeline-heading">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2A2229] pb-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#C98B9B]">
                Competition Flow
              </span>
              <h2 id="timeline-heading" className="mt-1 font-serif text-3xl font-bold text-[#F4E9E4]">
                Rounds &amp; Milestones
              </h2>
            </div>
            <div className="flex items-center gap-3">
              {canEdit && mainEvent && (
                <button
                  type="button"
                  onClick={() => setEditorTab('rounds')}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C4B0]/50 bg-[#101015] px-3.5 py-1.5 font-mono text-xs font-semibold text-[#F2D9A6] hover:border-[#E8C4B0]"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit Rounds
                </button>
              )}
              <Link to="/schedule" className="font-mono text-xs text-[#E8C4B0] hover:underline">
                Full Fest Schedule →
              </Link>
            </div>
          </div>

          <ol className="relative mt-8 ml-3 space-y-6 border-l border-[#2A2229] pl-7">
            {(mainEvent?.rounds ?? []).map((r, idx) => {
              const isLive = r.status === 'live';
              const isDone = r.status === 'ended';
              return (
                <li key={r.id} className="relative rounded-2xl border border-[#2A2229] bg-[#101015] p-5">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[35px] top-6 h-3.5 w-3.5 rounded-full border-2 border-[#07070A] ${
                      isLive
                        ? 'bg-[#F2D9A6] shadow-[0_0_12px_rgba(242,217,166,0.7)]'
                        : isDone
                          ? 'bg-[#E8C4B0]'
                          : 'bg-[#8A6B73]'
                    }`}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold uppercase text-[#E8C4B0]">
                      {/session/i.test(r.title) ? 'Session' : `Stage 0${idx + 1}`} &bull; {r.type}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                        isLive
                          ? 'bg-[#F2D9A6] text-[#07070A]'
                          : isDone
                            ? 'border border-[#E8C4B0]/40 text-[#E8C4B0]'
                            : 'border border-[#2A2229] text-[#B89AA2]'
                      }`}
                    >
                      {isDone ? 'Done' : r.status}
                    </span>
                  </div>
                  <h3 className="mt-2 font-serif text-xl font-bold text-[#F4E9E4]">
                    {r.title}
                  </h3>
                  <p className="mt-1 text-xs text-[#B89AA2]">{r.description}</p>
                  <div className="mt-3 font-mono text-[11px] text-[#F2D9A6]">
                    Duration: {r.durationMinutes} mins{r.maxScore > 0 ? ` • Max Score: ${r.maxScore} pts` : ''}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        {/* 5. ANNOUNCEMENTS (Live ticker + list) */}
        <section aria-labelledby="announcements-heading">
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#C98B9B]">
                Live Feed
              </span>
              <h2 id="announcements-heading" className="mt-1 font-serif text-3xl font-bold text-[#F4E9E4]">
                Announcements
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C4B0]/30 bg-[#101015] px-3 py-1 font-mono text-[10px] uppercase text-[#F2D9A6]">
              <Radio className="h-3 w-3 animate-pulse" /> {notices.length} Updates
            </span>
          </div>

          <div className="mt-4 overflow-hidden rounded-xl border border-[#2A2229] bg-[#101015] py-2.5">
            <div className="marquee-track flex gap-10 whitespace-nowrap font-mono text-xs text-[#E8C4B0]">
              {(notices.length > 0 ? notices : [{ id: '0', eventTitle: 'INCEPTA', message: 'Registrations open at BIET Davangere.' }]).map((n, idx) => (
                <span key={`${n.id}-${idx}`}>
                  &#10022; [{n.eventTitle}] {n.message}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {notices.slice(0, 4).map((n) => (
              <div
                key={n.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2A2229] bg-[#101015] px-5 py-3.5"
              >
                <div>
                  <span className="font-mono text-[10px] uppercase text-[#F2D9A6]">
                    {n.eventTitle} &bull; {n.createdAt}
                  </span>
                  <p className="text-sm font-medium text-[#F4E9E4]">{n.title} — {n.message}</p>
                </div>
                <Link
                  to={getEventPath(n.eventId)}
                  className="font-mono text-xs text-[#E8C4B0] hover:underline"
                >
                  Details →
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* 6. LIVE LEADERBOARD PREVIEW (Top 5) */}
        <section aria-labelledby="leaderboard-heading">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#C98B9B]">
                Standings
              </span>
              <h2 id="leaderboard-heading" className="mt-1 font-serif text-3xl font-bold text-[#F4E9E4]">
                Live Leaderboard Preview
              </h2>
            </div>
            <Link
              to="/live"
              className="rounded-full border border-[#E8C4B0]/40 bg-[#101015] px-4 py-1.5 font-mono text-xs text-[#E8C4B0] hover:bg-[#E8C4B0] hover:text-[#07070A]"
            >
              Open Full /live Board →
            </Link>
          </div>

          <div className="mt-5 overflow-hidden rounded-2xl border border-[#2A2229] bg-[#101015]">
            {!mainEvent?.leaderboardPublished ? (
              <p className="p-8 text-center text-xs text-[#B89AA2]">
                Results will appear here once published by the Superadmin.
              </p>
            ) : topFive.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#B89AA2]">
                Submissions will appear here once jury scoring begins.
              </p>
            ) : (
              <ul className="divide-y divide-[#2A2229]">
                {topFive.map((s, idx) => (
                  <li key={s.id} className="flex items-center justify-between px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-bold text-[#F2D9A6]">
                        0{idx + 1}
                      </span>
                      <span className="font-medium text-[#F4E9E4]">{s.teamName}</span>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#E8C4B0]">
                      {s.score ?? 0} pts
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* THE ORGANIZERS */}
        {/* 7. FAQ ACCORDION (controlled via Organizer Desk) */}
        {faqs.length > 0 && (
        <section aria-labelledby="faq-heading">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#C98B9B]">
                Questions
              </span>
              <h2 id="faq-heading" className="mt-1 font-serif text-3xl font-bold text-[#F4E9E4]">
                Frequently Asked
              </h2>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={`${item.q}-${idx}`}
                  className="rounded-xl border border-[#2A2229] bg-[#101015]"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[#F4E9E4]"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#E8C4B0] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[#2A2229] px-5 py-3.5 text-xs leading-relaxed text-[#B89AA2]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
        )}

        {/* 8. FINAL BIG REGISTER CTA STRIP */}
        <section className="rounded-3xl border border-[#E8C4B0]/30 bg-gradient-to-r from-[#101015] via-[#18131A] to-[#101015] p-8 text-center sm:p-12">
          <span className="font-mono text-xs uppercase tracking-widest text-[#F2D9A6]">
            Limited Team Slots
          </span>
          <h2 className="mt-2 font-serif text-3xl font-bold text-[#F4E9E4] sm:text-5xl">
            Ready to build at {siteTitle}?
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-xs text-[#B89AA2] sm:text-sm">
            Complete the 4-step team registration, pay via UPI, and download your QR pass card.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full bg-[#E8C4B0] px-8 py-3.5 text-sm font-bold text-[#07070A] transition-transform hover:-translate-y-0.5 hover:bg-[#F2D9A6]"
            >
              Start Registration <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/tickets"
              className="inline-flex items-center gap-2 rounded-full border border-[#2A2229] bg-[#07070A] px-6 py-3.5 text-sm font-semibold text-[#F4E9E4] hover:border-[#E8C4B0]"
            >
              View My Pass
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
