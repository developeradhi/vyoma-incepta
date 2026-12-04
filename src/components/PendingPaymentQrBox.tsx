import { useEffect, useState } from 'react';
import { QrCode } from 'lucide-react';
import QRCode from 'qrcode';
import { useCampus } from '../store/CampusContext';
import type { EventItem, Ticket } from '../types';

interface PendingPaymentQrBoxProps {
  ticket: Ticket;
  event?: EventItem;
  compact?: boolean;
}

export function PendingPaymentQrBox({ ticket, event, compact = false }: PendingPaymentQrBoxProps) {
  const { currentUser } = useCampus();
  const [upiConfig, setUpiConfig] = useState({ upiId: 'adityagobbur@ptaxis', upiName: 'INCEPTA' });
  const [upiQr, setUpiQr] = useState('');
  const [copied, setCopied] = useState(false);

  const isTeamLeader =
    Boolean(currentUser) &&
    (ticket.userId === currentUser!.id ||
      (Boolean(ticket.userEmail) &&
        ticket.userEmail!.toLowerCase() === currentUser!.email.toLowerCase()));

  const fee =
    ticket.visitorType === 'outsider'
      ? event?.outsiderFee ?? event?.studentFee ?? 100
      : event?.studentFee ?? 100;

  const paymentNote = `Team: ${ticket.teamName} | ID: ${ticket.code}`;
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiConfig.upiId)}&pn=${encodeURIComponent(
    upiConfig.upiName
  )}&am=${fee}&cu=INR&tn=${encodeURIComponent(paymentNote)}`;

  useEffect(() => {
    fetch('/api/config/upi')
      .then((r) => r.json())
      .then((d) => {
        if (d?.upiId) setUpiConfig({ upiId: d.upiId, upiName: d.upiName || 'INCEPTA' });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isTeamLeader || fee <= 0) return;
    QRCode.toDataURL(upiUri, { width: 200, margin: 1 })
      .then(setUpiQr)
      .catch(() => {});
  }, [isTeamLeader, fee, upiUri]);

  if (!isTeamLeader || fee <= 0) return null;

  return (
    <div className="rounded-xl border border-[#E8C4B0]/40 bg-[#07070A] p-3.5 text-left text-[#F4E9E4]">
      <div className={`flex ${compact ? 'flex-col sm:flex-row' : 'flex-col sm:flex-row'} items-center gap-3.5`}>
        <div className="qr-light-box shrink-0 rounded-lg border-2 border-[#E8C4B0] bg-white p-1.5">
          {upiQr ? (
            <img src={upiQr} alt="UPI Payment QR" className={compact ? 'h-28 w-28' : 'h-32 w-32'} />
          ) : (
            <div className={`flex items-center justify-center text-[#07070A] ${compact ? 'h-28 w-28' : 'h-32 w-32'}`}>
              <QrCode className="h-8 w-8" />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1 text-xs text-[#B89AA2]">
          <div className="font-mono text-xs font-bold uppercase text-[#F2D9A6]">
            Pay ₹{fee} via UPI (Pending Verification)
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span>
              UPI: <span className="font-mono text-[#F4E9E4]">{upiConfig.upiId}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(upiConfig.upiId);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
              className="rounded border border-[#2A2229] bg-[#101015] px-2 py-0.5 font-mono text-[10px] text-[#E8C4B0] hover:border-[#E8C4B0]"
            >
              {copied ? 'Copied!' : 'Copy UPI'}
            </button>
          </div>
          <div className="truncate">
            Note: <span className="font-mono text-[#F4E9E4]">{paymentNote}</span>
          </div>
          <p className="text-[11px] leading-snug">
            If you haven&apos;t paid yet, scan this QR or tap below — your Team Name &amp; Team ID note is attached automatically.
          </p>
          <a
            href={upiUri}
            className="mt-1 inline-flex items-center justify-center rounded-lg bg-[#E8C4B0] px-3.5 py-1.5 text-[11px] font-bold text-[#07070A] hover:bg-[#F2D9A6] transition-colors"
          >
            Open UPI App &amp; Pay ₹{fee}
          </a>
        </div>
      </div>
    </div>
  );
}
