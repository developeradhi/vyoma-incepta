import { useState } from 'react';
import { ArrowLeft, CheckCircle2, MessageSquare, Star } from 'lucide-react';
import { Link } from 'react-router-dom';

const ROUNDS = [
  'Round 1: Creative Design Challenge (Canva)',
  'Round 2: C Programming Quiz',
  'Round 3: Website Building Challenge (Google AI Studio)',
  'Overall INCEPTA 2026 Experience',
];

export default function FeedbackPage() {
  const [teamCode, setTeamCode] = useState('');
  const [teamName, setTeamName] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [round, setRound] = useState(ROUNDS[0]);
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const lookupTeam = async (code: string) => {
    const clean = code.trim().toUpperCase();
    setTeamName('');
    setLookupError('');
    if (clean.length < 4) return;
    setLookupBusy(true);
    try {
      const res = await fetch(`/api/feedback/lookup/${encodeURIComponent(clean)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        setLookupError(data.error || 'Team ID not found');
        return;
      }
      setTeamName(data.teamName || '');
    } catch {
      setLookupError('Could not verify Team ID');
    } finally {
      setLookupBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teamCode: teamCode.trim().toUpperCase(),
          teamName: teamName.trim(),
          round,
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
    <div className="min-h-screen bg-[#07070A] px-4 py-12 text-[#F4E9E4]">
      <div className="mx-auto max-w-lg">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-[#B89AA2] hover:text-[#E8C4B0]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
        </Link>

        <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-6 sm:p-8 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E8C4B0]/15 text-[#E8C4B0]">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-bold text-[#F4E9E4]">
                Round-Wise Feedback
              </h1>
              <p className="text-xs text-[#B89AA2]">
                INCEPTA 2026 — BIET Davangere
              </p>
            </div>
          </div>

          {submitted ? (
            <div className="mt-6 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center space-y-3">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" />
              <h2 className="text-sm font-bold text-emerald-300">Feedback Submitted</h2>
              <p className="text-xs text-[#C8B2B9]">
                Thank you, <span className="font-semibold text-white">{teamName}</span> ({teamCode}). Your feedback for{' '}
                <span className="text-[#E8C4B0]">{round}</span> has been recorded.
              </p>
              <button
                type="button"
                onClick={() => {
                  setComments('');
                  setRating(5);
                  setSubmitted(false);
                }}
                className="rounded-lg border border-[#2A2229] bg-[#141115] px-4 py-2 text-xs font-semibold text-[#E8C4B0] hover:border-[#E8C4B0]"
              >
                Submit Feedback for Another Round
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#E8C4B0]">
                    Team ID / Pass Code *
                  </label>
                  <input
                    required
                    value={teamCode}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTeamCode(val);
                      if (val.trim().length >= 7) {
                        void lookupTeam(val);
                      } else {
                        setTeamName('');
                        setLookupError('');
                      }
                    }}
                    onBlur={() => void lookupTeam(teamCode)}
                    placeholder="e.g. INC-1234"
                    className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm font-mono text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  />
                  {lookupBusy && <p className="mt-1 text-[11px] text-[#B89AA2]">Fetching team...</p>}
                  {lookupError && <p className="mt-1 text-[11px] text-rose-400">{lookupError}</p>}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#E8C4B0]">
                    Team Name *
                  </label>
                  <input
                    required
                    readOnly
                    value={teamName}
                    placeholder="Auto-filled from Team ID"
                    className="w-full rounded-lg border border-[#2A2229] bg-[#0B0A0F] px-3 py-2 text-sm text-[#E8C4B0] outline-none cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#E8C4B0]">
                  Round *
                </label>
                <select
                  value={round}
                  onChange={(e) => setRound(e.target.value)}
                  className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                >
                  {ROUNDS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#E8C4B0]">
                  Rating *
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="rounded-lg border border-[#2A2229] bg-[#07070A] p-2 hover:border-[#E8C4B0]"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          star <= rating ? 'fill-[#E8C4B0] text-[#E8C4B0]' : 'text-[#5A4B50]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#E8C4B0]">
                  Feedback / Suggestions *
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={2000}
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder="Share your experience, suggestions, or issues faced in this round..."
                  className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
              </div>

              {error && <p className="text-xs text-rose-400">{error}</p>}

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-lg bg-[#E8C4B0] py-2.5 text-xs font-bold uppercase tracking-wider text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-50 transition-colors"
              >
                {busy ? 'Submitting...' : 'Submit Feedback'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
