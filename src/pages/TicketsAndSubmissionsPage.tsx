import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, BadgeCheck } from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import { CATEGORY_THEME } from '../data/seed';
import { RoundTimer } from '../components/RoundTimer';
import { TeamQrTicket } from '../components/TeamQrTicket';
import { PendingPaymentQrBox } from '../components/PendingPaymentQrBox';
import { getEventPath } from '../utils/eventSlug';
import type { EventItem, Ticket } from '../types';

function formatBookedAt(raw?: string): string {
  if (!raw) return '';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(raw.trim()) ? new Date(`${raw.trim()}T00:00:00.000Z`) : new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(d);
}

function BarcodeStrip({ code }: { code: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1 border-r border-dashed border-[#C59B5F]/60 pr-3">
      <div className="flex h-14 items-stretch gap-[2px]" aria-hidden="true">
        {[2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 1, 3, 1].map((w, i) => (
          <span
            key={i}
            className="bg-[#141413]"
            style={{ width: `${w}px` }}
          />
        ))}
      </div>
      <span className="font-mono text-[9px] tracking-widest text-[#4A4843]">
        {code}
      </span>
    </div>
  );
}

function TicketStubCard({
  ticket,
  event,
  fee,
  children,
}: {
  ticket: Ticket;
  event?: EventItem;
  fee: number;
  children?: React.ReactNode;
}) {
  return (
    <div className="relative flex flex-col border-2 border-[#C59B5F] bg-[#FDF6E7] text-[#141413] shadow-sm">
      <div className="flex flex-1 items-stretch">
        {/* Left Barcode + Main Ticket Body */}
        <div className="flex flex-1 items-center gap-4 p-4">
          <BarcodeStrip code={ticket.code} />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#B45309]">
                ★ Event Ticket
              </span>
              <span className="rounded-sm bg-[#141413] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#FAF8F5]">
                {ticket.status}
              </span>
            </div>

            <Link
              to={getEventPath(ticket.eventId)}
              className="mt-1 block truncate font-serif text-xl font-bold text-[#141413] hover:underline"
            >
              {ticket.eventTitle}
            </Link>

            <div className="mt-1.5 space-y-0.5 font-mono text-[11px] text-[#4A4843]">
              <div>{event?.date ?? ticket.bookedAt} • {event?.venueName ?? 'BIET Campus'}</div>
              <div>Registered: {formatBookedAt(ticket.bookedAt)}</div>
              <div>Team: <span className="font-semibold text-[#141413]">{ticket.teamName}</span></div>
            </div>
          </div>
        </div>

        {/* Perforated vertical tear line with top/bottom semi-circle notches */}
        <div className="relative flex w-0 flex-col items-center justify-between border-l-2 border-dashed border-[#C59B5F]">
          <span className="-top-2.5 absolute h-4 w-4 rounded-full border-b-2 border-[#C59B5F] bg-[#FAF8F5]" />
          <span className="-bottom-2.5 absolute h-4 w-4 rounded-full border-t-2 border-[#C59B5F] bg-[#FAF8F5]" />
        </div>

        {/* Right ADMIT ONE Stub */}
        <div className="flex w-28 shrink-0 flex-col items-center justify-center bg-[#F8ECD4] px-3 py-4 text-center">
          <span className="font-mono text-[9px] uppercase tracking-widest text-[#6B6861]">
            Welcome
          </span>
          <span className="mt-0.5 font-serif text-base font-bold leading-tight text-[#141413]">
            ADMIT ONE
          </span>
          <span className="mt-2 font-mono text-xs font-bold text-[#B45309]">
            ₹{fee}
          </span>
          <span className="mt-0.5 font-mono text-[9px] uppercase text-[#6B6861]">
            {ticket.visitorType}
          </span>
        </div>
      </div>

      <div className="border-t border-dashed border-[#C59B5F] p-4 space-y-3">
        {ticket.status === 'confirmed' ? (
          <TeamQrTicket ticket={ticket} event={event} compact />
        ) : (
          <div className="space-y-3">
            <div className="rounded-lg border-2 border-amber-300 bg-amber-50 p-3 text-center">
              <span className="font-mono text-xs font-bold text-amber-800 uppercase">
                ⏳ Payment Approval Pending
              </span>
              <p className="mt-1 text-[11px] text-amber-700">
                Your unique entry QR pass will be emailed once our Treasurer verifies your payment.
              </p>
            </div>
            {ticket.status === 'pending' && (
              <PendingPaymentQrBox ticket={ticket} event={event} compact />
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

function LanyardPassCard({
  ticket,
  event,
  children,
}: {
  ticket: Ticket;
  event?: EventItem;
  children?: React.ReactNode;
}) {
  const accent = event
    ? CATEGORY_THEME[event.category]?.color ?? '#1D4ED8'
    : '#1D4ED8';

  return (
    <div className="relative mt-2 flex flex-col overflow-hidden rounded-2xl border-2 border-[#141413] bg-white shadow-sm">
      {/* Top Lanyard Header & Punch Slot */}
      <div
        className="relative flex items-center justify-between px-5 py-3 text-white"
        style={{ backgroundColor: accent }}
      >
        <span className="font-mono text-[10px] font-bold uppercase tracking-widest">
          BIET Campus Pass
        </span>
        {/* Lanyard slot cutout */}
        <span
          aria-hidden="true"
          className="h-2.5 w-10 rounded-full border border-black/30 bg-[#FAF8F5]"
        />
        <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase">
          <BadgeCheck className="h-3.5 w-3.5" /> {ticket.status}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <Link
                to={getEventPath(ticket.eventId)}
                className="font-serif text-xl font-bold text-[#141413] hover:underline"
              >
                {ticket.eventTitle}
              </Link>
              <p className="mt-0.5 font-mono text-[11px] text-[#6B6861]">
                {event?.date ?? ticket.bookedAt} • {event?.venueName ?? 'BIET Campus'} • Registered: {formatBookedAt(ticket.bookedAt)}
              </p>
            </div>
            <span className="rounded-md border border-[#141413] bg-[#FAF8F5] px-2 py-1 font-mono text-[11px] font-bold text-[#141413]">
              {ticket.code}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-dashed border-[#E4E0D8] pt-3 font-mono text-[11px]">
            <div>
              <span className="text-[#6B6861]">Holder: </span>
              <span className="font-semibold text-[#141413]">{ticket.userName}</span>
            </div>
            <div>
              <span className="text-[#6B6861]">Team: </span>
              <span className="font-semibold text-[#141413]">{ticket.teamName}</span>
            </div>
            <div className="col-span-2 truncate text-[#4A4843]">
              <span className="text-[#6B6861]">Members: </span>
              {ticket.members.join(', ')}
            </div>
            {(() => {
              const tExt = ticket as unknown as {
                day1CheckedIn?: boolean;
                day2CheckedIn?: boolean;
                day3CheckedIn?: boolean;
                certificateEmailSentAt?: string;
              };
              const d1 = Boolean(tExt.day1CheckedIn);
              const d2 = Boolean(tExt.day2CheckedIn);
              const d3 = Boolean(tExt.day3CheckedIn);
              const totalDays = [d1, d2, d3].filter(Boolean).length;
              const certSent = Boolean(tExt.certificateEmailSentAt);
              return (
                <>
                  <div className="col-span-2 mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-[#6B6861] font-medium">Attendance ({totalDays}/3 Days):</span>
                    {[
                      { label: 'Day 1', present: d1 },
                      { label: 'Day 2', present: d2 },
                      { label: 'Day 3', present: d3 },
                    ].map((d) => (
                      <span
                        key={d.label}
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                          d.present
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                        }`}
                      >
                        {d.label}: {d.present ? 'Present' : 'Absent'}
                      </span>
                    ))}
                  </div>
                  <div className="col-span-2 text-[11px]">
                    <span className="text-[#6B6861] font-medium">Participation Certificate Mail: </span>
                    <span
                      className={`font-semibold ${certSent ? 'text-emerald-700' : 'text-amber-700'}`}
                    >
                      {certSent
                        ? `Dispatched (${new Date(tExt.certificateEmailSentAt!).toLocaleDateString('en-GB')})`
                        : 'Pending Dispatch'}
                    </span>
                  </div>
                </>
              );
            })()}
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {ticket.status === 'confirmed' ? (
            <div className="space-y-3">
              <TeamQrTicket ticket={ticket} event={event} compact />
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    const url = `${window.location.origin}/verify?code=${encodeURIComponent(ticket.code)}`;
                    void navigator.clipboard?.writeText(url);
                  }}
                  className="rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1 font-mono text-[11px] font-semibold text-[#E8C4B0] hover:border-[#E8C4B0]"
                >
                  Copy Verify Link
                </button>
              </div>
              <Link
                to={`/quiz?event=${encodeURIComponent(ticket.eventId)}&code=${encodeURIComponent(ticket.code)}`}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E8C4B0]/50 bg-[#E8C4B0] py-2.5 text-xs font-bold uppercase tracking-wider text-[#07070A] hover:bg-[#F2D9A6] transition-colors"
              >
                Enter Round 2 C Programming Quiz &rarr;
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg border-2 border-amber-300 bg-amber-50 p-3 text-center">
                <span className="font-mono text-xs font-bold text-amber-800 uppercase">
                  ⏳ Payment Approval Pending
                </span>
                <p className="mt-1 text-[11px] text-amber-700">
                  Your unique entry QR pass will be emailed once our Treasurer verifies your payment.
                </p>
              </div>
              {ticket.status === 'pending' && (
                <PendingPaymentQrBox ticket={ticket} event={event} compact />
              )}
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

export function TicketsAndSubmissionsPage() {
  const { currentUser, events, tickets, submissions, submitEntry } = useCampus();
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center animate-fade-up">
        <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-10 text-[#F4E9E4]">
          <h1 className="font-serif text-2xl font-bold text-[#F4E9E4]">
            Sign in to view your passes
          </h1>
          <p className="mt-1.5 text-sm text-[#B89AA2]">
            Access your booked passes, event tickets, and live round submissions.
          </p>
          <Link
            to="/login"
            className="mt-5 inline-block rounded-full bg-[#E8C4B0] px-6 py-2.5 text-xs font-bold text-[#07070A] transition-colors hover:bg-[#F2D9A6]"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const userEmailLower = currentUser.email.toLowerCase();
  const myTickets = tickets.filter(
    (t) =>
      t.userId === currentUser.id ||
      (t.userEmail && t.userEmail.toLowerCase() === userEmailLower) ||
      (Array.isArray(t.memberEmails) &&
        t.memberEmails.some((em) => String(em || '').toLowerCase() === userEmailLower))
  );
  const mySubmissions = submissions.filter((s) => s.userId === currentUser.id);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 animate-fade-up">
      <div className="border-b border-[#2A2229] pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-[#E8C4B0]">
          Passes &amp; Submissions
        </span>
        <h1 className="mt-1 font-serif text-3xl font-bold text-[#F4E9E4] sm:text-4xl">
          My Passes &amp; Submissions
        </h1>
        <p className="mt-1 text-sm text-[#B89AA2]">
          View your confirmed QR passes, download PNG/PDF tickets, and submit round entries.
        </p>
      </div>

      {/* Passes & Tickets */}
      <section className="mt-8">
        <h2 className="font-serif text-xl font-bold text-[#F4E9E4]">
          Booked Passes &amp; Tickets ({myTickets.length})
        </h2>
        {myTickets.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[#2A2229] bg-[#101015] p-8 text-center">
            <p className="text-sm text-[#B89AA2]">No passes or tickets booked yet.</p>
            <Link
              to="/register"
              className="mt-3 inline-block rounded-full bg-[#E8C4B0] px-5 py-2 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6]"
            >
              Register Now
            </Link>
          </div>
        ) : (
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            {myTickets.map((t) => {
              const ev = events.find((e) => e.id === t.eventId);
              const fee = ev
                ? t.visitorType === 'outsider'
                  ? ev.outsiderFee
                  : ev.studentFee
                : 0;
              const activeRounds = ev?.rounds.filter((r) => r.status === 'live' || r.status === 'upcoming') ?? [];

              const submissionBox = activeRounds.length > 0 && (
                <div className="space-y-3">
                  {activeRounds.map((r) => {
                    const existingSub = submissions.find(
                      (s) =>
                        s.eventId === t.eventId &&
                        s.roundId === r.id &&
                        (s.userId === t.userId || s.userId === currentUser.id)
                    );
                    const isLive = r.status === 'live';

                    return (
                      <div
                        key={r.id}
                        className={`rounded-xl border p-3.5 transition-colors ${
                          isLive
                            ? 'border-[#D94E28] bg-[#FAF8F5]'
                            : 'border-[#E4E0D8] bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                isLive
                                  ? 'bg-emerald-500 animate-pulse'
                                  : 'bg-stone-300'
                              }`}
                            />
                            <span
                              className={
                                isLive ? 'text-[#D94E28]' : 'text-[#6B6861]'
                              }
                            >
                              {r.title} ({r.type})
                            </span>
                          </div>
                          {isLive && (
                            <RoundTimer durationMinutes={r.durationMinutes} />
                          )}
                        </div>

                        {existingSub ? (
                          existingSub.evaluatedBy === 'Quiz Engine' ||
                          /^Quiz Submitted/i.test(existingSub.content || '') ||
                          r.id === 'r-incepta-2' ? (
                            <div className="mt-2.5 rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5 text-xs">
                              <span className="font-semibold text-emerald-900">
                                ✓ Round 2 Quiz Submitted &amp; Locked
                              </span>
                              <p className="mt-0.5 text-[11px] text-emerald-800">
                                Responses recorded. Scores are visible only to Organizers &amp; Jury.
                              </p>
                            </div>
                          ) : (
                          <div className="mt-2.5 rounded-lg border border-emerald-200 bg-emerald-50/60 p-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-emerald-900">
                                ✓ Project Link Submitted
                              </span>
                              {existingSub.score !== null &&
                                existingSub.score !== undefined && (
                                  <span className="rounded bg-emerald-700 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                                    Score: {existingSub.score}
                                  </span>
                                )}
                            </div>
                            <div className="mt-1 truncate font-mono text-[11px] text-emerald-800">
                              <a
                                href={
                                  existingSub.content.startsWith('http')
                                    ? existingSub.content
                                    : `https://${existingSub.content}`
                                }
                                target="_blank"
                                rel="noreferrer"
                                className="underline break-all hover:text-emerald-950"
                              >
                                {existingSub.content}
                              </a>
                            </div>
                            <div className="mt-2 flex flex-col sm:flex-row gap-1.5 pt-1.5 border-t border-emerald-200/60">
                              <input
                                value={drafts[r.id] ?? ''}
                                onChange={(e) =>
                                  setDrafts((p) => ({
                                    ...p,
                                    [r.id]: e.target.value,
                                  }))
                                }
                                placeholder="Update link (GitHub / Figma / Drive)..."
                                className="min-w-0 w-full flex-1 rounded border border-emerald-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-emerald-600"
                              />
                              <button
                                onClick={() => {
                                  const val = (drafts[r.id] ?? '').trim();
                                  if (!val) return;
                                  submitEntry(t.eventId, r.id, val);
                                  setDrafts((p) => ({ ...p, [r.id]: '' }));
                                }}
                                className="shrink-0 inline-flex items-center justify-center rounded bg-[#141413] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#D94E28]"
                              >
                                Update
                              </button>
                            </div>
                          </div>
                          )
                        ) : (
                          <div className="mt-2 flex flex-col sm:flex-row gap-2">
                            <input
                              value={drafts[r.id] ?? ''}
                              onChange={(e) =>
                                setDrafts((p) => ({
                                  ...p,
                                  [r.id]: e.target.value,
                                }))
                              }
                              placeholder="Submit project link (GitHub / Figma / Slides)..."
                              className="min-w-0 w-full flex-1 rounded border border-[#E4E0D8] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#141413]"
                            />
                            <button
                              onClick={() => {
                                const val = (drafts[r.id] ?? '').trim();
                                if (!val) return;
                                submitEntry(t.eventId, r.id, val);
                                setDrafts((p) => ({ ...p, [r.id]: '' }));
                              }}
                              className="shrink-0 inline-flex items-center justify-center gap-1 rounded bg-[#141413] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#D94E28] transition-colors"
                            >
                              <Send className="h-3 w-3" /> Submit
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );

              return fee > 0 ? (
                <TicketStubCard
                  key={t.id}
                  ticket={t}
                  event={ev}
                  fee={fee}
                >
                  {submissionBox}
                </TicketStubCard>
              ) : (
                <LanyardPassCard
                  key={t.id}
                  ticket={t}
                  event={ev}
                >
                  {submissionBox}
                </LanyardPassCard>
              );
            })}
          </div>
        )}
      </section>

      {/* Submissions */}
      <section className="mt-10">
        <h2 className="font-serif text-xl font-bold text-[#F4E9E4]">
          Your Submissions ({mySubmissions.length})
        </h2>
        {mySubmissions.length === 0 ? (
          <p className="mt-2 text-xs text-[#B89AA2]">No submissions yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-[#E4E0D8] border border-[#E4E0D8] bg-white text-[#141413]">
            {mySubmissions.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#141413]">{s.content}</span>
                  <span className="ml-2 font-mono text-[#6B6861]">
                    ({s.submittedAt})
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono">
                  <span>
                    {typeof s.score === 'number' ? `${s.score} pts` : 'Pending'}
                  </span>
                  {s.qualified && (
                    <span className="bg-[#15803D] px-2 py-0.5 text-[10px] font-semibold text-white">
                      Qualified
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
