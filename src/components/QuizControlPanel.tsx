import { useCallback, useEffect, useState } from 'react';
import { Download, Lock, Pause, Play, Plus, RefreshCw, RotateCcw, Save, Square, Terminal, Trash2, Upload } from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import type { QuizAttemptSummary, QuizQuestionAdmin } from '../types';

interface QuizControlPanelProps {
  eventId: string;
  isSuperAdmin: boolean;
  isReadOnlyAdmin: boolean;
}

function getAuthToken() {
  return sessionStorage.getItem('biet_auth_token') || localStorage.getItem('biet_auth_token') || '';
}

export function QuizControlPanel({
  eventId,
  isSuperAdmin,
  isReadOnlyAdmin,
}: QuizControlPanelProps) {
  const { updateRoundStatus, restartRound } = useCampus();
  const [startingQuiz, setStartingQuiz] = useState(false);
  const [loading, setLoading] = useState(true);
  const [roundId, setRoundId] = useState('r-incepta-2');
  const [roundTitle, setRoundTitle] = useState('Round 2: C Programming Quiz');
  const [roundStatus, setRoundStatus] = useState('upcoming');
  const [questions, setQuestions] = useState<QuizQuestionAdmin[]>([]);
  const [attempts, setAttempts] = useState<QuizAttemptSummary[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Add single MCQ state
  const [prompt, setPrompt] = useState('');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctIndex, setCorrectIndex] = useState<0 | 1 | 2 | 3>(0);
  const [points, setPoints] = useState('1');

  // Bulk JSON import
  const [showBulk, setShowBulk] = useState(false);
  const [bulkJson, setBulkJson] = useState('');
  const [savingQuestions, setSavingQuestions] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [registeredTeamsCount, setRegisteredTeamsCount] = useState<number>(0);
  const [notStartedTeams, setNotStartedTeams] = useState<
    Array<{ ticketId: string; teamCode: string; teamName: string; leaderName: string }>
  >([]);
  const [teamTab, setTeamTab] = useState<'attending' | 'submitted' | 'not_started'>('attending');

  const getDurationSec = (startedAt?: string | null, submittedAt?: string | null): number | null => {
    if (!startedAt || !submittedAt) return null;
    const ms = new Date(submittedAt).getTime() - new Date(startedAt).getTime();
    return Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 1000) : null;
  };

  const formatDuration = (sec: number | null): string => {
    if (sec === null) return '—';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}m ${String(s).padStart(2, '0')}s`;
  };

  const sortedAttempts = [...attempts].sort((a, b) => {
    const scoreDiff = (b.score ?? -1) - (a.score ?? -1);
    if (scoreDiff !== 0) return scoreDiff;
    const durA = getDurationSec(a.startedAt, a.submittedAt) ?? Number.MAX_SAFE_INTEGER;
    const durB = getDurationSec(b.startedAt, b.submittedAt) ?? Number.MAX_SAFE_INTEGER;
    return durA - durB;
  });

  const handleExportResultsCsv = () => {
    const headers = [
      'Rank',
      'Team Name',
      'Team Code',
      'Leader Name',
      'Status',
      'Score',
      'Answered',
      'Total Questions',
      'Time Taken (s)',
      'Time Taken',
      'Strikes',
      'Terminated',
      'Started At',
      'Submitted At',
    ];
    const escapeCsv = (val: unknown) => {
      const str = String(val ?? '');
      return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
    };
    const rows = sortedAttempts.map((a, idx) => {
      const dur = getDurationSec(a.startedAt, a.submittedAt);
      return [
        idx + 1,
        a.teamName,
        a.teamCode,
        a.leaderName,
        a.status,
        a.score ?? '',
        a.answeredCount,
        a.totalQuestions,
        dur ?? '',
        formatDuration(dur),
        a.violations,
        a.terminatedByViolation ? 'YES' : 'NO',
        a.startedAt || '',
        a.submittedAt || '',
      ]
        .map(escapeCsv)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `quiz-results-${eventId}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };
  const [dbFlushStatus, setDbFlushStatus] = useState<{
    pending: boolean;
    lastFlushAt: string | null;
    lastFlushOk: boolean | null;
    lastFlushError: string | null;
  }>({ pending: false, lastFlushAt: null, lastFlushOk: null, lastFlushError: null });

  const loadQuizAdmin = useCallback(async () => {
    try {
      const token = getAuthToken();
      const res = await fetch(`/api/quiz/admin?eventId=${encodeURIComponent(eventId)}&roundId=${encodeURIComponent(roundId)}`, {
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) return;
      const data = await res.json();
      setRoundId(data.roundId || 'r-incepta-2');
      setRoundTitle(data.roundTitle || 'Round 2: C Programming Quiz');
      setRoundStatus(data.roundStatus || 'upcoming');
      setRemainingSeconds(typeof data.remainingSeconds === 'number' ? data.remainingSeconds : null);
      setRegisteredTeamsCount(typeof data.registeredTeamsCount === 'number' ? data.registeredTeamsCount : 0);
      setNotStartedTeams(Array.isArray(data.notStartedTeams) ? data.notStartedTeams : []);
      if (data.dbFlushStatus) {
        setDbFlushStatus(data.dbFlushStatus);
      }
      if (!dirty) {
        setQuestions(Array.isArray(data.questions) ? data.questions : []);
      }
      setAttempts(Array.isArray(data.attempts) ? data.attempts : []);
    } finally {
      setLoading(false);
    }
  }, [eventId, roundId, dirty]);

  useEffect(() => {
    loadQuizAdmin();
    const id = setInterval(() => {
      if (!document.hidden) loadQuizAdmin();
    }, 5000);
    return () => clearInterval(id);
  }, [loadQuizAdmin]);

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || !optA.trim() || !optB.trim() || !optC.trim() || !optD.trim()) {
      setError('Fill in the question prompt and all 4 options.');
      return;
    }
    setError('');
    const next: QuizQuestionAdmin = {
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      prompt: prompt.trim(),
      codeSnippet: codeSnippet.trim(),
      options: [optA.trim(), optB.trim(), optC.trim(), optD.trim()],
      correctIndex,
      points: Math.max(1, Number(points) || 1),
    };
    setQuestions((prev) => [...prev, next]);
    setDirty(true);
    setPrompt('');
    setCodeSnippet('');
    setOptA('');
    setOptB('');
    setOptC('');
    setOptD('');
    setCorrectIndex(0);
    setNotice('Added question to draft. Click "Save Question Bank" with Superadmin Key to publish.');
  };

  const handleBulkImport = () => {
    setError('');
    try {
      const parsed = JSON.parse(bulkJson);
      if (!Array.isArray(parsed)) throw new Error('JSON must be an array of questions.');
      const imported: QuizQuestionAdmin[] = parsed.map((item, idx) => {
        if (!item?.prompt || !Array.isArray(item?.options) || item.options.length !== 4) {
          throw new Error(`Item #${idx + 1} needs prompt and 4 options.`);
        }
        const ci = Number(item.correctIndex);
        if (![0, 1, 2, 3].includes(ci)) {
          throw new Error(`Item #${idx + 1} needs correctIndex 0, 1, 2, or 3.`);
        }
        return {
          id: `q-${Date.now()}-${idx}`,
          prompt: String(item.prompt).trim(),
          codeSnippet: String(item.codeSnippet || '').trim(),
          options: [
            String(item.options[0]).trim(),
            String(item.options[1]).trim(),
            String(item.options[2]).trim(),
            String(item.options[3]).trim(),
          ],
          correctIndex: ci as 0 | 1 | 2 | 3,
          points: Math.max(1, Number(item.points) || 1),
        };
      });
      setQuestions((prev) => [...prev, ...imported]);
      setDirty(true);
      setShowBulk(false);
      setBulkJson('');
      setNotice(`Imported ${imported.length} questions. Click "Save Question Bank" with Superadmin Key.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON');
    }
  };

  const handleSaveQuestions = async () => {
    const password = window.prompt(
      'Call Superadmin to continue.\nEnter Superadmin / DB Reset password to save Quiz Questions:'
    );
    if (!password || !password.trim()) return;
    setSavingQuestions(true);
    setError('');
    setNotice('');
    try {
      const token = getAuthToken();
      const res = await fetch('/api/quiz/admin/questions', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ eventId, roundId, questions, password: password.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to save questions.');
        return;
      }
      setQuestions(data.questions || questions);
      setDirty(false);
      setNotice(`Saved ${data.count} MCQ questions to database!`);
    } finally {
      setSavingQuestions(false);
    }
  };

  const handleResetAttempt = async (ticketId: string, teamName: string) => {
    const password = window.prompt(
      `Call Superadmin to continue.\nEnter Superadmin / DB Reset password to reset quiz attempt for "${teamName}":`
    );
    if (!password || !password.trim()) return;
    setError('');
    const token = getAuthToken();
    const res = await fetch('/api/quiz/admin/reset-attempt', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ eventId, roundId, ticketId, password: password.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to reset attempt.');
      return;
    }
    setNotice(`Reset quiz attempt for "${teamName}". They can now enter /quiz again.`);
    await loadQuizAdmin();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2A2229] bg-[#07070A] p-4">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#E8C4B0]">
            <Terminal className="h-3.5 w-3.5" /> {roundTitle}
          </span>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#F4E9E4]">
            <span>
              Status: <strong className="uppercase text-[#F2D9A6]">{roundStatus}</strong>
            </span>
            <span>&bull;</span>
            <span>
              Questions: <strong>{questions.length}</strong>
            </span>
            <span>&bull;</span>
            <span>
              Attempts: <strong>{attempts.length}</strong>
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#B89AA2]">
            <span>
              Participant link:{' '}
              <code className="text-[#E8C4B0]">
                {roundId === 'r-incepta-demo' ? '/quiz?roundId=r-incepta-demo' : '/quiz'}
              </code>
            </span>
            <div className="flex items-center gap-1 rounded-lg border border-[#2A2229] bg-[#101015] p-0.5">
              <button
                type="button"
                onClick={() => setRoundId('r-incepta-2')}
                className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                  roundId !== 'r-incepta-demo'
                    ? 'bg-[#E8C4B0] text-[#07070A]'
                    : 'text-[#B89AA2] hover:text-[#F4E9E4]'
                }`}
              >
                Round 2 Quiz
              </button>
              <button
                type="button"
                onClick={() => setRoundId('r-incepta-demo')}
                className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                  roundId === 'r-incepta-demo'
                    ? 'bg-sky-400 text-[#07070A]'
                    : 'text-[#B89AA2] hover:text-[#F4E9E4]'
                }`}
              >
                Demo Round
              </button>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!isReadOnlyAdmin && roundStatus !== 'upcoming' && (
            <>
              {roundStatus === 'live' && (
                <button
                  type="button"
                  disabled={startingQuiz}
                  onClick={async () => {
                    setStartingQuiz(true);
                    setError('');
                    const res = await updateRoundStatus(eventId, roundId, 'paused');
                    setStartingQuiz(false);
                    if (!res.ok) setError(res.error || 'Failed to pause quiz.');
                    await loadQuizAdmin();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                >
                  <Pause className="h-3.5 w-3.5" /> Pause
                </button>
              )}
              {roundStatus === 'paused' && (
                <button
                  type="button"
                  disabled={startingQuiz}
                  onClick={async () => {
                    setStartingQuiz(true);
                    setError('');
                    const res = await updateRoundStatus(eventId, roundId, 'live');
                    setStartingQuiz(false);
                    if (!res.ok) setError(res.error || 'Failed to resume quiz.');
                    await loadQuizAdmin();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" /> Resume
                </button>
              )}
              {roundStatus === 'ended' && (
                <button
                  type="button"
                  disabled={startingQuiz}
                  onClick={async () => {
                    const pw = window.prompt('Call Superadmin to continue.\nEnter Superadmin / DB Reset key to Reopen quiz:');
                    if (!pw || !pw.trim()) return;
                    setStartingQuiz(true);
                    setError('');
                    const res = await updateRoundStatus(eventId, roundId, 'live', pw.trim());
                    setStartingQuiz(false);
                    if (!res.ok) setError(res.error || 'Failed to reopen quiz.');
                    await loadQuizAdmin();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" /> Reopen
                </button>
              )}
              {roundStatus !== 'ended' && (
                <button
                  type="button"
                  disabled={startingQuiz}
                  onClick={async () => {
                    const pw = window.prompt('Call Superadmin to continue.\nEnter Superadmin / DB Reset key to End & Lock quiz:');
                    if (!pw || !pw.trim()) return;
                    setStartingQuiz(true);
                    setError('');
                    const res = await updateRoundStatus(eventId, roundId, 'ended', pw.trim());
                    setStartingQuiz(false);
                    if (!res.ok) setError(res.error || 'Failed to end quiz.');
                    await loadQuizAdmin();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/40 disabled:opacity-50"
                >
                  <Square className="h-3.5 w-3.5" /> End
                </button>
              )}
              <button
                type="button"
                disabled={startingQuiz}
                onClick={async () => {
                  const pw = window.prompt('Call Superadmin to continue.\nEnter Superadmin / DB Reset key to Restart quiz timer:');
                  if (!pw || !pw.trim()) return;
                  setStartingQuiz(true);
                  setError('');
                  const res = await restartRound(eventId, roundId, pw.trim());
                  setStartingQuiz(false);
                  if (!res.ok) setError(res.error || 'Failed to restart quiz.');
                  await loadQuizAdmin();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-900/40 disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Restart
              </button>
            </>
          )}
          <button
            type="button"
            onClick={loadQuizAdmin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs font-semibold text-[#E8C4B0] hover:border-[#E8C4B0]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Live Quiz Status & 5s DB Sync Strip */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        <div className="rounded-xl border border-[#2A2229] bg-[#0B0A0F] px-3 py-2.5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">Quiz Status</div>
          <div className="mt-1 flex items-center gap-2">
            <span className={`font-mono text-sm font-bold uppercase ${
              roundStatus === 'live'
                ? 'text-emerald-400'
                : roundStatus === 'paused'
                  ? 'text-amber-400'
                  : roundStatus === 'ended'
                    ? 'text-rose-400'
                    : 'text-[#E8C4B0]'
            }`}>
              {roundStatus}
            </span>
            {remainingSeconds !== null && (roundStatus === 'live' || roundStatus === 'paused') && (
              <span className="font-mono text-xs text-[#B89AA2]">
                {Math.floor(remainingSeconds / 60)}:{String(remainingSeconds % 60).padStart(2, '0')}
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#2A2229] bg-[#0B0A0F] px-3 py-2.5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">Logged In</div>
          <div className="mt-1 font-mono text-sm font-bold text-[#F4E9E4]">
            {attempts.length} <span className="text-xs font-normal text-[#B89AA2]">/ {registeredTeamsCount}</span>
          </div>
        </div>

        <div className="rounded-xl border border-[#2A2229] bg-[#0B0A0F] px-3 py-2.5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">Not Started</div>
          <div className="mt-1 font-mono text-sm font-bold text-amber-300">
            {Math.max(0, registeredTeamsCount - attempts.length)}
          </div>
        </div>

        <div className="rounded-xl border border-[#2A2229] bg-[#0B0A0F] px-3 py-2.5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">Active / Done</div>
          <div className="mt-1 font-mono text-sm font-bold text-[#F4E9E4]">
            <span className="text-emerald-400">{attempts.filter((a) => a.status === 'in_progress').length}</span>
            <span className="mx-1 text-[#B89AA2]">/</span>
            <span className="text-sky-400">{attempts.filter((a) => a.status !== 'in_progress').length}</span>
          </div>
        </div>

        <div className="col-span-2 sm:col-span-1 rounded-xl border border-[#2A2229] bg-[#0B0A0F] px-3 py-2.5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">5s DB Sync</div>
          <div className="mt-1 font-mono text-xs font-semibold truncate" title={dbFlushStatus.lastFlushError || ''}>
            {dbFlushStatus.pending ? (
              <span className="text-amber-300">Syncing (5s)...</span>
            ) : dbFlushStatus.lastFlushOk === false ? (
              <span className="text-rose-400">Error: {dbFlushStatus.lastFlushError || 'Failed'}</span>
            ) : dbFlushStatus.lastFlushOk === true && dbFlushStatus.lastFlushAt ? (
              <span className="text-emerald-400">
                Saved {new Date(dbFlushStatus.lastFlushAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            ) : (
              <span className="text-[#B89AA2]">Idle</span>
            )}
          </div>
        </div>
      </div>

      {/* Top Violation / Strike Alert Banner */}
      {attempts.some((a) => a.violations > 0) && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/25 px-4 py-3">
          <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-rose-300">
            Anti-Cheat Alerts ({attempts.filter((a) => a.violations > 0).length} Teams)
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {attempts
              .filter((a) => a.violations > 0)
              .map((a) => (
                <div
                  key={a.ticketId}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] ${
                    a.terminatedByViolation
                      ? 'border-rose-500/50 bg-rose-950/60 text-rose-200'
                      : 'border-amber-500/40 bg-amber-950/40 text-amber-200'
                  }`}
                >
                  <span className="font-bold">{a.teamName}</span> ({a.teamCode}) &bull;{' '}
                  {a.terminatedByViolation ? 'LOCKED (2/2)' : `Strike ${a.violations}/2`}
                </div>
              ))}
          </div>
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs font-semibold text-emerald-300">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-2.5 text-xs font-semibold text-rose-300">
          {error}
        </div>
      )}

      {roundStatus === 'upcoming' && !isSuperAdmin ? (
        <div className="rounded-2xl border border-amber-500/35 bg-[#07070A] p-8 text-center space-y-3">
          <Lock className="mx-auto h-9 w-9 text-amber-400" />
          <h3 className="font-serif text-xl font-bold text-[#F4E9E4]">
            Quiz Not Started Yet
          </h3>
          <p className="mx-auto max-w-md text-xs text-[#B89AA2]">
            {roundTitle} is currently turned off. Once <strong>Superadmin</strong> starts the quiz, all live progress, strike monitors, and dashboards will appear here.
          </p>
        </div>
      ) : (
        <>
          {roundStatus === 'upcoming' && isSuperAdmin && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-4">
              <div>
                <div className="font-mono text-xs font-bold uppercase text-emerald-300">
                  Quiz Ready to Launch
                </div>
                <p className="mt-0.5 text-xs text-[#B89AA2]">
                  Turn on &amp; start Round 2 Quiz to unlock live dashboards for Organizers &amp; Admins and open <code className="text-[#E8C4B0]">/quiz</code> for confirmed teams.
                </p>
              </div>
              <button
                type="button"
                disabled={startingQuiz}
                onClick={async () => {
                  setStartingQuiz(true);
                  setError('');
                  const res = await updateRoundStatus(eventId, roundId, 'live');
                  setStartingQuiz(false);
                  if (!res.ok) {
                    setError(res.error || 'Could not start quiz.');
                  }
                  await loadQuizAdmin();
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {startingQuiz ? 'Starting...' : 'Start Quiz'}
              </button>
            </div>
          )}

      {/* Live Team Attempts & Anti-Cheat Monitor */}
      {roundStatus !== 'upcoming' && (
      <div className="overflow-x-auto rounded-xl border border-[#2A2229] bg-[#07070A]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2229] px-4 py-2.5">
          <div className="font-mono text-xs font-bold uppercase text-[#E8C4B0]">
            Live Quiz Monitor
          </div>
          <div className="flex items-center gap-1.5">
            {isSuperAdmin && attempts.length > 0 && (
              <button
                type="button"
                onClick={handleExportResultsCsv}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-300 hover:bg-emerald-900/40"
              >
                <Download className="h-3 w-3" /> Export CSV
              </button>
            )}
            <button
              type="button"
              onClick={() => setTeamTab('attending')}
              className={`rounded-lg px-3 py-1 font-mono text-xs font-semibold transition ${
                teamTab === 'attending'
                  ? 'bg-[#E8C4B0] text-[#07070A]'
                  : 'border border-[#2A2229] bg-[#101015] text-[#B89AA2] hover:text-[#F4E9E4]'
              }`}
            >
              Attending ({attempts.filter((a) => a.status === 'in_progress').length})
            </button>
            <button
              type="button"
              onClick={() => setTeamTab('submitted')}
              className={`rounded-lg px-3 py-1 font-mono text-xs font-semibold transition ${
                teamTab === 'submitted'
                  ? 'bg-emerald-400 text-[#07070A]'
                  : 'border border-[#2A2229] bg-[#101015] text-[#B89AA2] hover:text-[#F4E9E4]'
              }`}
            >
              Submitted ({attempts.filter((a) => a.status !== 'in_progress').length})
            </button>
            <button
              type="button"
              onClick={() => setTeamTab('not_started')}
              className={`rounded-lg px-3 py-1 font-mono text-xs font-semibold transition ${
                teamTab === 'not_started'
                  ? 'bg-amber-400 text-[#07070A]'
                  : 'border border-[#2A2229] bg-[#101015] text-[#B89AA2] hover:text-[#F4E9E4]'
              }`}
            >
              Not Started ({notStartedTeams.length})
            </button>
          </div>
        </div>
        {loading ? (
          <p className="p-6 text-center text-xs text-[#B89AA2]">Loading quiz data...</p>
        ) : teamTab === 'not_started' ? (
          notStartedTeams.length === 0 ? (
            <p className="p-6 text-center text-xs text-emerald-300">
              All confirmed teams have started the quiz!
            </p>
          ) : (
            <table className="w-full text-left font-mono text-xs text-[#F4E9E4]">
              <thead className="border-b border-[#2A2229] bg-[#101015] text-[10px] uppercase text-[#B89AA2]">
                <tr>
                  <th className="px-4 py-2.5">Team Name</th>
                  <th className="px-4 py-2.5">Team Code</th>
                  <th className="px-4 py-2.5">Leader</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A2229]/60">
                {notStartedTeams.map((t) => (
                  <tr key={t.ticketId} className="hover:bg-[#101015]/60">
                    <td className="px-4 py-2.5 font-sans font-semibold text-[#F4E9E4]">{t.teamName}</td>
                    <td className="px-4 py-2.5 text-[#E8C4B0]">{t.teamCode}</td>
                    <td className="px-4 py-2.5 text-[#B89AA2]">{t.leaderName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : attempts.length === 0 ? (
          <p className="p-6 text-center text-xs text-[#B89AA2]">
            No teams have entered the quiz yet.
          </p>
        ) : (
          <table className="w-full text-left font-mono text-xs text-[#F4E9E4]">
            <thead className="border-b border-[#2A2229] bg-[#101015] text-[10px] uppercase text-[#B89AA2]">
              <tr>
                <th className="px-4 py-2.5">Team</th>
                <th className="px-4 py-2.5">Answered</th>
                <th className="px-4 py-2.5">Time Taken</th>
                <th className="px-4 py-2.5">Strikes</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Score</th>
                {isSuperAdmin && <th className="px-4 py-2.5 text-right">Reset</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2A2229]">
              {sortedAttempts
                .filter((a) =>
                  teamTab === 'attending' ? a.status === 'in_progress' : a.status !== 'in_progress'
                )
                .map((a) => (
                <tr key={a.ticketId}>
                  <td className="px-4 py-2.5">
                    <div className="font-sans font-semibold text-[#F4E9E4]">{a.teamName}</div>
                    <div className="text-[10px] text-[#B89AA2]">
                      {a.teamCode} &bull; {a.leaderName}
                    </div>
                  </td>
                  <td className="px-4 py-2.5">
                    {a.answeredCount} / {a.totalQuestions}
                  </td>
                  <td className="px-4 py-2.5 text-[#B89AA2]">
                    {a.status === 'submitted' ? formatDuration(getDurationSec(a.startedAt, a.submittedAt)) : 'Live'}
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                        a.violations >= 2
                          ? 'bg-rose-950/50 text-rose-300'
                          : a.violations === 1
                          ? 'bg-amber-950/50 text-amber-300'
                          : 'bg-[#101015] text-[#B89AA2]'
                      }`}
                    >
                      {a.violations}/2{a.terminatedByViolation ? ' (LOCKED)' : ''}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 uppercase text-[10px]">
                    {a.status === 'submitted' ? (
                      <span className="text-emerald-300 font-bold">Submitted</span>
                    ) : (
                      <span className="text-sky-300 font-bold">In Progress</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 font-bold text-[#F2D9A6]">
                    {a.score !== null ? `${a.score}/100` : '—'}
                  </td>
                  {isSuperAdmin && (
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleResetAttempt(a.ticketId, a.teamName)}
                        className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-950/30 px-2 py-1 text-[10px] font-semibold text-amber-200 hover:bg-amber-900/40"
                      >
                        <RotateCcw className="h-3 w-3" /> Reset
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      )}

      {/* Superadmin-Only Question Bank Editor */}
      {!isSuperAdmin ? (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-200">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            {isReadOnlyAdmin
              ? 'Admin access is view-only. Call Superadmin to edit quiz questions.'
              : 'Question bank editing is locked to Superadmin. Organizers can monitor attempts and Start/Pause/Resume Round 2.'}
          </span>
        </div>
      ) : (
        <div className="space-y-4 rounded-xl border border-[#2A2229] bg-[#07070A] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2229] pb-3">
            <div>
              <div className="font-mono text-xs font-bold uppercase text-[#E8C4B0]">
                Superadmin C MCQ Question Bank ({questions.length})
              </div>
              <p className="text-[11px] text-[#B89AA2]">
                Add/edit MCQs below or import JSON, then click Save Question Bank (requires Superadmin Key).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowBulk((b) => !b)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs font-semibold text-[#E8C4B0]"
              >
                <Upload className="h-3.5 w-3.5" /> {showBulk ? 'Hide Bulk JSON' : 'Bulk Import JSON'}
              </button>
              <button
                type="button"
                disabled={savingQuestions}
                onClick={handleSaveQuestions}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8C4B0] px-4 py-1.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {savingQuestions ? 'Saving...' : `Save Question Bank${dirty ? ' *' : ''}`}
              </button>
            </div>
          </div>

          {showBulk && (
            <div className="space-y-2 rounded-xl border border-[#2A2229] bg-[#101015] p-3">
              <textarea
                rows={5}
                value={bulkJson}
                onChange={(e) => setBulkJson(e.target.value)}
                placeholder='[{"prompt":"What is sizeof(char)?","codeSnippet":"","options":["1","2","4","8"],"correctIndex":0}]'
                className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] p-2.5 font-mono text-xs text-[#F4E9E4] outline-none"
              />
              <button
                type="button"
                onClick={handleBulkImport}
                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
              >
                Import Questions into Draft
              </button>
            </div>
          )}

          <form onSubmit={handleAddQuestion} className="grid gap-3 rounded-xl border border-[#2A2229] bg-[#101015] p-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#E8C4B0]">Question Prompt *</label>
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g. What is the output of the following C code?"
                className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#B89AA2]">Optional C Code Snippet</label>
              <textarea
                rows={3}
                value={codeSnippet}
                onChange={(e) => setCodeSnippet(e.target.value)}
                placeholder="int x = 5; printf(&quot;%d&quot;, x++);"
                className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] p-2.5 font-mono text-xs text-[#F2D9A6] outline-none"
              />
            </div>
            <input
              value={optA}
              onChange={(e) => setOptA(e.target.value)}
              placeholder="Option A *"
              className="rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4]"
            />
            <input
              value={optB}
              onChange={(e) => setOptB(e.target.value)}
              placeholder="Option B *"
              className="rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4]"
            />
            <input
              value={optC}
              onChange={(e) => setOptC(e.target.value)}
              placeholder="Option C *"
              className="rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4]"
            />
            <input
              value={optD}
              onChange={(e) => setOptD(e.target.value)}
              placeholder="Option D *"
              className="rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4]"
            />
            <select
              value={correctIndex}
              onChange={(e) => setCorrectIndex(Number(e.target.value) as 0 | 1 | 2 | 3)}
              className="rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4]"
            >
              <option value={0}>Correct: Option A</option>
              <option value={1}>Correct: Option B</option>
              <option value={2}>Correct: Option C</option>
              <option value={3}>Correct: Option D</option>
            </select>
            <div className="flex items-end gap-2">
              <div className="w-24">
                <label className="block text-[10px] font-semibold uppercase tracking-wider text-[#B89AA2] mb-1">
                  Points
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={points}
                  onChange={(e) => setPoints(e.target.value.replace(/\D/g, ''))}
                  placeholder="1"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] outline-none"
                />
              </div>
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <Plus className="h-3.5 w-3.5" /> Add MCQ
              </button>
            </div>
          </form>

          {questions.length > 0 && (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[#2A2229] bg-[#101015] p-3 text-xs text-[#F4E9E4]"
                >
                  <div>
                    <div className="font-semibold">
                      Q{idx + 1}. {q.prompt}
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-[#B89AA2]">
                      Correct: <span className="text-emerald-300">{['A', 'B', 'C', 'D'][q.correctIndex]}</span> ({q.options[q.correctIndex]}) &bull; {q.points || 1} pt
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setQuestions((prev) => prev.filter((item) => item.id !== q.id));
                      setDirty(true);
                    }}
                    className="text-rose-400 hover:text-rose-300"
                    aria-label="Delete question"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
        </>
      )}
    </div>
  );
}
