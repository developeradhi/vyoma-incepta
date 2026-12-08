import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  MapPin,
  Ticket as TicketIcon,
  Trophy,
  Sparkles,
  Users,
  QrCode,
  Clock,
  CreditCard,
  AlertTriangle,
} from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import { ConfettiBurst } from '../components/ConfettiBurst';
import { ShareMenu } from '../components/ShareMenu';
import { TeamQrTicket } from '../components/TeamQrTicket';
import { FlipClockUnit } from '../components/FlipClockUnit';
import { UpiPaymentModal } from '../components/UpiPaymentModal';
import { CATEGORY_THEME } from '../data/seed';
import { resolveEventIdFromSlug } from '../utils/eventSlug';

function useEventCountdown(targetIso: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = Math.max(0, new Date(targetIso).getTime() - now);
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return {
    d: pad(diff / 86400000),
    h: pad((diff % 86400000) / 3600000),
    m: pad((diff % 3600000) / 60000),
    s: pad((diff % 60000) / 1000),
  };
}

function parseDeadlineMs(deadline?: string, startIso?: string): number | null {
  if (!deadline) return null;
  const trimmed = deadline.trim();
  if (!trimmed) return null;
  const direct = Date.parse(trimmed);
  if (!Number.isNaN(direct)) return direct;
  const refYear = startIso ? new Date(startIso).getFullYear() : new Date().getFullYear();
  const normalized = trimmed.replace(',', '');
  const withYear = Date.parse(`${normalized} ${refYear} GMT+0530`);
  return Number.isNaN(withYear) ? null : withYear;
}

