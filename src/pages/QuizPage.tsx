import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Maximize2,
  PauseCircle,
  Send,
  ShieldAlert,
  Terminal,
} from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import type { QuizQuestion } from '../types';

interface QuizStatePayload {
  eventId: string;
  roundId: string;
  roundTitle: string;
  roundStatus: 'upcoming' | 'live' | 'paused' | 'ended';
  durationMinutes: number;
  remainingSeconds: number;
  startedAt?: string | null;
  totalQuestions: number;
  teamVerified?: boolean;
  teamCode: string | null;
  teamName: string | null;
  attemptStatus: 'not_started' | 'in_progress' | 'submitted';
  violations: number;
  terminatedByViolation: boolean;
  submittedAt?: string | null;
  answers: Record<string, number>;
  questions: QuizQuestion[];
}

function getAuthToken() {
  return sessionStorage.getItem('biet_auth_token') || localStorage.getItem('biet_auth_token') || '';
}

function formatClock(totalSec: number) {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${String(hrs).padStart(2, '0')}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function QuizPage() {
  const [searchParams] = useSearchParams();
  const { currentUser, tickets } = useCampus();

  const eventId = searchParams.get('event') || 'evt-hackbiet';
  const roundId = searchParams.get('round') || 'r-incepta-2';
  const myConfirmedTicket = currentUser
    ? tickets.find(
        (t) =>
          t.eventId === eventId &&
          t.status === 'confirmed' &&
          (t.userId === currentUser.id ||
            (t.userEmail && t.userEmail.toLowerCase() === currentUser.email.toLowerCase()))
      )
    : undefined;

  const [teamCodeInput, setTeamCodeInput] = useState(
    () => searchParams.get('code') || myConfirmedTicket?.code || ''
  );
  const [quizState, setQuizState] = useState<QuizStatePayload | null>(null);
  const [entered, setEntered] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement));
  const [warningModal, setWarningModal] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [timeTakenSec, setTimeTakenSec] = useState<number | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);

  const lastViolationAtRef = useRef(0);
  const violationLockRef = useRef(false);

  useEffect(() => {
    if (!teamCodeInput && myConfirmedTicket?.code) {
      setTeamCodeInput(myConfirmedTicket.code);
    }
  }, [myConfirmedTicket?.code, teamCodeInput]);

  const fetchQuizState = useCallback(
    async (codeOverride?: string) => {
      if (!currentUser) return;
      const token = getAuthToken();
      const code = (codeOverride ?? teamCodeInput).trim().toUpperCase();
      try {
        const res = await fetch(
          `/api/quiz/state?eventId=${encodeURIComponent(eventId)}&roundId=${encodeURIComponent(
            roundId
          )}${code ? `&teamCode=${encodeURIComponent(code)}` : ''}`,
          {
            cache: 'no-store',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          }
        );
        if (!res.ok) return;
        const data = (await res.json()) as QuizStatePayload;
        setQuizState(data);
        setRemainingSec(data.remainingSeconds);
        if (data.answers && Object.keys(data.answers).length > 0) {
          setAnswers((prev) => ({ ...data.answers, ...prev }));
        }
        if (data.attemptStatus === 'submitted' && document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      } catch {
        // ignore transient poll error
      }
    },
    [currentUser, eventId, roundId, teamCodeInput]
  );

  // Initial load + live status/timer sync every 4 seconds
  useEffect(() => {
    fetchQuizState();
    const id = setInterval(() => {
      fetchQuizState();
    }, 4000);
    return () => clearInterval(id);
  }, [fetchQuizState]);

  // 1-second local countdown while live
  useEffect(() => {
    if (quizState?.roundStatus !== 'live' || quizState?.attemptStatus === 'submitted') return;
    const id = setInterval(() => {
      setRemainingSec((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [quizState?.roundStatus, quizState?.attemptStatus]);

  const activeInQuiz =
    entered &&
    quizState?.roundStatus === 'live' &&
    quizState?.attemptStatus === 'in_progress';

  const recordViolation = useCallback(
    async (reason: string) => {
      if (!activeInQuiz || violationLockRef.current) return;
      const now = Date.now();
      if (now - lastViolationAtRef.current < 1500) return;
      lastViolationAtRef.current = now;
      violationLockRef.current = true;
      try {
        const token = getAuthToken();
        const res = await fetch('/api/quiz/violation', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            eventId,
            roundId,
            teamCode: quizState?.teamCode || teamCodeInput,
            reason,
          }),
        });
        const data = await res.json();
        if (res.ok) {
          setQuizState((prev) =>
            prev
              ? {
                  ...prev,
                  violations: data.violations,
                  attemptStatus: data.locked ? 'submitted' : prev.attemptStatus,
                  terminatedByViolation: Boolean(data.locked),
                  submittedAt: data.submittedAt || prev.submittedAt,
                }
              : prev
          );
          if (data.locked) {
            setWarningModal(null);
            if (document.fullscreenElement) {
              document.exitFullscreen().catch(() => {});
            }
          } else {
            setWarningModal(
              `STRIKE 1 OF 2 (${reason}): Leaving fullscreen or switching tabs/apps is strictly prohibited. One more violation will auto-submit and lock your quiz!`
            );
          }
        }
      } catch {
        // ignore
      } finally {
        violationLockRef.current = false;
      }
    },
    [activeInQuiz, eventId, roundId, quizState?.teamCode, teamCodeInput]
  );

  // Strict Anti-Cheat Listeners (fullscreen, visibility, blur, clipboard, DevTools shortcuts)
  useEffect(() => {
    const onFullscreenChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (!fs && activeInQuiz) {
        void recordViolation('Exited Fullscreen');
      }
    };
    const onVisibilityChange = () => {
      if (document.hidden && activeInQuiz) {
        void recordViolation('Switched Tab / Minimized');
      }
    };
    const onWindowBlur = () => {
      if (activeInQuiz) {
        void recordViolation('Switched Window / External App');
      }
    };
    const blockEvent = (e: Event) => {
      if (entered) e.preventDefault();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!entered) return;
      // Quiz is 100% MCQ (mouse/touch only) — lock all keyboard input during the quiz
      e.preventDefault();
      e.stopPropagation();
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('copy', blockEvent);
    document.addEventListener('cut', blockEvent);
    document.addEventListener('paste', blockEvent);
    document.addEventListener('contextmenu', blockEvent);
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('copy', blockEvent);
      document.removeEventListener('cut', blockEvent);
      document.removeEventListener('paste', blockEvent);
      document.removeEventListener('contextmenu', blockEvent);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [entered, activeInQuiz, recordViolation]);

  const requestFullscreenSafe = async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      }
      const nav = navigator as Navigator & {
        keyboard?: { lock?: (keys?: string[]) => Promise<void>; unlock?: () => void };
      };
      if (nav.keyboard?.lock) {
        await nav.keyboard.lock(['Escape', 'Tab']).catch(() => {});
      }
    } catch {
      // Browser may block if not triggered from gesture
    }
  };

  const handleEnterQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || busy) return;
    const cleanCode = teamCodeInput.trim().toUpperCase();
    if (!cleanCode) {
      setErrorMsg('Enter your confirmed Team ID (e.g. INC-1234).');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    await requestFullscreenSafe();
    try {
      const token = getAuthToken();
      const res = await fetch('/api/quiz/enter', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ eventId, roundId, teamCode: cleanCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not enter quiz.');
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        return;
      }
      setQuizState(data);
      setRemainingSec(data.remainingSeconds);
      setAnswers(data.answers || {});
      setEntered(true);
    } catch {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSelectOption = async (questionId: string, optionIndex: number) => {
    if (!activeInQuiz) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
    try {
      const token = getAuthToken();
      await fetch('/api/quiz/answer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          eventId,
          roundId,
          teamCode: quizState?.teamCode || teamCodeInput,
          questionId,
          optionIndex,
        }),
      });
    } catch {
      // Keep local answer; submit sends full answers map
    }
  };

  const handleSubmitQuiz = useCallback(async () => {
    if (submitting || !quizState) return;
    setSubmitting(true);
    try {
      const token = getAuthToken();
      const res = await fetch('/api/quiz/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          eventId,
          roundId,
          teamCode: quizState.teamCode || teamCodeInput,
          answers,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setTimeTakenSec(data.timeTakenSeconds ?? null);
        setQuizState((prev) =>
          prev
            ? {
                ...prev,
                attemptStatus: 'submitted',
                submittedAt: data.submittedAt || new Date().toISOString(),
              }
            : prev
        );
        setConfirmSubmit(false);
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      }
    } finally {
      setSubmitting(false);
    }
  }, [submitting, quizState, eventId, roundId, teamCodeInput, answers]);

  // Auto-submit if countdown hits 0 while live & in progress
  useEffect(() => {
    if (activeInQuiz && remainingSec === 0 && quizState && quizState.questions.length > 0) {
      void handleSubmitQuiz();
    }
  }, [activeInQuiz, remainingSec, quizState, handleSubmitQuiz]);

  // 1. Not Signed In
  if (!currentUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07070A] px-4 text-[#F4E9E4]">
        <div className="w-full max-w-md rounded-2xl border border-[#2A2229] bg-[#101015] p-8 text-center space-y-4">
          <Lock className="mx-auto h-10 w-10 text-[#E8C4B0]" />
          <h1 className="font-serif text-2xl font-bold">Team Leader Sign In Required</h1>
          <p className="text-xs text-[#B89AA2]">
            Sign in with the registered Team Leader account to enter the Round 2 C Programming Quiz.
          </p>
          <Link
            to={`/login?next=${encodeURIComponent(`/quiz${window.location.search}`)}`}
            className="inline-block rounded-full bg-[#E8C4B0] px-6 py-2.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6]"
          >
            Sign In to Continue
          </Link>
        </div>
      </div>
    );
  }

  // 2. Submitted & Locked Screen (Scores hidden)
  if (quizState?.attemptStatus === 'submitted') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07070A] px-4 text-[#F4E9E4]">
        <div className="w-full max-w-lg rounded-2xl border border-[#2A2229] bg-[#101015] p-8 text-center space-y-4">
          {quizState.terminatedByViolation ? (
            <ShieldAlert className="mx-auto h-12 w-12 text-rose-400" />
          ) : (
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
          )}
          <span className="inline-block rounded-full border border-[#2A2229] bg-[#07070A] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#E8C4B0]">
            {quizState.teamName} &bull; {quizState.teamCode}
          </span>
          <h1 className="font-serif text-3xl font-bold">
            {quizState.terminatedByViolation
              ? 'Quiz Auto-Submitted & Locked'
              : 'Submitted & Locked'}
          </h1>
          <p className="text-xs leading-relaxed text-[#B89AA2]">
            {quizState.terminatedByViolation
              ? 'Your team exceeded the 2-strike fullscreen/tab-switch limit. Your saved answers have been automatically submitted and locked.'
              : 'Your Round 2 C Programming Quiz responses have been recorded and locked. Results are visible only to Organizers & Jury.'}
          </p>
          {timeTakenSec !== null && (
            <div className="rounded-xl border border-[#2A2229] bg-[#07070A] px-4 py-2.5 font-mono text-xs text-[#F2D9A6]">
              Time Taken: {formatClock(timeTakenSec)}
            </div>
          )}
          <Link
            to="/tickets"
            className="inline-block rounded-full bg-[#E8C4B0] px-6 py-2.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6]"
          >
            Return to My Pass
          </Link>
        </div>
      </div>
    );
  }

  // 3. Entry Gate (Before clicking Enter Quiz)
  if (!entered) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07070A] px-4 py-10 text-[#F4E9E4]">
        <div className="w-full max-w-lg rounded-2xl border border-[#2A2229] bg-[#101015] p-7 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#2A2229] pb-4">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#E8C4B0]">
                <Terminal className="h-3.5 w-3.5" /> INCEPTA &bull; Round 2
              </span>
              <h1 className="mt-1 font-serif text-2xl font-bold">
                {quizState?.roundTitle || 'C Programming Quiz'}
              </h1>
            </div>
            <span className="rounded-full border border-[#2A2229] bg-[#07070A] px-3 py-1 font-mono text-[11px] font-bold text-[#F2D9A6]">
              {quizState?.durationMinutes || 30} MIN
            </span>
          </div>

          <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-4 space-y-1.5 text-xs text-amber-200">
            <div className="font-bold uppercase tracking-wider text-[11px] flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4" /> Fullscreen Exam Rules (Strict 2-Strike Lock)
            </div>
            <ul className="list-disc pl-4 space-y-1 text-[11px] text-amber-100/90">
              <li>Entering launches mandatory <strong>Fullscreen Mode</strong> (all other tabs/apps blocked).</li>
              <li>Copy, paste, right-click, and DevTools shortcuts are disabled.</li>
              <li><strong>1st violation</strong> (tab switch / blur / exiting fullscreen) = Warning. <strong>2nd violation</strong> = Auto-submit &amp; lock.</li>
              <li>One shared attempt per confirmed team (Team Leader enters Team Code).</li>
            </ul>
          </div>

          <form onSubmit={handleEnterQuiz} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#E8C4B0]">
                Confirmed Team ID / Code
              </label>
              <input
                required
                value={teamCodeInput}
                onChange={(e) => setTeamCodeInput(e.target.value.toUpperCase())}
                placeholder="e.g. INC-1234"
                className="mt-1.5 w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-4 py-3 font-mono text-sm font-bold uppercase text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
              />
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-300">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#E8C4B0] py-3 text-xs font-bold uppercase tracking-wider text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-50"
            >
              <Maximize2 className="h-4 w-4" />
              {busy ? 'Entering Quiz...' : 'Enter Fullscreen Quiz'}
            </button>
          </form>

          <div className="text-center">
            <Link to="/tickets" className="text-xs text-[#B89AA2] hover:text-[#E8C4B0]">
              &larr; Back to My Pass
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 4. Waiting Room (Upcoming) or Paused or Ended
  if (quizState?.roundStatus !== 'live') {
    const status = quizState?.roundStatus || 'upcoming';
    return (
      <div className="flex min-h-screen select-none items-center justify-center bg-[#07070A] px-4 text-[#F4E9E4]">
        <div className="w-full max-w-md rounded-2xl border border-[#2A2229] bg-[#101015] p-8 text-center space-y-4">
          {status === 'paused' ? (
            <PauseCircle className="mx-auto h-12 w-12 text-amber-400" />
          ) : (
            <Clock className="mx-auto h-12 w-12 text-[#E8C4B0]" />
          )}
          <span className="inline-block rounded-full border border-[#2A2229] bg-[#07070A] px-3 py-1 font-mono text-[10px] font-bold uppercase text-[#F2D9A6]">
            {quizState?.teamName} &bull; {quizState?.teamCode}
          </span>
          <h1 className="font-serif text-2xl font-bold">
            {status === 'paused'
              ? 'Quiz Paused by Organizer'
              : status === 'ended'
              ? 'Quiz Round Ended'
              : 'Waiting for Round 2 to Start'}
          </h1>
          <p className="text-xs text-[#B89AA2]">
            {status === 'paused'
              ? 'Your answers are safely saved. Questions are hidden until the Organizer resumes the round.'
              : status === 'ended'
              ? 'Round 2 has ended and your saved answers have been submitted.'
              : 'Stay on this screen. The quiz will unlock automatically as soon as the Organizer starts Round 2.'}
          </p>
          <div className="rounded-xl border border-[#2A2229] bg-[#07070A] px-4 py-2 font-mono text-sm font-bold text-[#E8C4B0]">
            Remaining Time: {formatClock(remainingSec)}
          </div>
        </div>
      </div>
    );
  }

  // 5. Fullscreen Required Gate (if they exited fullscreen on Strike 1)
  if (!isFullscreen || warningModal) {
    return (
      <div className="flex min-h-screen select-none items-center justify-center bg-[#07070A] px-4 text-[#F4E9E4]">
        <div className="w-full max-w-md rounded-2xl border border-rose-500/50 bg-[#101015] p-8 text-center space-y-4 shadow-2xl">
          <AlertTriangle className="mx-auto h-12 w-12 text-rose-400" />
          <h1 className="font-serif text-2xl font-bold text-rose-300">
            {warningModal ? 'Anti-Cheat Warning (Strike 1 of 2)' : 'Fullscreen Required'}
          </h1>
          <p className="text-xs leading-relaxed text-[#F4E9E4]">
            {warningModal ||
              'You must remain in Fullscreen Mode for the entire duration of the quiz.'}
          </p>
          <div className="font-mono text-xs text-amber-300">
            Violations Recorded: {quizState?.violations || 0} / 2
          </div>
          <button
            type="button"
            onClick={async () => {
              await requestFullscreenSafe();
              setWarningModal(null);
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#E8C4B0] py-3 text-xs font-bold uppercase tracking-wider text-[#07070A] hover:bg-[#F2D9A6]"
          >
            <Maximize2 className="h-4 w-4" /> Re-Enter Fullscreen &amp; Continue
          </button>
        </div>
      </div>
    );
  }

  // 6. Active Full-Screen Quiz UI
  const questions = quizState?.questions || [];
  const activeQ = questions[currentIdx];
  const answeredCount = questions.filter((q) => typeof answers[q.id] === 'number').length;
  const progressPct = questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  return (
    <div className="flex min-h-screen select-none flex-col bg-[#07070A] text-[#F4E9E4]">
      {/* Top Quiz Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2A2229] bg-[#101015] px-5 py-3">
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-[#E8C4B0] px-2.5 py-1 font-mono text-xs font-bold text-[#07070A]">
            {quizState.teamCode}
          </span>
          <div>
            <div className="text-sm font-bold text-[#F4E9E4]">{quizState.teamName}</div>
            <div className="font-mono text-[10px] text-[#B89AA2]">
              Answered {answeredCount} / {questions.length} ({progressPct}%)
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-bold ${
              (quizState.violations || 0) > 0
                ? 'border-rose-500/50 bg-rose-950/40 text-rose-300'
                : 'border-[#2A2229] bg-[#07070A] text-[#B89AA2]'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Strikes: {quizState.violations || 0}/2
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 font-mono text-sm font-bold ${
              remainingSec <= 120
                ? 'border-rose-500/50 bg-rose-950/40 text-rose-300'
                : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
            }`}
          >
            <Clock className="h-4 w-4" />
            {formatClock(remainingSec)}
          </div>

          <button
            type="button"
            onClick={() => setConfirmSubmit(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-emerald-500"
          >
            <Send className="h-3.5 w-3.5" /> Submit Quiz
          </button>
        </div>
      </header>
      {/* Top Progress Bar */}
      <div className="h-1 w-full bg-[#16131A]">
        <div
          className="h-full bg-gradient-to-r from-[#E8C4B0] to-emerald-400 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Main Quiz Workspace */}
      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-6 p-5 lg:grid-cols-[1fr_18rem]">
        {/* Question Card */}
        {activeQ ? (
          <div className="flex flex-col justify-between rounded-2xl border border-[#2A2229] bg-[#101015] p-6 sm:p-7 space-y-6 shadow-xl">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2229] pb-3 font-mono text-xs">
                <span className="rounded-md bg-[#E8C4B0]/15 px-2.5 py-1 font-bold text-[#E8C4B0]">
                  Question {currentIdx + 1} / {questions.length}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFlaggedIds((f) => ({ ...f, [activeQ.id]: !f[activeQ.id] }))
                    }
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      flaggedIds[activeQ.id]
                        ? 'border-amber-400/60 bg-amber-950/40 text-amber-300'
                        : 'border-[#2A2229] bg-[#07070A] text-[#B89AA2] hover:border-[#E8C4B0]/40'
                    }`}
                  >
                    {flaggedIds[activeQ.id] ? '★ Marked for Review' : '☆ Mark for Review'}
                  </button>
                  <span className="rounded-md border border-[#2A2229] bg-[#07070A] px-2.5 py-1 text-[#F2D9A6]">
                    {activeQ.points || 1} pt{(activeQ.points || 1) > 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              <h2 className="text-base font-semibold leading-relaxed text-[#F4E9E4] sm:text-lg">
                {activeQ.prompt}
              </h2>

              {activeQ.codeSnippet && (
                <div className="overflow-hidden rounded-xl border border-[#2A2229] bg-[#07070A]">
                  <div className="flex items-center justify-between border-b border-[#2A2229] bg-[#141219] px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">
                    <span>main.c</span>
                    <span>C99</span>
                  </div>
                  <pre className="overflow-x-auto p-4 font-mono text-xs sm:text-sm leading-relaxed text-[#F2D9A6]">
                    <code>{activeQ.codeSnippet}</code>
                  </pre>
                </div>
              )}

              <div className="space-y-3 pt-1">
                {activeQ.options.map((opt, oi) => {
                  const selected = answers[activeQ.id] === oi;
                  const letter = ['A', 'B', 'C', 'D'][oi];
                  return (
                    <button
                      key={oi}
                      type="button"
                      onClick={() => handleSelectOption(activeQ.id, oi)}
                      className={`group flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-all duration-150 ${
                        selected
                          ? 'border-[#E8C4B0] bg-[#E8C4B0]/15 text-[#F4E9E4] shadow-sm ring-1 ring-[#E8C4B0]/40'
                          : 'border-[#2A2229] bg-[#07070A] text-[#C4A8B0] hover:border-[#4A3B45] hover:bg-[#141219]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold transition-colors ${
                            selected
                              ? 'bg-[#E8C4B0] text-[#07070A]'
                              : 'border border-[#2A2229] bg-[#101015] text-[#B89AA2] group-hover:border-[#E8C4B0]/50'
                          }`}
                        >
                          {letter}
                        </span>
                        <span className="font-mono text-xs sm:text-sm leading-snug">{opt}</span>
                      </div>
                      {selected && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#E8C4B0]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[#2A2229] pt-4">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-[#2A2229] bg-[#07070A] px-4 py-2 text-xs font-semibold text-[#F4E9E4] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>
              <button
                type="button"
                disabled={currentIdx >= questions.length - 1}
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="inline-flex items-center gap-1 rounded-lg bg-[#E8C4B0] px-4 py-2 text-xs font-bold text-[#07070A] disabled:opacity-40"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-8 text-center text-xs text-[#B89AA2]">
            No questions loaded.
          </div>
        )}

        {/* Question Navigator Palette */}
        <aside className="rounded-2xl border border-[#2A2229] bg-[#101015] p-4 space-y-4 self-start">
          <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#E8C4B0]">
            Question Palette
          </div>
          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const isCurrent = idx === currentIdx;
              const isAnswered = typeof answers[q.id] === 'number';
              const isFlagged = Boolean(flaggedIds[q.id]);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-9 rounded-lg font-mono text-xs font-bold transition-colors ${
                    isCurrent
                      ? 'border-2 border-[#E8C4B0] bg-[#E8C4B0] text-[#07070A]'
                      : isFlagged
                      ? 'border border-amber-400/60 bg-amber-950/40 text-amber-300'
                      : isAnswered
                      ? 'border border-emerald-500/40 bg-emerald-950/40 text-emerald-300'
                      : 'border border-[#2A2229] bg-[#07070A] text-[#B89AA2]'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-1.5 border-t border-[#2A2229] pt-3 font-mono text-[10px] text-[#B89AA2]">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs bg-[#E8C4B0]" /> Current</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs bg-emerald-500/60" /> Answered</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs bg-amber-400/70" /> Review</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-xs border border-[#2A2229] bg-[#07070A]" /> Unanswered</span>
          </div>
        </aside>
      </div>

      {/* Confirm Submit Modal */}
      {confirmSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#2A2229] bg-[#101015] p-6 space-y-4">
            <h2 className="font-serif text-xl font-bold text-[#F4E9E4]">Submit &amp; Lock Quiz?</h2>
            <p className="text-xs text-[#B89AA2]">
              You have answered <strong className="text-[#F4E9E4]">{answeredCount}</strong> out of{' '}
              <strong className="text-[#F4E9E4]">{questions.length}</strong> questions. Once submitted, your answers are locked and cannot be changed.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSubmit(false)}
                className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs font-semibold text-[#F4E9E4]"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitQuiz}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Confirm Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
