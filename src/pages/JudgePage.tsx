import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Gavel,
  Trophy,
  CheckCircle2,
  ExternalLink,
  Search,
  Download,
  Sliders,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import { exportToCsv } from '../utils/exportCsv';

export function JudgePage() {
  const { currentUser, events, tickets, submissions, gradeSubmission, gradeTeam } = useCampus();

  // Access check: judge, organizer, admin, superadmin
  const isAuthorized =
    currentUser && ['judge', 'organizer', 'admin', 'superadmin'].includes(currentUser.role);

  // Selected event filter
  const [selectedEventId, setSelectedEventId] = useState<string>(
    currentUser?.assignedEventId || events[0]?.id || ''
  );
  const [selectedRoundId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'desk' | 'leaderboard'>('desk');

  // Active Rubric Form state
  const [rubric, setRubric] = useState({
    innovation: 20 as number | string,
    technical: 20 as number | string,
    design: 20 as number | string,
    presentation: 20 as number | string,
  });
  const [feedback, setFeedback] = useState('');
  const [isQualified, setIsQualified] = useState(false);
  const [saving, setSaving] = useState(false);

  const updateRubricVal = (field: 'innovation' | 'technical' | 'design' | 'presentation', rawVal: string) => {
    if (rawVal === '') {
      setRubric((prev) => ({ ...prev, [field]: '' }));
      return;
    }
    const n = parseInt(rawVal, 10);
    if (!isNaN(n)) {
      const clamped = Math.max(0, Math.min(25, n));
      setRubric((prev) => ({ ...prev, [field]: clamped }));
    }
  };

  const activeEvent = events.find((e) => e.id === selectedEventId) || events[0];

  // Combined list: all registered teams for this event + any direct submissions
  const eventSubmissions = useMemo(() => {
    const subsForEvent = submissions.filter((s) => {
      if (s.eventId !== selectedEventId) return false;
      if (selectedRoundId !== 'all' && s.roundId !== selectedRoundId) return false;
      return true;
    });

    const teamsForEvent = tickets.filter((t) => t.eventId === selectedEventId);
    const merged = [...subsForEvent];

    for (const t of teamsForEvent) {
      const alreadyInSubs = merged.some(
        (s) => s.userId === t.userId || s.teamName.toLowerCase() === t.teamName.toLowerCase()
      );
      if (!alreadyInSubs) {
        merged.push({
          id: `team:${t.id}`,
          eventId: t.eventId,
          roundId: activeEvent?.rounds?.[0]?.id || 'r-eval',
          userId: t.userId,
          userName: t.userName,
          teamName: t.teamName,
          content: `Pass ${t.code} (${t.members?.length || 1} members)`,
          submittedAt: t.bookedAt,
        });
      }
    }

    if (!searchQuery.trim()) return merged;
    const q = searchQuery.toLowerCase();
    return merged.filter(
      (s) =>
        s.teamName.toLowerCase().includes(q) ||
        s.userName.toLowerCase().includes(q) ||
        s.content.toLowerCase().includes(q)
    );
  }, [submissions, tickets, selectedEventId, selectedRoundId, searchQuery, activeEvent]);

  // Active selected submission
  const activeSub = useMemo(() => {
    if (selectedSubId) {
      return eventSubmissions.find((s) => s.id === selectedSubId) || eventSubmissions[0];
    }
    return eventSubmissions[0] || null;
  }, [eventSubmissions, selectedSubId]);

  // When activeSub changes, populate form
  React.useEffect(() => {
    if (activeSub) {
      if (activeSub.rubric) {
        setRubric({
          innovation: activeSub.rubric.innovation ?? 20,
          technical: activeSub.rubric.technical ?? 20,
          design: activeSub.rubric.design ?? 20,
          presentation: activeSub.rubric.presentation ?? 20,
        });
      } else if (activeSub.score !== undefined && activeSub.score !== null) {
        const part = Math.round(activeSub.score / 4);
        setRubric({
          innovation: part,
          technical: part,
          design: part,
          presentation: activeSub.score - part * 3,
        });
      } else {
        setRubric({ innovation: 20, technical: 20, design: 20, presentation: 20 });
      }
      setFeedback(activeSub.feedback || '');
      setIsQualified(Boolean(activeSub.qualified));
    }
  }, [activeSub?.id]);

  const numInnovation = Number(rubric.innovation) || 0;
  const numTechnical = Number(rubric.technical) || 0;
  const numDesign = Number(rubric.design) || 0;
  const numPresentation = Number(rubric.presentation) || 0;
  const totalScore = numInnovation + numTechnical + numDesign + numPresentation;

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSub) return;
    setSaving(true);
    const rubricPayload = {
      innovation: numInnovation,
      technical: numTechnical,
      design: numDesign,
      presentation: numPresentation,
    };
    try {
      if (activeSub.id.startsWith('team:')) {
        await gradeTeam({
          eventId: activeSub.eventId,
          roundId: activeSub.roundId,
          userId: activeSub.userId,
          userName: activeSub.userName,
          teamName: activeSub.teamName,
          score: totalScore,
          qualified: isQualified,
          rubric: rubricPayload,
          feedback: feedback.trim(),
        });
      } else {
        await gradeSubmission(
          activeSub.id,
          totalScore,
          isQualified,
          rubricPayload,
          feedback.trim()
        );
      }
    } finally {
      setSaving(false);
    }
  };

  const handleExportJudgeSheet = () => {
    const headers = [
      'Submission ID',
      'Team Name',
      'Primary Lead',
      'Event',
      'Round ID',
      'Project Link',
      'Innovation (25)',
      'Technical (25)',
      'Design (25)',
      'Presentation (25)',
      'Total Score (100)',
      'Qualified / Finalist',
      'Judge Feedback',
      'Evaluated By',
    ];
    const rows = eventSubmissions.map((s) => [
      s.id,
      `"${s.teamName.replace(/"/g, '""')}"`,
      `"${s.userName.replace(/"/g, '""')}"`,
      activeEvent?.title || s.eventId,
      s.roundId,
      s.content,
      s.rubric?.innovation ?? '',
      s.rubric?.technical ?? '',
      s.rubric?.design ?? '',
      s.rubric?.presentation ?? '',
      s.score ?? '',
      s.qualified ? 'YES' : 'NO',
      `"${(s.feedback || '').replace(/"/g, '""')}"`,
      s.evaluatedBy || '',
    ]);
    exportToCsv(`BIET_Jury_Evaluation_${activeEvent?.title.replace(/\s+/g, '_') || 'Event'}`, headers, rows);
  };

  if (!isAuthorized) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center animate-fade-up">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
          <Gavel className="h-7 w-7" />
        </div>
        <h1 className="mt-4 font-serif text-2xl font-bold text-[#F4E9E4]">
          Jury Access Restricted
        </h1>
        <p className="mt-2 text-sm text-[#B89AA2]">
          Please sign in with an official Judge, Evaluator, or Organizer account to access the scoring desk.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-block rounded-full bg-[#E8C4B0] px-6 py-2.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6] transition-colors"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const evaluatedCount = eventSubmissions.filter((s) => s.score !== undefined && s.score !== null).length;
  const finalistsCount = eventSubmissions.filter((s) => s.qualified).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2A2229] pb-6">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-[#E8C4B0] flex items-center gap-1.5 font-bold">
            <Gavel className="w-3.5 h-3.5" /> Jury &amp; Evaluator Desk
          </span>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-[#F4E9E4]">
            Official Evaluation Console
          </h1>
          <p className="mt-1 text-sm text-[#B89AA2]">
            Review team submissions, score 4-part rubrics, provide feedback &amp; shortlist finalists.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleExportJudgeSheet}
            className="inline-flex items-center gap-1.5 border border-[#141413] bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] hover:bg-[#FAF8F5] transition-colors shadow-xs rounded-lg"
          >
            <Download className="w-3.5 h-3.5 text-[#D94E28]" /> Export Score Sheet
          </button>

          <div className="flex bg-[#E4E0D8]/40 p-1 rounded-xl border border-[#E4E0D8]">
            <button
              onClick={() => setViewMode('desk')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors duration-150 ease-out active:scale-[0.98] ${
                viewMode === 'desk'
                  ? 'bg-[#141413] text-white shadow-xs'
                  : 'text-[#4A4843] hover:text-[#141413]'
              }`}
            >
              Scoring Desk
            </button>
            <button
              onClick={() => setViewMode('leaderboard')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors duration-150 ease-out active:scale-[0.98] ${
                viewMode === 'leaderboard'
                  ? 'bg-[#141413] text-white shadow-xs'
                  : 'text-[#4A4843] hover:text-[#141413]'
              }`}
            >
              Rankings ({evaluatedCount})
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Bar & Event Selector */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E4E0D8] p-4 rounded-2xl md:col-span-2 flex flex-col justify-between">
          <label className="text-[11px] font-bold uppercase tracking-wider text-[#6B6861] block mb-1.5">
            Active Event Evaluated
          </label>
          <div className="flex gap-2">
            <select
              value={selectedEventId}
              onChange={(e) => {
                setSelectedEventId(e.target.value);
                setSelectedSubId(null);
              }}
              className="w-full border border-[#E4E0D8] bg-[#FAF8F5] px-3 py-2 rounded-xl text-xs font-bold text-[#141413] focus:border-[#D94E28] outline-none"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title} ({ev.category})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="bg-white border border-[#E4E0D8] p-4 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B6861]">Evaluated</span>
            <div className="text-2xl font-serif font-bold text-[#141413] mt-0.5">
              {evaluatedCount} / {eventSubmissions.length}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-[#E4E0D8] p-4 rounded-2xl flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B6861]">Finalists Picked</span>
            <div className="text-2xl font-serif font-bold text-[#D94E28] mt-0.5">
              {finalistsCount} Teams
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center">
            <Trophy className="w-5 h-5" />
          </div>
        </div>
      </div>

      {viewMode === 'leaderboard' ? (
        /* LIVE JURY RANKINGS OVERVIEW */
        <div className="bg-white border border-[#E4E0D8] rounded-2xl p-6 space-y-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-[#FAF8F5] pb-4">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#141413]">
                Jury Leaderboard &amp; Ranked Standings
              </h2>
              <p className="text-xs text-[#6B6861] mt-0.5">
                Teams ranked by cumulative evaluation score for {activeEvent?.title}.
              </p>
            </div>
            <button
              onClick={() => setViewMode('desk')}
              className="text-xs font-semibold text-[#D94E28] hover:underline"
            >
              ← Back to Scoring Desk
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E4E0D8] text-[11px] uppercase tracking-wider text-[#6B6861] bg-[#FAF8F5]">
                  <th className="py-3 px-4 font-bold">Rank</th>
                  <th className="py-3 px-4 font-bold">Team Name</th>
                  <th className="py-3 px-4 font-bold">Project Link</th>
                  <th className="py-3 px-4 font-bold text-center">Innovation</th>
                  <th className="py-3 px-4 font-bold text-center">Tech</th>
                  <th className="py-3 px-4 font-bold text-center">Design</th>
                  <th className="py-3 px-4 font-bold text-center">Pitch</th>
                  <th className="py-3 px-4 font-bold text-center">Total Score</th>
                  <th className="py-3 px-4 font-bold text-center">Status</th>
                  <th className="py-3 px-4 font-bold">Evaluator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E0D8]">
                {eventSubmissions
                  .filter((s) => s.score !== undefined && s.score !== null)
                  .sort((a, b) => (b.score || 0) - (a.score || 0))
                  .map((sub, idx) => {
                    const isTop3 = idx < 3;
                    return (
                      <tr key={sub.id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold">
                          {idx === 0 && '🥇 #1'}
                          {idx === 1 && '🥈 #2'}
                          {idx === 2 && '🥉 #3'}
                          {idx > 2 && `#${idx + 1}`}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#141413]">{sub.teamName}</div>
                          <div className="text-[10px] text-[#6B6861]">{sub.userName}</div>
                        </td>
                        <td className="py-3 px-4">
                          <a
                            href={sub.content.startsWith('http') ? sub.content : `https://${sub.content}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-mono text-[11px] text-[#D94E28] hover:underline max-w-[180px] truncate"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            <span className="truncate">{sub.content}</span>
                          </a>
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-stone-600">
                          {sub.rubric?.innovation ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-stone-600">
                          {sub.rubric?.technical ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-stone-600">
                          {sub.rubric?.design ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-center font-mono text-stone-600">
                          {sub.rubric?.presentation ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`inline-block font-mono font-bold px-2 py-0.5 rounded ${
                              isTop3
                                ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                : 'bg-stone-100 text-stone-900'
                            }`}
                          >
                            {sub.score} / 100
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          {sub.qualified ? (
                            <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full text-[10px] font-bold">
                              <Trophy className="w-3 h-3 text-amber-600" /> Finalist
                            </span>
                          ) : (
                            <span className="text-[#52504A] font-mono text-[10px]">Reviewed</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-[10px] text-[#52504A]">
                          {sub.evaluatedBy || 'Staff'}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* 2-COLUMN SCORING DESK */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT: SUBMISSION QUEUE */}
          <div className="lg:col-span-5 bg-white border border-[#E4E0D8] rounded-2xl p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#FAF8F5] pb-3">
              <h3 className="font-serif text-lg font-bold text-[#141413]">
                Teams &amp; Evaluation Queue ({eventSubmissions.length})
              </h3>
              <span className="font-mono text-xs text-[#6B6861]">
                {evaluatedCount} scored
              </span>
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#52504A] absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search team or student name..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E4E0D8] bg-[#FAF8F5] text-xs font-medium text-[#141413] focus:border-[#D94E28] outline-none"
              />
            </div>

            {/* Queue List */}
            <div className="space-y-2 max-h-[620px] overflow-y-auto pr-1">
              {eventSubmissions.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#6B6861]">
                  No project submissions found for this event yet.
                </p>
              ) : (
                eventSubmissions.map((sub) => {
                  const isSelected = activeSub?.id === sub.id;
                  const isEvaluated = sub.score !== undefined && sub.score !== null;

                  return (
                    <div
                      key={sub.id}
                      onClick={() => setSelectedSubId(sub.id)}
                      className={`p-3.5 rounded-xl border cursor-pointer transition-[border-color,background-color] duration-150 ease-out ${
                        isSelected
                          ? 'border-[#D94E28] bg-orange-50/40 shadow-xs'
                          : 'border-[#E4E0D8] hover:border-stone-400 bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm text-[#141413] flex items-center gap-1.5">
                            {sub.teamName}
                            {sub.qualified && (
                              <Trophy className="w-3.5 h-3.5 text-amber-600 inline" />
                            )}
                          </div>
                          <div className="text-[11px] text-[#6B6861] mt-0.5">
                            Lead: {sub.userName}
                          </div>
                        </div>

                        <div>
                          {isEvaluated ? (
                            <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded font-mono font-bold text-[11px]">
                              {sub.score}/100
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded font-mono text-[10px] uppercase font-semibold">
                              Pending
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="mt-2.5 pt-2 border-t border-stone-100 flex items-center justify-between text-[11px] font-mono text-[#52504A]">
                        <span className="truncate max-w-[200px]">{sub.content}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#52504A]" />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT: OFFICIAL 4-CRITERION RUBRIC DESK */}
          <div className="lg:col-span-7 bg-white border border-[#E4E0D8] rounded-2xl p-6 shadow-xs space-y-6">
            {activeSub ? (
              <form onSubmit={handleSaveEvaluation} className="space-y-6">
                {/* Team & Submission Header */}
                <div className="border-b border-[#FAF8F5] pb-4 flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <span className="font-mono text-[11px] font-bold uppercase text-[#D94E28] tracking-wider">
                      Evaluating Team
                    </span>
                    <h2 className="text-2xl font-serif font-bold text-[#141413] mt-0.5">
                      {activeSub.teamName}
                    </h2>
                    <p className="text-xs text-[#6B6861] mt-0.5">
                      Contact: {activeSub.userName} • Submitted at {activeSub.submittedAt}
                    </p>
                  </div>

                  {/* Overall Total Score Gauge */}
                  <div className="bg-[#141413] text-white px-5 py-3 rounded-2xl text-center shadow-md shrink-0">
                    <span className="text-[10px] uppercase font-mono tracking-widest text-white/60 block">
                      Tally Score
                    </span>
                    <span className="font-serif text-3xl font-bold text-[#D94E28]">
                      {totalScore}
                    </span>
                    <span className="text-xs text-white/50 font-mono"> / 100</span>
                  </div>
                </div>

                {/* Submission Content Card */}
                {(() => {
                  const rawContent = String(activeSub.content || '').trim();
                  const isRealUrl =
                    !activeSub.id.startsWith('team:') &&
                    (/^(https?:\/\/)/i.test(rawContent) ||
                      (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/[^\s]*)?$/i.test(rawContent) && !/\s/.test(rawContent)));
                  const resolvedUrl = isRealUrl
                    ? /^https?:\/\//i.test(rawContent)
                      ? rawContent
                      : `https://${rawContent}`
                    : '';

                  return (
                    <div className="bg-[#FAF8F5] border border-[#E4E0D8] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="truncate flex-1">
                        <span className="text-[10px] font-mono uppercase font-bold text-[#52504A] block">
                          {isRealUrl ? 'Project Link / Deliverable URL' : 'Registered Team Pass (No Deliverable URL Yet)'}
                        </span>
                        {isRealUrl ? (
                          <a
                            href={resolvedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-mono font-bold text-[#D94E28] hover:underline inline-flex items-center gap-1.5 mt-0.5 truncate max-w-md"
                          >
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{rawContent}</span>
                          </a>
                        ) : (
                          <span className="text-xs font-mono font-semibold text-[#52504A] inline-block mt-0.5">
                            {rawContent || 'No link submitted'}
                          </span>
                        )}
                      </div>

                      {isRealUrl && (
                        <a
                          href={resolvedUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#141413] hover:bg-[#D94E28] text-white text-xs font-semibold transition-colors shrink-0"
                        >
                          Open Deliverable
                        </a>
                      )}
                    </div>
                  );
                })()}

                {/* 4-CRITERION SCORING SLIDERS */}
                <div className="space-y-5 pt-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-serif font-bold text-base text-[#141413] flex items-center gap-1.5">
                      <Sliders className="w-4 h-4 text-[#D94E28]" /> Standardized Jury Rubric
                    </h4>
                    <span className="text-xs font-mono text-[#6B6861]">Max 25 pts each</span>
                  </div>

                  {/* 1. Innovation */}
                  <div className="bg-stone-50/60 border border-[#E4E0D8] p-4 rounded-xl space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <label className="font-bold text-[#141413]">
                        1. Innovation, Creativity &amp; Problem Solving
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={25}
                          value={rubric.innovation}
                          onChange={(e) => updateRubricVal('innovation', e.target.value)}
                          className="w-16 border-2 border-[#141413] rounded-lg px-2 py-1 text-center font-mono font-bold text-sm bg-white focus:border-[#D94E28] outline-none"
                        />
                        <span className="font-mono text-xs text-[#6B6861]">/ 25</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={numInnovation}
                      onChange={(e) => updateRubricVal('innovation', e.target.value)}
                      className="w-full accent-[#D94E28] cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-[#52504A] font-mono">
                      <span>0 (Basic)</span>
                      <span>12 (Good)</span>
                      <span>25 (Breakthrough)</span>
                    </div>
                  </div>

                  {/* 2. Technical Complexity */}
                  <div className="bg-stone-50/60 border border-[#E4E0D8] p-4 rounded-xl space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <label className="font-bold text-[#141413]">
                        2. Technical Complexity &amp; Architecture
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={25}
                          value={rubric.technical}
                          onChange={(e) => updateRubricVal('technical', e.target.value)}
                          className="w-16 border-2 border-[#141413] rounded-lg px-2 py-1 text-center font-mono font-bold text-sm bg-white focus:border-[#D94E28] outline-none"
                        />
                        <span className="font-mono text-xs text-[#6B6861]">/ 25</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={numTechnical}
                      onChange={(e) => updateRubricVal('technical', e.target.value)}
                      className="w-full accent-[#D94E28] cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-[#52504A] font-mono">
                      <span>0 (Trivial)</span>
                      <span>12 (Functional)</span>
                      <span>25 (Enterprise-grade)</span>
                    </div>
                  </div>

                  {/* 3. Design & UI/UX */}
                  <div className="bg-stone-50/60 border border-[#E4E0D8] p-4 rounded-xl space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <label className="font-bold text-[#141413]">
                        3. UI/UX, Design Polish &amp; Usability
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={25}
                          value={rubric.design}
                          onChange={(e) => updateRubricVal('design', e.target.value)}
                          className="w-16 border-2 border-[#141413] rounded-lg px-2 py-1 text-center font-mono font-bold text-sm bg-white focus:border-[#D94E28] outline-none"
                        />
                        <span className="font-mono text-xs text-[#6B6861]">/ 25</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={numDesign}
                      onChange={(e) => updateRubricVal('design', e.target.value)}
                      className="w-full accent-[#D94E28] cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-[#52504A] font-mono">
                      <span>0 (Cluttered)</span>
                      <span>12 (Clean)</span>
                      <span>25 (Delightful)</span>
                    </div>
                  </div>

                  {/* 4. Presentation & Pitch */}
                  <div className="bg-stone-50/60 border border-[#E4E0D8] p-4 rounded-xl space-y-2">
                    <div className="flex justify-between items-center text-xs">
                      <label className="font-bold text-[#141413]">
                        4. Presentation, Demo &amp; Q&amp;A Defense
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={25}
                          value={rubric.presentation}
                          onChange={(e) => updateRubricVal('presentation', e.target.value)}
                          className="w-16 border-2 border-[#141413] rounded-lg px-2 py-1 text-center font-mono font-bold text-sm bg-white focus:border-[#D94E28] outline-none"
                        />
                        <span className="font-mono text-xs text-[#6B6861]">/ 25</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={numPresentation}
                      onChange={(e) => updateRubricVal('presentation', e.target.value)}
                      className="w-full accent-[#D94E28] cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-[#52504A] font-mono">
                      <span>0 (Weak Pitch)</span>
                      <span>12 (Articulate)</span>
                      <span>25 (Compelling)</span>
                    </div>
                  </div>
                </div>

                {/* Finalist Qualification & Feedback */}
                <div className="space-y-4 pt-2 border-t border-[#E4E0D8]">
                  <div className="flex items-center justify-between p-3.5 rounded-xl border border-amber-200 bg-amber-50/50">
                    <div className="flex items-center gap-2.5">
                      <Trophy className="w-5 h-5 text-amber-700" />
                      <div>
                        <div className="font-bold text-xs text-amber-900">
                          Shortlist as Finalist / Qualified Team
                        </div>
                        <div className="text-[10px] text-amber-700">
                          Advances this team to the championship round / finals stage
                        </div>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isQualified}
                        onChange={(e) => setIsQualified(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-stone-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#D94E28]"></div>
                    </label>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-[#141413] mb-1">
                      Private Jury Remarks &amp; Feedback
                    </label>
                    <textarea
                      rows={3}
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder="Add specific comments on the implementation, code structure, or areas for improvement..."
                      className="w-full rounded-xl border border-[#E4E0D8] p-3 text-xs text-[#141413] focus:border-[#D94E28] outline-none resize-none"
                    />
                  </div>
                </div>

                {/* Submit Action Button */}
                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#141413] hover:bg-[#D94E28] text-white text-xs font-bold uppercase tracking-wider shadow-md transition-colors disabled:opacity-50"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {saving ? 'Saving...' : 'Lock & Save Evaluation'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="py-20 text-center text-xs text-[#6B6861]">
                Select a team from the queue on the left to begin evaluation.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