export function EventDetailPage() {
  const { id: rawId } = useParams();
  const navigate = useNavigate();
  const id = resolveEventIdFromSlug(rawId);
  const { events, tickets, submissions, payments, currentUser, notify, refreshBootstrap } = useCampus();
  const event = events.find((e) => e.id === id);

  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [notFoundCountdown, setNotFoundCountdown] = useState(5);
  const countdown = useEventCountdown(event?.startIso ?? '2026-12-12T09:30:00+05:30');

  const eventTickets = event ? tickets.filter((t) => t.eventId === event.id) : [];
  const myTicket = currentUser
    ? eventTickets.find((t) => t.userId === currentUser.id)
    : undefined;
  const myPayment = myTicket ? payments.find((p) => p.ticketId === myTicket.id) : undefined;

  // Auto-detect approval in real time: trigger celebration & update pass instantly
  const prevStatusRef = useRef(myTicket?.status);
  useEffect(() => {
    if (prevStatusRef.current === 'pending' && myTicket?.status === 'confirmed') {
      setConfettiTrigger((c) => c + 1);
      notify('🎉 Payment approved by administrator! Your event QR pass is ready.');
    }
    prevStatusRef.current = myTicket?.status;
  }, [myTicket?.status, notify]);

  // Fast auto-refresh polling when payment approval is pending
  useEffect(() => {
    if (myTicket?.status !== 'pending') return;
    const pollTimer = setInterval(() => {
      if (!document.hidden) {
        refreshBootstrap();
      }
    }, 2000);
    return () => clearInterval(pollTimer);
  }, [myTicket?.status, refreshBootstrap]);

  useEffect(() => {
    if (event || rawId === 'evt-hackbiet') return;
    const interval = setInterval(() => {
      setNotFoundCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    const timeout = setTimeout(() => {
      navigate('/', { replace: true });
    }, 5000);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [event, rawId, navigate]);

  if (rawId === 'evt-hackbiet') {
    return <Navigate to="/event/incepta" replace />;
  }

  if (!event) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-8 shadow-xl space-y-4">
          <span className="inline-block rounded-full border border-[#E8C4B0]/30 bg-[#18151D] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#E8C4B0]">
            404 • Event Not Found
          </span>
          <h1 className="font-serif text-3xl font-bold text-[#F4E9E4]">Event not found</h1>
          <p className="text-sm text-[#B89AA2]">
            Redirecting you back to the main INCEPTA webpage in{' '}
            <span className="font-mono font-bold text-[#F2D9A6]">{notFoundCountdown}s</span>...
          </p>
          <div className="pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-full bg-[#E8C4B0] px-6 py-2.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6] transition-colors"
            >
              ← Back to Main Webpage
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const leaderboard = submissions
    .filter((s) => s.eventId === event.id && typeof s.score === 'number')
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  const fee = event.studentFee > 0 ? event.studentFee : event.outsiderFee;

  const theme = CATEGORY_THEME[event.category] ?? { color: event.accentColor || '#D94E28', bgTint: '#FFF3EE', label: event.category };
  const accent = theme.color;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <ConfettiBurst trigger={confettiTrigger} />
      <Link
        to="/schedule"
        className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#E8C4B0] hover:text-[#F2D9A6]"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Schedule
      </Link>

      {/* Festival Program Masthead */}
      <header className="mt-5 overflow-hidden rounded-sm border-2 border-[#141413] bg-white shadow-sm">
        <div className="p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs uppercase tracking-wider">
            <span
              className="rounded-sm px-2.5 py-1 font-bold text-white"
              style={{ backgroundColor: accent }}
            >
              {event.category}
            </span>
            {event.status === 'live' && (() => {
              const nowMs = Date.now();
              const hasStarted = !event.startIso || new Date(event.startIso).getTime() <= nowMs;
              const deadlineMs = parseDeadlineMs(event.deadline, event.startIso);
              const regClosed = deadlineMs !== null && nowMs > deadlineMs;
              if (hasStarted) {
                return (
                  <span className="live-badge-glow rounded-full bg-[#DC2626] px-2.5 py-0.5 text-[10px] font-bold text-white">
                    ● Live Now
                  </span>
                );
              }
              if (regClosed) {
                return (
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                    ● Registrations Closed
                  </span>
                );
              }
              return (
                <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                  ● Registrations Open
                </span>
              );
            })()}
            {event.prize && (
              <span className="inline-flex items-center gap-1 rounded-sm border border-[#F59E0B]/40 bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-bold text-[#92400E]">
                <Trophy className="h-3 w-3" /> {event.prize}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ShareMenu event={event} />
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="font-serif text-4xl font-bold tracking-[-0.02em] text-[#F4E9E4] sm:text-5xl">
              {event.title}
            </h1>
            <p className="mt-2 max-w-2xl whitespace-pre-line text-base text-[#B89AA2]">{event.tagline}</p>
          </div>

          <div className="inline-flex shrink-0 flex-col gap-1.5 self-start rounded-sm border-2 border-[#141413] bg-white px-3.5 py-2.5 shadow-xs lg:self-end">
            <span className="font-mono text-[9px] font-bold uppercase tracking-widest text-[#6B6861]">
              Starts In
            </span>
            <div className="flex items-center gap-1.5">
              <FlipClockUnit value={countdown.d} label="d" />
              <FlipClockUnit value={countdown.h} label="h" />
              <FlipClockUnit value={countdown.m} label="m" />
              <FlipClockUnit value={countdown.s} label="s" />
            </div>
          </div>
        </div>

        {/* Double-rule Festival Program Metadata Strip with Seat Meter */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-t-2 border-[#141413] bg-[#FDF6E7] px-5 py-4 sm:grid-cols-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B6861]">
              Schedule
            </div>
            <div className="mt-1 font-mono text-xs font-bold text-[#141413]">
              {event.date}
            </div>
            <div className="font-mono text-[11px] text-[#4A4843]">{event.time}</div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B6861]">
              Venue
            </div>
            <div className="mt-1 inline-flex items-center gap-1 font-mono text-xs font-bold text-[#141413]">
              <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: accent }} />
              {event.venueName}
            </div>
            <div className="font-mono text-[10px] text-[#6B6861]">BIET Campus, Davangere</div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B6861]">
              Team Size
            </div>
            <div className="mt-1 inline-flex items-center gap-1 font-mono text-xs font-bold text-[#141413]">
              <Users className="h-3.5 w-3.5 shrink-0" style={{ color: accent }} />
              {event.teamMin}–{event.teamMax} Members / Team
            </div>
          </div>
          <div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#6B6861]">
              Registration Closes
            </div>
            <div className="mt-1 font-mono text-xs font-bold text-[#B45309]">
              {event.deadline}
            </div>
            <div className="font-mono text-[10px] text-[#4A4843]">
              Instant QR Pass on booking
            </div>
          </div>
        </div>
        </div>
      </header>

      <div className="mt-8 grid gap-10 lg:grid-cols-12">
        {/* Left: Info, Timeline Rounds, Leaderboard, FAQs */}
        <div className="space-y-8 lg:col-span-7">
          <section className="border-b border-dashed border-[#C7C1B5] pb-6">
            <h2 className="font-serif text-xl font-bold text-[#141413]">Overview</h2>
            <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-[#4A4843]">
              {event.description}
            </p>
          </section>

          <section>
            <div className="flex items-baseline justify-between">
              <h2 className="font-serif text-xl font-bold text-[#141413]">
                Rounds &amp; Run-of-Show
              </h2>
              <span className="font-mono text-[11px] text-[#6B6861]">
                Closes {event.deadline}
              </span>
            </div>
            <div className="mt-4 space-y-4">
              {event.rounds.length === 0 ? (
                <p className="border border-dashed border-[#C7C1B5] bg-white p-4 text-xs text-[#6B6861]">
                  Rounds &amp; schedule will be announced soon.
                </p>
              ) : (
                event.rounds.map((r, i) => (
                <div key={r.id} className="relative flex gap-4">
                  <div className="flex flex-col items-center">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 font-mono text-[11px] font-bold"
                      style={{
                        borderColor: accent,
                        color: r.status === 'live' ? '#FFFFFF' : accent,
                        backgroundColor: r.status === 'live' ? accent : '#FFFFFF',
                      }}
                    >
                      {i + 1}
                    </span>
                    {i < event.rounds.length - 1 && (
                      <span className="mt-1 w-px flex-1 border-l border-dashed border-[#C7C1B5]" />
                    )}
                  </div>
                  <div className="flex-1 rounded-sm border border-[#E4E0D8] bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-mono text-[11px] uppercase text-[#6B6861]">
                        <span>{r.type}</span>
                        {r.status === 'live' && (
                          <span className="rounded-full bg-[#DC2626] px-2 py-0.5 text-[10px] font-bold text-white">
                            Live
                          </span>
                        )}
                        {r.status === 'ended' && (
                          <span className="rounded-full bg-[#E4E0D8] px-2 py-0.5 text-[10px] font-semibold text-[#4A4843]">
                            Ended
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs font-semibold text-[#6B6861]">
                        {r.durationMinutes}m
                      </span>
                    </div>
                    <h3 className="mt-1 font-semibold text-[#141413]">{r.title}</h3>
                    {r.bannerUrl && (
                      <img
                        src={r.bannerUrl}
                        alt={r.title}
                        className="mt-2 w-full h-auto rounded-sm object-contain border border-[#E4E0D8]"
                      />
                    )}
                    <p className="mt-0.5 text-xs text-[#4A4843]">{r.description}</p>
                    {(r.requiredPlatform || r.instructions || r.judgingCriteria || r.rules) && (
                      <div className="mt-3 space-y-2 border-t border-[#2A2229] pt-3 text-xs text-[#B89AA2]">
                        {r.requiredPlatform && (
                          <div>
                            <div className="font-mono text-[10px] font-bold uppercase text-[#E8C4B0]">Required Platform &amp; Formats</div>
                            <p className="mt-0.5 whitespace-pre-line">{r.requiredPlatform}</p>
                          </div>
                        )}
                        {r.instructions && (
                          <div>
                            <div className="font-mono text-[10px] font-bold uppercase text-[#E8C4B0]">Step-by-Step Instructions</div>
                            <p className="mt-0.5 whitespace-pre-line">{r.instructions}</p>
                          </div>
                        )}
                        {r.judgingCriteria && (
                          <div>
                            <div className="font-mono text-[10px] font-bold uppercase text-[#E8C4B0]">Judging Criteria</div>
                            <p className="mt-0.5 whitespace-pre-line">{r.judgingCriteria}</p>
                          </div>
                        )}
                        {r.rules && (
                          <div>
                            <div className="font-mono text-[10px] font-bold uppercase text-[#E8C4B0]">Rules &amp; Regulations</div>
                            <p className="mt-0.5 whitespace-pre-line">{r.rules}</p>
                          </div>
                        )}
                      </div>
                    )}
                    {(r.id === 'r-incepta-2' || r.id === 'r-incepta-demo' || /quiz/i.test(r.title || '')) && (
                      <div className="mt-3">
                        <Link
                          to={r.id === 'r-incepta-demo' ? '/quiz?roundId=r-incepta-demo' : '/quiz'}
                          className="inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 font-mono text-xs font-bold text-white transition hover:opacity-90"
                          style={{ backgroundColor: accent }}
                        >
                          Take Quiz &rarr;
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
                ))
              )}
            </div>
          </section>

          {event.leaderboardPublished && leaderboard.length > 0 && (
            <section>
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#B45309]" />
                <h2 className="font-serif text-xl font-bold text-[#141413]">
                  Live Leaderboard
                </h2>
              </div>
              <div className="mt-3 divide-y divide-[#E4E0D8] border border-[#E4E0D8] bg-white">
                {leaderboard.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between px-4 py-3 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-semibold text-[#6B6861]">
                        #{idx + 1}
                      </span>
                      <span className="font-semibold text-[#141413]">
                        {entry.teamName}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#141413]">
                      {entry.score} pts
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {event.faqs.length > 0 && (
            <section>
              <h2 className="font-serif text-xl font-bold text-[#141413]">FAQs</h2>
              <div className="mt-3 space-y-3">
                {event.faqs.map((f, idx) => (
                  <div key={idx} className="border border-[#E4E0D8] bg-white p-4">
                    <div className="text-sm font-semibold text-[#141413]">{f.q}</div>
                    <p className="mt-1 text-xs text-[#4A4843]">{f.a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right: Perforated Festival Entry Slip + Team QR Pass */}
        <div className="lg:col-span-5">
          <div className="relative border-2 border-[#141413] bg-white shadow-sm">
            {/* Top dark pass bar */}
            <div className="flex items-center justify-between bg-[#141413] px-6 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <TicketIcon className="h-4 w-4" style={{ color: '#FDE047' }} />
                <h2 className="font-serif text-lg font-bold">
                  {myTicket ? 'Your Team Ticket' : 'Admit-One Entry Slip'}
                </h2>
              </div>
              <span
                className="rounded-sm px-2.5 py-0.5 font-mono text-xs font-bold uppercase text-white"
                style={{ backgroundColor: accent }}
              >
                {fee === 0 ? 'FREE' : `₹${fee}`}
              </span>
            </div>

            {/* Perforated tear notches */}
            <div className="relative flex items-center justify-between border-b-2 border-dashed border-[#C59B5F] bg-[#FDF6E7] px-6 py-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#6B6861]">
              <span className="-left-2.5 absolute h-4 w-4 rounded-full border-r-2 border-[#141413] bg-[#FAF8F5]" />
              <span>{event.category} Pass • INCEPTA</span>
              <span>{myTicket ? myTicket.code : 'Instant QR'}</span>
              <span className="-right-2.5 absolute h-4 w-4 rounded-full border-l-2 border-[#141413] bg-[#FAF8F5]" />
            </div>

            <div className="p-6">
            {myTicket ? (
              myTicket.status === 'confirmed' ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 rounded-sm border border-[#15803D]/30 bg-[#DCFCE7] px-3 py-2 text-xs font-semibold text-[#15803D]">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    Pass confirmed! Show this QR at check-in or download for your team.
                  </div>
                  <TeamQrTicket ticket={myTicket} event={event} />
                  <Link
                    to="/tickets"
                    className="block w-full rounded-sm border-2 border-[#141413] bg-[#141413] py-2.5 text-center text-xs font-semibold text-[#FAF8F5] transition-colors hover:bg-[#27272A]"
                  >
                    Open My Tickets &amp; Submissions →
                  </Link>
                </div>
              ) : (
                /* Ticket is pending */
                <div className="space-y-4">
                  {myPayment?.status === 'pending' ? (
                    <div className="rounded-xl border-2 border-amber-400 bg-amber-50 p-5">
                      <div className="flex items-center gap-2 text-amber-900 font-serif text-lg font-bold">
                        <Clock className="h-5 w-5 text-amber-700 animate-pulse" />
                        Payment Under Review
                      </div>
                      <p className="mt-1 text-xs text-amber-800 leading-relaxed">
                        Your payment reference has been submitted to the event administrators for verification.
                      </p>

                      <div className="mt-3.5 space-y-1.5 rounded-lg border border-amber-200 bg-white p-3 font-mono text-xs">
                        <div className="flex justify-between">
                          <span className="text-[#6B6861]">Ticket Code:</span>
                          <span className="font-bold text-[#141413]">{myTicket.code}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#6B6861]">Fee Payable:</span>
                          <span className="font-bold text-[#141413]">₹{myPayment.amount}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#6B6861]">Submitted UTR:</span>
                          <span className="font-bold text-[#D94E28]">{myPayment.utrNumber}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#6B6861]">Status:</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                            <span className="h-2 w-2 rounded-full bg-amber-500 animate-ping" />
                            Awaiting Admin Approval
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 rounded-md bg-amber-100/70 p-2.5 text-[11px] text-amber-900 leading-normal">
                        🛡️ Your team QR entry pass will automatically unlock here once an administrator approves your payment.
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowPaymentModal(true)}
                        className="mt-3 w-full rounded border border-amber-300 bg-white py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100/50"
                      >
                        View Payment QR / Edit UTR
                      </button>
                    </div>
                  ) : myPayment?.status === 'rejected' ? (
                    <div className="rounded-xl border-2 border-red-400 bg-red-50 p-5">
                      <div className="flex items-center gap-2 text-red-900 font-serif text-lg font-bold">
                        <AlertTriangle className="h-5 w-5 text-red-600" />
                        Payment Not Verified
                      </div>
                      <p className="mt-1 text-xs text-red-800 leading-relaxed">
                        Reason: {myPayment.rejectionReason || 'Could not verify the submitted reference with our bank account.'}
                      </p>

                      <div className="mt-3 rounded-lg border border-red-200 bg-white p-3 font-mono text-xs">
                        <div className="flex justify-between">
                          <span className="text-[#6B6861]">Previous UTR:</span>
                          <span className="font-bold text-red-700">{myPayment.utrNumber}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowPaymentModal(true)}
                        className="mt-4 w-full rounded-lg bg-[#D94E28] py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#bf4321]"
                      >
                        Re-submit UPI Payment / UTR
                      </button>
                    </div>
                  ) : (
                    /* Ticket pending, no payment submitted yet */
                    <div className="rounded-xl border-2 border-[#141413] bg-[#FAF8F5] p-5">
                      <div className="flex items-center gap-2 font-serif text-lg font-bold text-[#141413]">
                        <CreditCard className="h-5 w-5 text-[#D94E28]" />
                        Payment Required
                      </div>
                      <p className="mt-1 text-xs text-[#6B6861] leading-relaxed">
                        Your registration has been pre-booked (Ticket: <span className="font-mono font-bold text-[#141413]">{myTicket.code}</span>). Please complete the UPI payment to confirm your team pass and generate your entry QR code.
                      </p>

                      <div className="mt-3 rounded-lg border border-[#E4E0D8] bg-white p-3 font-mono text-xs">
                        <div className="flex justify-between">
                          <span className="text-[#6B6861]">Amount Due:</span>
                          <span className="font-bold text-lg text-[#141413]">₹{fee}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setShowPaymentModal(true)}
                        className="mt-4 w-full rounded-lg bg-[#D94E28] py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#bf4321]"
                      >
                        Pay ₹{fee} via UPI &amp; Enter UTR →
                      </button>
                    </div>
                  )}

                  <Link
                    to="/tickets"
                    className="block w-full rounded-sm border border-[#E4E0D8] bg-white py-2 text-center text-xs font-semibold text-[#141413] hover:bg-[#FAF8F5]"
                  >
                    View All My Tickets →
                  </Link>
                </div>
              )
            ) : !currentUser ? (
              <div className="space-y-4">
                <div
                  className="flex items-center gap-3.5 rounded-sm border border-dashed p-4"
                  style={{ borderColor: accent, backgroundColor: theme.bgTint }}
                >
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-sm border-2 border-[#141413] bg-white">
                    <QrCode className="h-8 w-8" style={{ color: accent }} />
                  </div>
                  <div>
                    <div className="font-mono text-[11px] font-bold uppercase" style={{ color: accent }}>
                      Instant Team QR Ticket
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#4A4843]">
                      Sign in or create an account with your college name to generate &amp; download your team QR pass.
                    </p>
                  </div>
                </div>
                <Link
                  to="/login"
                  style={{ backgroundColor: accent }}
                  className="block w-full rounded-sm border-2 border-[#141413] py-3 text-center text-xs font-bold uppercase tracking-wider text-white transition-transform hover:opacity-95 active:scale-[0.98]"
                >
                  Sign In / Create Account →
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-sm border border-dashed border-[#C59B5F] bg-[#FDF6E7] p-4 space-y-1.5">
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#6B6861]">
                    <span>Standard Registration Fee</span>
                    <span className="font-bold" style={{ color: accent }}>
                      {fee > 0 ? `₹${fee} / team` : 'FREE'}
                    </span>
                  </div>
                  <p className="text-xs text-[#4A4843]">
                    All participants (including BIET emails) register under the same fee with compulsory mobile number and all member emails.
                  </p>
                </div>
                <Link
                  to={`/register?event=${encodeURIComponent(event.id)}`}
                  style={{ backgroundColor: accent }}
                  className="block w-full rounded-sm border-2 border-[#141413] py-3 text-center text-xs font-bold uppercase tracking-wider text-white transition-transform hover:opacity-95 active:scale-[0.98]"
                >
                  Register Team ({fee > 0 ? `₹${fee}` : 'Free'}) →
                </Link>
              </div>
            )}
            </div>
          </div>
        </div>
      </div>
      {showPaymentModal && myTicket && (
        <UpiPaymentModal
          ticket={myTicket}
          event={event}
          amount={fee}
          onClose={() => setShowPaymentModal(false)}
          onSuccess={() => {
            // Modal handled state, keep open to show success or let user close
          }}
        />
      )}
    </div>
  );
}
