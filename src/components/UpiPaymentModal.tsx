import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Copy, Check, ArrowRight, Clock, AlertCircle } from 'lucide-react';
import type { EventItem, Ticket } from '../types';
import { useCampus } from '../store/CampusContext';

interface UpiPaymentModalProps {
  ticket: Ticket;
  event: EventItem;
  amount: number;
  onClose: () => void;
  onSuccess?: () => void;
}

export function UpiPaymentModal({ ticket, event, amount, onClose, onSuccess }: UpiPaymentModalProps) {
  const { submitPayment } = useCampus();
  const [upiConfig, setUpiConfig] = useState<{ upiId: string; upiName: string }>({
    upiId: 'adityagobbur@ptaxis',
    upiName: 'INCEPTA',
  });
  const [qrUrl, setQrUrl] = useState<string>('');
  const [utrNumber, setUtrNumber] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch UPI ID from backend
  useEffect(() => {
    fetch('/api/config/upi')
      .then((res) => res.json())
      .then((data) => {
        if (data.upiId) {
          setUpiConfig({
            upiId: data.upiId,
            upiName: data.upiName || 'INCEPTA',
          });
        }
      })
      .catch(() => {});
  }, []);

  const paymentNote = `Team: ${ticket.teamName} | Code: ${ticket.code}`;
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiConfig.upiId)}&pn=${encodeURIComponent(
    upiConfig.upiName
  )}&am=${amount}&cu=INR&tn=${encodeURIComponent(paymentNote)}`;

  // Generate UPI deep link & QR code
  useEffect(() => {
    QRCode.toDataURL(upiUri, {
      width: 240,
      margin: 1,
      color: { dark: '#141413', light: '#FFFFFF' },
    })
      .then(setQrUrl)
      .catch((err) => console.error('QR code generation error:', err));
  }, [upiUri]);

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(upiConfig.upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = utrNumber.trim();
    if (!clean || clean.length < 6) {
      setError('Please enter a valid Transaction / UTR number (minimum 6 characters).');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await submitPayment(ticket.id, clean);
      if (res) {
        setSubmitted(true);
        if (onSuccess) onSuccess();
      } else {
        setError('Failed to submit payment. Please verify your reference number and try again.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error submitting payment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upi-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-fade-in"
    >
      <div className="relative w-full max-w-lg rounded-2xl border-2 border-[#141413] bg-[#FAF8F5] p-6 shadow-2xl sm:p-7 max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-full border border-[#E4E0D8] bg-white p-1.5 text-[#6B6861] transition-colors hover:bg-[#141413] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {!submitted ? (
          <div>
            <div className="border-b border-[#E4E0D8] pb-4">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D94E28]">
                Step 2 of 2: Registration Payment
              </span>
              <h2 id="upi-modal-title" className="mt-1 font-serif text-2xl font-bold text-[#141413]">
                Scan &amp; Pay via UPI
              </h2>
              <p className="mt-0.5 text-xs text-[#6B6861]">
                {event.title} &bull; Pass for <span className="font-semibold text-[#141413]">{ticket.teamName}</span>
              </p>
            </div>

            {/* QR Code and Payment Amount */}
            <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-[#E4E0D8] bg-white p-5 text-center shadow-xs">
              <div className="text-xs font-medium uppercase tracking-wider text-[#6B6861]">
                Amount Payable
              </div>
              <div className="mt-0.5 font-mono text-3xl font-black text-[#141413]">
                ₹{amount}
              </div>

              <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-left text-[11px] text-amber-900">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>
                  <strong>Remember to copy your 12-digit UTR / UPI Ref ID</strong> from your payment app after paying, then paste it below.
                </span>
              </div>

              {/* QR Code Image */}
              <div className="qr-light-box mt-3 relative rounded-lg border-2 border-[#141413] p-2 bg-white shadow-sm">
                {qrUrl ? (
                  <img
                    src={qrUrl}
                    alt="UPI Payment QR Code"
                    className="h-48 w-48 sm:h-52 sm:w-52"
                  />
                ) : (
                  <div className="flex h-48 w-48 items-center justify-center text-xs text-[#6B6861]">
                    Generating QR...
                  </div>
                )}
              </div>

              {/* UPI ID copy box */}
              <div className="mt-3 flex items-center justify-center gap-2">
                <span className="font-mono text-xs text-[#6B6861]">UPI ID:</span>
                <span className="font-mono text-xs font-semibold text-[#141413]">
                  {upiConfig.upiId}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="inline-flex items-center gap-1 rounded border border-[#E4E0D8] bg-[#FAF8F5] px-2 py-0.5 text-[11px] font-medium text-[#141413] hover:bg-[#E4E0D8] transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy
                    </>
                  )}
                </button>
              </div>

              <a
                href={upiUri}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#141413] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#D94E28] transition-colors"
              >
                Open UPI App &amp; Pay ₹{amount}
              </a>

              <p className="mt-2 text-[11px] text-[#6B6861]">
                Note: <span className="font-mono font-semibold text-[#141413]">{paymentNote}</span>
              </p>
            </div>

            {/* UTR Form */}
            <form onSubmit={handleSubmit} className="mt-5 space-y-3">
              <div>
                <label className="block font-mono text-xs font-bold uppercase tracking-wider text-[#141413]">
                  Transaction ID / UTR / Reference Number <span className="text-[#D94E28]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder="e.g. 433289012345 or UPI ref number"
                  className="mt-1.5 w-full rounded-lg border-2 border-[#141413] bg-white px-3.5 py-2.5 font-mono text-xs text-[#141413] placeholder-[#A09D94] focus:border-[#D94E28] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-[#6B6861]">
                  Found in your UPI transaction receipt / SMS as "UTR" or "UPI Ref ID" (usually 12 digits).
                </p>
              </div>

              {error && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-1/3 rounded-lg border border-[#E4E0D8] bg-white py-2.5 text-xs font-semibold text-[#141413] hover:bg-[#F3EFEA]"
                >
                  Pay Later
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#D94E28] py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#bf4321] disabled:opacity-50"
                >
                  {submitting ? (
                    'Submitting...'
                  ) : (
                    <>
                      Submit Reference <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* Submission Confirmation View */
          <div className="py-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
              <Clock className="h-7 w-7" />
            </div>

            <h3 className="mt-4 font-serif text-2xl font-bold text-[#141413]">
              Payment Submitted!
            </h3>
            <p className="mt-1.5 text-xs text-[#6B6861]">
              Reference <span className="font-mono font-semibold text-[#141413]">{utrNumber}</span> has been sent to the festival coordinators.
            </p>

            <div className="mt-5 rounded-xl border border-[#E4E0D8] bg-white p-4 text-left space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                  ✓
                </div>
                <div>
                  <div className="text-xs font-bold text-[#141413]">Registration Details Recorded</div>
                  <div className="text-[11px] text-[#6B6861]">Ticket ID: {ticket.code} ({ticket.teamName})</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                  ✓
                </div>
                <div>
                  <div className="text-xs font-bold text-[#141413]">Payment Reference Logged</div>
                  <div className="text-[11px] text-[#6B6861]">Amount: ₹{amount} &bull; UTR: {utrNumber}</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 text-xs font-bold animate-pulse">
                  ⏳
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-800">Admin Approval in Progress</div>
                  <div className="text-[11px] text-[#6B6861]">
                    Once an admin verifies the payment in their panel, your ticket will turn <span className="font-semibold text-emerald-700">Confirmed</span> and your QR entry pass will be generated!
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={onClose}
              className="mt-6 w-full rounded-lg bg-[#141413] py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#D94E28]"
            >
              Done &bull; Back to Event
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
