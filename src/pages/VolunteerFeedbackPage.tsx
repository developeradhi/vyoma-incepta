import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Star } from 'lucide-react';

export default function VolunteerFeedbackPage() {
  const [searchParams] = useSearchParams();
  const [certId, setCertId] = useState(searchParams.get('cert') || '');
  const [volunteerName, setVolunteerName] = useState('');
  const [volunteerUsn, setVolunteerUsn] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [rating, setRating] = useState(0);
  const [comments, setComments] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const lookupVolunteer = async (rawCertId: string) => {
    const clean = rawCertId.trim();
    setVolunteerName('');
    setVolunteerUsn('');
    setLookupError('');
    if (clean.length < 7) return;
    setLookupBusy(true);
    try {
      const res = await fetch(`/api/verify?code=${encodeURIComponent(clean)}`, { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.verified || data.certificateTitle !== 'Volunteer Certificate') {
        setLookupError('Volunteer Certificate ID not found.');
        return;
      }
      setVolunteerName(data.certMemberName || data.members?.[0] || '');
      setVolunteerUsn(data.code || '');
    } catch {
      setLookupError('Could not verify Certificate ID.');
    } finally {
      setLookupBusy(false);
    }
  };

  useEffect(() => {
    const initial = searchParams.get('cert');
    if (initial) void lookupVolunteer(initial);
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!volunteerName.trim()) {
      setError('Please enter a valid Volunteer Certificate ID first.');
      return;
    }
    if (rating < 1) {
      setError('Please select a star rating.');
      return;
    }
    if (!comments.trim()) {
      setError('Please enter your feedback comments.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/volunteer-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          certId: certId.trim(),
          name: volunteerName.trim(),
          usn: volunteerUsn.trim().toUpperCase() || certId.trim(),
          rating,
          comments: comments.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Could not submit feedback. Please try again.');
        return;
      }
      setSubmitted(true);
    } catch {
      setError('Network error. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-[#2A2229] bg-[#0B0A0F] p-6 sm:p-8 shadow-xl space-y-6">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#F4E9E4]">
            INCEPTA 2026 — Volunteer Feedback
          </h1>
          <p className="mt-1 text-xs text-[#B89AA2]">
            Enter your 8-digit Volunteer Certificate ID to continue.
          </p>
        </div>

        {submitted ? (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-5 space-y-2">
            <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
              <CheckCircle2 className="h-4 w-4" />
              Volunteer Feedback Submitted
            </div>
            <p className="text-xs text-[#D0BCC2]">
              Thank you, <span className="font-semibold text-white">{volunteerName}</span> (Certificate ID: {certId.trim()}). Your feedback has been recorded.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
                  Certificate ID *
                </label>
                <input
                  required
                  value={certId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCertId(val);
                    if (val.trim().length >= 7) {
                      void lookupVolunteer(val);
                    } else {
                      setVolunteerName('');
                      setVolunteerUsn('');
                      setLookupError('');
                    }
                  }}
                  placeholder="Enter 8-digit Certificate ID"
                  className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm font-mono text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
                {lookupBusy && <p className="mt-1 text-[11px] text-[#B89AA2]">Verifying Certificate ID...</p>}
                {lookupError && <p className="mt-1 text-[11px] text-rose-400">{lookupError}</p>}
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
                  Volunteer Name (Auto-filled)
                </label>
                <input
                  readOnly
                  value={volunteerName}
                  placeholder="Auto-filled from Certificate ID"
                  className="w-full rounded-xl border border-[#2A2229] bg-[#101015] px-3.5 py-2.5 text-sm text-[#B89AA2] outline-none cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
                Overall Volunteering Experience *
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className="p-1 transition-transform hover:scale-110"
                    aria-label={`Rate ${n} stars`}
                  >
                    <Star
                      className={`h-6 w-6 ${
                        n <= rating ? 'fill-[#E8C4B0] text-[#E8C4B0]' : 'text-[#3A3038]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
                Your Feedback *
              </label>
              <textarea
                required
                rows={4}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Share your experience, suggestions, and highlights from volunteering..."
                className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
              />
            </div>

            {error && (
              <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy || !volunteerName}
              className="w-full rounded-xl bg-[#E8C4B0] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-50"
            >
              {busy ? 'Submitting...' : 'Submit Volunteer Feedback'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
