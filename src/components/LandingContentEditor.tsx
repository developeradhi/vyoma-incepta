import { useState } from 'react';
import { Plus, Save, Trash2, X } from 'lucide-react';
import type { EventItem, Round, RoundStatus } from '../types';
import { useCampus } from '../store/CampusContext';
import {
  DEFAULT_ABOUT_HEADING,
  DEFAULT_PRIZES_AND_TRACKS,
  getSiteOverrides,
  saveSiteOverrides,
  type PrizeTrackItem,
} from '../utils/siteContent';

interface LandingContentEditorProps {
  event: EventItem;
  initialTab?: 'hero' | 'rounds' | 'prizes' | 'faqs';
  onSave: (id: string, patch: Partial<EventItem>) => Promise<boolean | void>;
  onClose?: () => void;
  notify: (msg: string) => void;
  showPreview?: boolean;
}

function splitIsoToDateAndTime(iso: string): { datePart: string; timePart: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { datePart: '2026-12-08', timePart: '14:00' };
  }
  const datePart = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  const timePart = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
  return { datePart, timePart };
}

function formatDmyFromParts(datePart: string, timePart: string) {
  const [yStr, mStr, dStr] = (datePart || '2026-12-08').split('-');
  const [hh, mm] = (timePart || '14:00').split(':').map(Number);
  const h24 = Number.isFinite(hh) ? hh : 14;
  const min = Number.isFinite(mm) ? mm : 0;
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const t12 = `${String(h12).padStart(2, '0')}:${String(min).padStart(2, '0')} ${ampm}`;
  return {
    date: `${dStr || '08'}-${mStr || '12'}-${yStr || '2026'}, ${t12}`,
    startIso: `${datePart || '2026-12-08'}T${timePart || '14:00'}:00+05:30`,
  };
}

