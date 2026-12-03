import { Link } from 'react-router-dom';
import { Trophy, ArrowLeft, Sparkles, Lock, Eye, EyeOff } from 'lucide-react';
import { useCampus } from '../store/CampusContext';

export function LiveLeaderboardPage() {
  const { currentUser, events, submissions, toggleLeaderboard } = useCampus();
  const mainEvent = events.find((e) => e.id === 'evt-hackbiet') ?? events[0];
  const isPublished = Boolean(mainEvent?.leaderboardPublished);
  const canPublish = currentUser?.role === 'superadmin' || currentUser?.role === 'admin';

  const ranked = [...submissions]
    .filter((s) => !mainEvent || s.eventId === mainEvent.id)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 font-mono text-xs text-[#E8C4B0] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to {mainEvent?.title ?? 'INCEPTA'}
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-[#2A2229] pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#F2D9A6]">
            <Sparkles className="h-3.5 w-3.5" /> Live Standings
          </span>
          <h1 className="mt-1 font-serif text-3xl font-bold text-[#F4E9E4] sm:text-4xl">
            {mainEvent?.title ?? 'INCEPTA'} Leaderboard
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {canPublish && mainEvent && (
            <button
              type="button"
              onClick={() => toggleLeaderboard(mainEvent.id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                isPublished
                  ? 'border border-emerald-400/50 bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-[#F2D9A6] text-[#07070A] hover:bg-[#E8C4B0]'
              }`}
            >
              {isPublished ? (
                <>
                  <EyeOff className="h-3.5 w-3.5" /> Results Published (Click to Hide)
                </>
              ) : (
                <>
                  <Eye className="h-3.5 w-3.5" /> Publish Results Now
                </>
              )}
            </button>
          )}
          <span className="rounded-full border border-[#E8C4B0]/40 bg-[#101015] px-3 py-1 font-mono text-xs text-[#E8C4B0]">
            {isPublished ? `${ranked.length} Teams Ranked` : 'Results Pending'}
          </span>
        </div>
      </div>

      {!isPublished ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[#2A2229] bg-[#101015] p-12 text-center">
          <Lock className="mx-auto h-10 w-10 text-[#E8C4B0]" />
          <p className="mt-3 font-serif text-2xl font-bold text-[#F4E9E4]">
            Results Pending Official Release
          </p>
          <p className="mt-1.5 text-xs text-[#B89AA2] max-w-md mx-auto">
            {canPublish
              ? 'Results are currently hidden from participants. Click "Publish Results Now" above when you are ready to reveal the final standings.'
              : 'Final standings will become visible here once the Superadmin clicks Publish Results.'}
          </p>
        </div>
      ) : ranked.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-[#2A2229] bg-[#101015] p-12 text-center">
          <Trophy className="mx-auto h-10 w-10 text-[#B89AA2]" />
          <p className="mt-3 font-serif text-xl font-bold text-[#F4E9E4]">
            Jury Scoring In Progress
          </p>
          <p className="mt-1 text-xs text-[#B89AA2]">
            Scores will appear here in real time once round evaluations are published.
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {ranked.map((sub, idx) => (
            <div
              key={sub.id}
              className="flex items-center justify-between gap-4 rounded-xl border border-[#2A2229] bg-[#101015] px-5 py-4"
            >
              <div className="flex items-center gap-4 min-w-0">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-mono text-sm font-bold ${
                    idx === 0
                      ? 'bg-[#F2D9A6] text-[#07070A]'
                      : idx === 1
                        ? 'bg-[#E8C4B0] text-[#07070A]'
                        : idx === 2
                          ? 'bg-[#C98B9B] text-[#07070A]'
                          : 'border border-[#2A2229] bg-[#07070A] text-[#B89AA2]'
                  }`}
                >
                  #{idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-serif text-lg font-bold text-[#F4E9E4]">
                    {sub.teamName}
                  </p>
                  <p className="truncate font-mono text-[11px] text-[#B89AA2]">
                    {sub.qualified ? 'Qualified' : 'Evaluated'}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <span className="font-mono text-xl font-bold text-[#F2D9A6]">
                  {sub.score ?? 0}
                </span>
                <span className="block font-mono text-[10px] uppercase text-[#B89AA2]">
                  pts
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
