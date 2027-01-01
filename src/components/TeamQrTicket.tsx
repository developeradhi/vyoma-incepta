import { CheckCircle2, Lock, Mail, Users } from 'lucide-react';
import type { EventItem, Ticket } from '../types';
import { BietEmblem, UnicsLogo, VyomaLogo } from './BrandLogos';
import { PendingPaymentQrBox } from './PendingPaymentQrBox';

interface TeamQrTicketProps {
  ticket: Ticket;
  event?: EventItem;
  compact?: boolean;
}

export function TeamQrTicket({ ticket, event, compact = false }: TeamQrTicketProps) {
  const isConfirmed = ticket.status === 'confirmed';

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E8C4B0]/40 bg-[#101015] text-[#F4E9E4] shadow-xl">
      {/* INCEPTA Ticket Header: 1st College, 2nd Forum, 3rd Team */}
      <div className="flex items-center justify-between border-b border-[#2A2229] bg-[#07070A] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <BietEmblem className="h-6 w-auto" />
          <UnicsLogo className="h-6 w-auto" />
          <span className="font-serif text-sm font-bold tracking-wider text-[#E8C4B0]">
            {ticket.eventTitle}
          </span>
        </div>
        <VyomaLogo className="h-7 w-auto" />
      </div>

      <div className="p-4">
        <div className={`flex items-center gap-4 ${compact ? 'flex-row' : 'flex-col sm:flex-row'}`}>
          {/* QR passes are delivered via email only — never exposed on the web */}
          {isConfirmed ? (
            <div
              className={`shrink-0 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-3 flex flex-col items-center justify-center text-center ${
                compact ? 'h-28 w-28' : 'h-36 w-36'
              }`}
            >
              <CheckCircle2 className="h-6 w-6 text-emerald-400 mb-1.5" />
              <span className="font-mono text-[10px] font-bold uppercase text-emerald-300">
                Pass Confirmed
              </span>
              <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-[#B89AA2] leading-tight">
                <Mail className="h-3 w-3 shrink-0 text-[#E8C4B0]" />
                QR sent via email only
              </span>
            </div>
          ) : (
            <div
              className={`shrink-0 rounded-xl border border-dashed border-[#E8C4B0]/40 bg-[#07070A] p-3 flex flex-col items-center justify-center text-center ${
                compact ? 'h-28 w-28' : 'h-36 w-36'
              }`}
            >
              <Lock className="h-6 w-6 text-[#F2D9A6] mb-1.5" />
              <span className="font-mono text-[10px] font-bold uppercase text-[#F2D9A6]">
                {ticket.status === 'waitlisted' ? 'Waitlisted' : 'QR Locked'}
              </span>
              <span className="mt-0.5 text-[10px] text-[#B89AA2] leading-tight">
                QR will be sent to mail soon
              </span>
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#E8C4B0] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#07070A]">
                {ticket.code}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#F2D9A6]">
                <Users className="h-3.5 w-3.5" /> {ticket.teamName}
              </span>
            </div>

            <div className="text-xs text-[#B89AA2]">
              Leader: <span className="font-semibold text-[#F4E9E4]">{ticket.userName}</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {ticket.members.slice(0, 4).map((m, i) => (
                <span
                  key={`${m}-${i}`}
                  className="inline-flex items-center gap-1 rounded-md border border-[#2A2229] bg-[#07070A] px-2 py-0.5 text-[11px] text-[#F4E9E4]"
                >
                  <span className="font-mono text-[10px] font-bold text-[#F2D9A6]">P{i + 1}</span>
                  {m}
                </span>
              ))}
            </div>

            {isConfirmed ? (
              <div className="space-y-2 pt-1">
                <div className="text-[11px] text-emerald-300 font-medium">
                  Your 3-Day Entry QR Pass is sent exclusively to your registered email(s) — present that email QR at the gate.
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
                    <div className="space-y-1.5 rounded-lg border border-[#2A2229] bg-[#07070A]/80 p-2.5">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
                          Attendance ({totalDays}/3 Days):
                        </span>
                        {[
                          { label: 'Day 1', present: d1 },
                          { label: 'Day 2', present: d2 },
                          { label: 'Day 3', present: d3 },
                        ].map((d) => (
                          <span
                            key={d.label}
                            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                              d.present
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                : 'border-[#2A2229] bg-[#101015] text-[#8C7077]'
                            }`}
                          >
                            {d.label}: {d.present ? 'Present' : 'Absent'}
                          </span>
                        ))}
                      </div>
                      <div className="text-[11px]">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
                          Certificate Mail:{' '}
                        </span>
                        <span
                          className={`font-semibold ${certSent ? 'text-emerald-300' : 'text-amber-300'}`}
                        >
                          {certSent
                            ? `Dispatched (${new Date(tExt.certificateEmailSentAt!).toLocaleDateString('en-GB')})`
                            : 'Pending Dispatch'}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="pt-1 text-[11px] text-[#F2D9A6] font-medium">
                Payment verification pending — your QR pass will be sent to your registered email once approved.
              </div>
            )}
          </div>
        </div>

        {!isConfirmed && ticket.status === 'pending' && (
          <div className="mt-4">
            <PendingPaymentQrBox ticket={ticket} event={event} compact={compact} />
          </div>
        )}
      </div>
    </div>
  );
}