export function LandingContentEditor({
  event,
  initialTab = 'hero',
  onSave,
  onClose,
  notify,
  showPreview = false,
}: LandingContentEditorProps) {
  const { currentUser } = useCampus();
  const isSuperAdmin = currentUser?.role === 'superadmin';
  const overrides = getSiteOverrides(event.id);
  const merged = { ...event, ...overrides };

  const [tab, setTab] = useState<'hero' | 'rounds' | 'prizes' | 'faqs'>(initialTab);
  const [busy, setBusy] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);

  const [title, setTitle] = useState(
    merged.title && !/hack\s*biet/i.test(merged.title) ? merged.title : 'INCEPTA'
  );
  const [tagline, setTagline] = useState(merged.tagline ?? '');
  const [date, setDate] = useState(merged.date ?? '');
  const [startIso, setStartIso] = useState(merged.startIso ?? '2026-12-12T09:30:00+05:30');
  const [deadline, setDeadline] = useState(merged.deadline ?? '');
  const [venueName, setVenueName] = useState(merged.venueName ?? '');
  const [aboutHeading, setAboutHeading] = useState(
    merged.aboutHeading ?? DEFAULT_ABOUT_HEADING
  );
  const [description, setDescription] = useState(merged.description ?? '');
  const [teamMin, setTeamMin] = useState(String(merged.teamMin ?? 3));
  const [teamMax, setTeamMax] = useState(String(merged.teamMax ?? 4));
  const [studentFee, setStudentFee] = useState(String(merged.studentFee ?? 100));
  const [prize, setPrize] = useState(merged.prize ?? '₹35,000');
  const [heroBadge, setHeroBadge] = useState(
    overrides.heroBadge ?? 'BIET Davangere • Presented By UniCS'
  );

  const [prizesTracks, setPrizesTracks] = useState<PrizeTrackItem[]>(
    merged.prizesTracks && merged.prizesTracks.length > 0
      ? merged.prizesTracks.map((p) => ({ ...p }))
      : DEFAULT_PRIZES_AND_TRACKS.map((p) => ({ ...p }))
  );

  const [faqs, setFaqs] = useState<{ q: string; a: string }[]>(
    merged.faqs && merged.faqs.length > 0 ? merged.faqs.map((f) => ({ ...f })) : []
  );

  const [roundsList, setRoundsList] = useState<Round[]>(
    merged.rounds && merged.rounds.length > 0 ? merged.rounds.map((r) => ({ ...r })) : []
  );

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const cleanedPrizes = prizesTracks
      .map((p) => ({
        tier: p.tier.trim(),
        reward: p.reward.trim(),
        track: p.track.trim(),
        desc: p.desc.trim(),
      }))
      .filter((p) => p.tier || p.track);
    const cleanedFaqs = faqs
      .map((f) => ({ q: f.q.trim(), a: f.a.trim() }))
      .filter((f) => f.q && f.a);

    const cleanedRounds: Round[] = roundsList
      .map((r, i) => ({
        id: r.id || `r-custom-${Date.now()}-${i}`,
        title: r.title.trim(),
        type: r.type.trim() || 'Round',
        durationMinutes: Number(r.durationMinutes) || 30,
        status: r.status || 'upcoming',
        description: r.description.trim(),
        maxScore: Number(r.maxScore) || 0,
        ...(r.startedAt !== undefined ? { startedAt: r.startedAt } : {}),
        ...(r.remainingSeconds !== undefined ? { remainingSeconds: r.remainingSeconds } : {}),
        ...(r.requiredPlatform?.trim() ? { requiredPlatform: r.requiredPlatform.trim() } : {}),
        ...(r.instructions?.trim() ? { instructions: r.instructions.trim() } : {}),
        ...(r.judgingCriteria?.trim() ? { judgingCriteria: r.judgingCriteria.trim() } : {}),
        ...(r.rules?.trim() ? { rules: r.rules.trim() } : {}),
        ...(r.bannerUrl?.trim() ? { bannerUrl: r.bannerUrl.trim() } : {}),
      }))
      .filter((r) => r.title);

    const patch: Partial<EventItem> = {
      title: title.trim() || 'INCEPTA',
      tagline: tagline.trim(),
      date: date.trim(),
      startIso: startIso.trim(),
      ...(isSuperAdmin ? { deadline: deadline.trim() } : {}),
      venueName: venueName.trim(),
      aboutHeading: aboutHeading.trim() || DEFAULT_ABOUT_HEADING,
      description: description.trim(),
      ...(isSuperAdmin
        ? {
            teamMin: Number(teamMin) || 2,
            teamMax: Number(teamMax) || 4,
            studentFee: Number(studentFee) || 0,
            outsiderFee: 0,
            rounds: cleanedRounds,
          }
        : {}),
      prize: prize.trim(),
      prizesTracks: cleanedPrizes,
      faqs: cleanedFaqs,
    };

    saveSiteOverrides(event.id, {
      ...patch,
      heroBadge: heroBadge.trim() || undefined,
    });
    try {
      const ok = await onSave(event.id, patch);
      if (ok === false) {
        notify('Failed to save changes. Please try again.');
        return;
      }
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 3000);
      notify('Landing content updated!');
      onClose?.();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setBusy(false);
    }
  };

  const editorForm = (
    <form
      onSubmit={handleSaveAll}
      className="space-y-4 rounded-2xl border border-[#E8C4B0]/40 bg-[#101015] p-5 text-[#F4E9E4] shadow-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2A2229] pb-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'hero', label: 'Hero & About' },
              { id: 'rounds', label: 'Rounds & Milestones' },
              { id: 'prizes', label: 'Prizes & Tracks' },
              { id: 'faqs', label: 'FAQs' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full px-3.5 py-1.5 font-mono text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-[#E8C4B0] text-[#07070A]'
                  : 'border border-[#2A2229] bg-[#07070A] text-[#B89AA2] hover:text-[#F4E9E4]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="rounded-full border border-[#2A2229] p-1.5 text-[#B89AA2] hover:text-[#F4E9E4]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {tab === 'hero' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-semibold text-[#E8C4B0]">Event / Site Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#E8C4B0]">
              Event Date &amp; Time ({date || 'Select below'})
            </label>
            <div className="mt-1 flex gap-2">
              <input
                type="date"
                required
                style={{ colorScheme: 'dark' }}
                value={splitIsoToDateAndTime(startIso).datePart}
                onChange={(e) => {
                  const { timePart } = splitIsoToDateAndTime(startIso);
                  const formatted = formatDmyFromParts(e.target.value, timePart);
                  setDate(formatted.date);
                  setStartIso(formatted.startIso);
                }}
                className="w-1/2 rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4]"
              />
              <input
                type="time"
                required
                style={{ colorScheme: 'dark' }}
                value={splitIsoToDateAndTime(startIso).timePart}
                onChange={(e) => {
                  const { datePart } = splitIsoToDateAndTime(startIso);
                  const formatted = formatDmyFromParts(datePart, e.target.value);
                  setDate(formatted.date);
                  setStartIso(formatted.startIso);
                }}
                className="w-1/2 rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4]"
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="text-[11px] font-semibold text-[#E8C4B0]">Hero Tagline</label>
            <textarea
              required
              rows={2}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="Press Enter for a new line"
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] resize-y"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[11px] font-semibold text-[#E8C4B0]">Hero Eyebrow Badge</label>
            <input
              value={heroBadge}
              onChange={(e) => setHeroBadge(e.target.value)}
              placeholder="BIET Davangere • Presented By UniCS"
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#E8C4B0]">Venue Name</label>
            <input
              required
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4]"
            />
          </div>
          {isSuperAdmin && (
            <div>
              <label className="text-[11px] font-semibold text-[#E8C4B0]">Registration Closes (Deadline — Superadmin Only)</label>
              <input
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                placeholder="e.g. 08 Dec, 1:30 PM"
                className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4]"
              />
            </div>
          )}
          <div className="sm:col-span-2">
            <label className="text-[11px] font-semibold text-[#E8C4B0]">About Section Heading</label>
            <input
              value={aboutHeading}
              onChange={(e) => setAboutHeading(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[11px] font-semibold text-[#E8C4B0]">About Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#E8C4B0]">Team Min / Max</label>
            <div className="mt-1 flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={teamMin}
                onChange={(e) => setTeamMin(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 font-mono text-sm text-[#F4E9E4]"
              />
              <input
                type="text"
                inputMode="numeric"
                value={teamMax}
                onChange={(e) => setTeamMax(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 font-mono text-sm text-[#F4E9E4]"
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#E8C4B0]">Registration Fee (₹, BIET Students)</label>
            <input
              type="text"
              inputMode="numeric"
              value={studentFee}
              onChange={(e) => setStudentFee(e.target.value.replace(/\D/g, ''))}
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 font-mono text-sm text-[#F4E9E4]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#E8C4B0]">Prize Pool</label>
            <input
              value={prize}
              onChange={(e) => setPrize(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4]"
            />
          </div>
        </div>
      )}

      {tab === 'rounds' && (
        <div className="space-y-3">
          {roundsList.map((r, idx) => (
            <div key={r.id || idx} className="space-y-2 rounded-xl border border-[#2A2229] bg-[#07070A] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase text-[#F2D9A6]">
                  Milestone #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => setRoundsList((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-[#C98B9B] hover:text-[#F4E9E4]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">Round Title</label>
                  <input
                    value={r.title}
                    onChange={(e) =>
                      setRoundsList((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, title: e.target.value } : row))
                      )
                    }
                    placeholder="Round Title"
                    className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">Platform / Type</label>
                  <input
                    value={r.type}
                    onChange={(e) =>
                      setRoundsList((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, type: e.target.value } : row))
                      )
                    }
                    placeholder="Platform / Type (e.g. Canva, HackerRank)"
                    className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">Duration (mins)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={r.durationMinutes}
                    onChange={(e) =>
                      setRoundsList((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, durationMinutes: Number(e.target.value.replace(/\D/g, '')) || 0 } : row
                        )
                      )
                    }
                    placeholder="Duration (mins)"
                    className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">Max Score &amp; Status</label>
                  <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={r.maxScore ?? 100}
                    onChange={(e) =>
                      setRoundsList((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, maxScore: Number(e.target.value.replace(/\D/g, '')) || 0 } : row
                        )
                      )
                    }
                    placeholder="Max Score"
                    className="rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4]"
                  />
                  <select
                    value={r.status}
                    onChange={(e) =>
                      setRoundsList((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, status: e.target.value as RoundStatus } : row
                        )
                      )
                    }
                    className="rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4]"
                  >
                    <option value="upcoming">upcoming</option>
                    <option value="live">live</option>
                    <option value="paused">paused</option>
                    <option value="ended">ended</option>
                  </select>
                </div>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">Round Banner Image</label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={r.bannerUrl || ''}
                    onChange={(e) =>
                      setRoundsList((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, bannerUrl: e.target.value } : row))
                      )
                    }
                    placeholder="https://... or choose an image file"
                    className="flex-1 min-w-[180px] rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4]"
                  />
                  <label className="cursor-pointer rounded-lg border border-[#E8C4B0]/50 bg-[#101015] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#E8C4B0] hover:bg-[#1A161C]">
                    Choose Image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          const raw = typeof reader.result === 'string' ? reader.result : '';
                          if (!raw) return;
                          const img = new Image();
                          img.onload = () => {
                            const maxW = 1200;
                            const scale = img.width > maxW ? maxW / img.width : 1;
                            const canvas = document.createElement('canvas');
                            canvas.width = Math.round(img.width * scale);
                            canvas.height = Math.round(img.height * scale);
                            const ctx = canvas.getContext('2d');
                            if (ctx) {
                              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                              const compressed = canvas.toDataURL('image/jpeg', 0.82);
                              setRoundsList((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, bannerUrl: compressed } : row))
                              );
                            }
                          };
                          img.src = raw;
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">Description</label>
                <textarea
                  rows={2}
                  value={r.description}
                  onChange={(e) =>
                    setRoundsList((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, description: e.target.value } : row))
                    )
                  }
                  placeholder="About the round..."
                  className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#B89AA2]"
                />
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">Required Platform &amp; Formats</label>
                  <textarea
                    rows={2}
                    value={r.requiredPlatform || ''}
                    onChange={(e) =>
                      setRoundsList((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, requiredPlatform: e.target.value } : row))
                      )
                    }
                    placeholder="e.g. Canva (Free Version Only), Digital Poster..."
                    className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#B89AA2]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">Step-by-Step Instructions</label>
                  <textarea
                    rows={2}
                    value={r.instructions || ''}
                    onChange={(e) =>
                      setRoundsList((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, instructions: e.target.value } : row))
                      )
                    }
                    placeholder="1. Read themes... 2. Choose one..."
                    className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#B89AA2]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">Judging Criteria</label>
                  <textarea
                    rows={2}
                    value={r.judgingCriteria || ''}
                    onChange={(e) =>
                      setRoundsList((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, judgingCriteria: e.target.value } : row))
                      )
                    }
                    placeholder="e.g. Creativity: 30, Layout: 25..."
                    className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#B89AA2]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">Rules &amp; Regulations</label>
                  <textarea
                    rows={2}
                    value={r.rules || ''}
                    onChange={(e) =>
                      setRoundsList((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, rules: e.target.value } : row))
                      )
                    }
                    placeholder="Original work only, no negative marking..."
                    className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#B89AA2]"
                  />
                </div>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setRoundsList((prev) => [
                ...prev,
                {
                  id: `r-custom-${Date.now()}`,
                  title: '',
                  type: 'Round',
                  durationMinutes: 30,
                  status: 'upcoming',
                  description: '',
                  maxScore: 100,
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2229] px-4 py-1.5 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Round / Milestone
          </button>
        </div>
      )}

      {tab === 'prizes' && (
        <div className="space-y-3">
          {prizesTracks.map((p, idx) => (
            <div key={idx} className="space-y-2 rounded-xl border border-[#2A2229] bg-[#07070A] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase text-[#F2D9A6]">
                  Prize / Track #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => setPrizesTracks((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-[#C98B9B] hover:text-[#F4E9E4]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={p.tier}
                  onChange={(e) =>
                    setPrizesTracks((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, tier: e.target.value } : row))
                    )
                  }
                  placeholder="Tier (e.g. Grand Winner)"
                  className="rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4]"
                />
                <input
                  value={p.reward}
                  onChange={(e) =>
                    setPrizesTracks((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, reward: e.target.value } : row))
                    )
                  }
                  placeholder="Reward (e.g. ₹35,000)"
                  className="rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F2D9A6]"
                />
              </div>
              <input
                value={p.track}
                onChange={(e) =>
                  setPrizesTracks((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, track: e.target.value } : row))
                  )
                }
                placeholder="Track Title"
                className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4]"
              />
              <textarea
                rows={2}
                value={p.desc}
                onChange={(e) =>
                  setPrizesTracks((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, desc: e.target.value } : row))
                  )
                }
                placeholder="Track description"
                className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#B89AA2]"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setPrizesTracks((prev) => [
                ...prev,
                { tier: 'Special Track', reward: '₹10,000', track: '', desc: '' },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2229] px-4 py-1.5 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Prize / Track
          </button>
        </div>
      )}

      {tab === 'faqs' && (
        <div className="space-y-3">
          {faqs.map((f, idx) => (
            <div key={idx} className="space-y-2 rounded-xl border border-[#2A2229] bg-[#07070A] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase text-[#F2D9A6]">
                  FAQ #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-[#C98B9B] hover:text-[#F4E9E4]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <input
                value={f.q}
                onChange={(e) =>
                  setFaqs((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, q: e.target.value } : row))
                  )
                }
                placeholder="Question"
                className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4]"
              />
              <textarea
                rows={2}
                value={f.a}
                onChange={(e) =>
                  setFaqs((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, a: e.target.value } : row))
                  )
                }
                placeholder="Answer"
                className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#B89AA2]"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() => setFaqs((prev) => [...prev, { q: '', a: '' }])}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2229] px-4 py-1.5 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0]"
          >
            <Plus className="h-3.5 w-3.5" /> Add FAQ
          </button>
        </div>
      )}

      <div className="flex justify-end gap-2 border-t border-[#2A2229] pt-3">
        <button
          type="submit"
          disabled={busy}
          className={`inline-flex items-center gap-1.5 rounded-full px-6 py-2 text-xs font-bold transition-all disabled:opacity-60 ${
            savedFlash
              ? 'bg-emerald-600 text-white scale-[1.02]'
              : 'bg-[#E8C4B0] text-[#07070A] hover:bg-[#F2D9A6]'
          }`}
        >
          <Save className="h-3.5 w-3.5" /> {busy ? 'Saving...' : savedFlash ? '✓ Saved!' : 'Save All Changes'}
        </button>
      </div>
    </form>
  );

  if (!showPreview) return editorForm;

  return (
    <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
      <div className="lg:col-span-7">{editorForm}</div>
      <aside className="lg:col-span-5 lg:sticky lg:top-20 rounded-2xl border border-[#2A2229] bg-[#07070A] p-5 text-[#F4E9E4] shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-[#2A2229] pb-3">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#E8C4B0]">
              Live Side-by-Side Vision
            </span>
            <h3 className="font-serif text-lg font-bold text-[#F4E9E4]">
              Landing Page Preview
            </h3>
          </div>
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="rounded-full border border-[#2A2229] px-3 py-1 font-mono text-[10px] font-semibold text-[#F2D9A6] hover:border-[#E8C4B0]"
          >
            Open Live Site ↗
          </a>
        </div>

        {/* Hero Preview */}
        <div className="rounded-xl border border-[#E8C4B0]/30 bg-[#101015] p-4 space-y-2.5">
          <div className="inline-block rounded-full border border-[#E8C4B0]/40 bg-[#07070A] px-2.5 py-0.5 font-mono text-[10px] text-[#E8C4B0]">
            {heroBadge || 'BIET Davangere • Presented By UniCS'}
          </div>
          <h4 className="font-serif text-2xl font-bold text-[#F4E9E4]">
            {title || 'INCEPTA'}
          </h4>
          <p className="whitespace-pre-line text-xs text-[#D0BCC2] leading-relaxed">
            {tagline || 'Event tagline preview'}
          </p>
          <div className="flex flex-wrap gap-2 pt-1 font-mono text-[10px] text-[#F2D9A6]">
            <span className="rounded-md border border-[#2A2229] bg-[#07070A] px-2 py-1">
              {date || '08-12-2026, 02:00 PM'}
            </span>
            <span className="rounded-md border border-[#2A2229] bg-[#07070A] px-2 py-1">
              {venueName || 'Venue'}
            </span>
            <span className="rounded-md border border-[#2A2229] bg-[#07070A] px-2 py-1">
              Team {teamMin}–{teamMax} &bull; {Number(studentFee) > 0 ? `₹${studentFee}` : 'FREE'}
            </span>
            {prize && (
              <span className="rounded-md border border-[#2A2229] bg-[#07070A] px-2 py-1">
                Prize: {prize}
              </span>
            )}
          </div>
        </div>

        {/* About Preview */}
        <div className="rounded-xl border border-[#2A2229] bg-[#101015] p-3.5 space-y-1.5">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#E8C4B0]">
            {aboutHeading || 'About'}
          </div>
          <p className="text-xs text-[#B89AA2] leading-relaxed line-clamp-4">
            {description || 'Event description will appear here.'}
          </p>
        </div>

        {/* Rounds Preview */}
        {roundsList.length > 0 && (
          <div className="rounded-xl border border-[#2A2229] bg-[#101015] p-3.5 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#E8C4B0]">
              Rounds &amp; Milestones ({roundsList.length})
            </div>
            <div className="space-y-1.5">
              {roundsList.slice(0, 4).map((r, i) => (
                <div key={r.id || i} className="flex items-center justify-between text-xs border-b border-[#2A2229]/60 pb-1 last:border-0 last:pb-0">
                  <span className="font-semibold text-[#F4E9E4] truncate pr-2">{r.title || `Round ${i + 1}`}</span>
                  <span className="font-mono text-[10px] text-[#F2D9A6] shrink-0">
                    {r.type} &bull; {r.durationMinutes}m
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Prizes Preview */}
        {prizesTracks.length > 0 && (
          <div className="rounded-xl border border-[#2A2229] bg-[#101015] p-3.5 space-y-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#E8C4B0]">
              Prizes &amp; Tracks ({prizesTracks.length})
            </div>
            <div className="grid grid-cols-2 gap-2">
              {prizesTracks.slice(0, 4).map((p, i) => (
                <div key={i} className="rounded-lg border border-[#2A2229] bg-[#07070A] p-2">
                  <div className="font-mono text-[10px] text-[#E8C4B0]">{p.tier || 'Tier'}</div>
                  <div className="text-xs font-bold text-[#F2D9A6] truncate">{p.reward || 'TBA'}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* FAQs Preview */}
        {faqs.length > 0 && (
          <div className="rounded-xl border border-[#2A2229] bg-[#101015] p-3.5 space-y-1.5">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[#E8C4B0]">
              FAQs ({faqs.length})
            </div>
            {faqs.slice(0, 3).map((f, i) => (
              <div key={i} className="text-xs text-[#D0BCC2] truncate">
                &bull; {f.q || 'Question'}
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
