import { useState } from 'react';
import { Plus, Save, Trash2, X } from 'lucide-react';
import type { EventItem, Round, RoundStatus } from '../types';
import {
  DEFAULT_ABOUT_HEADING,
  DEFAULT_ORGANIZERS,
  DEFAULT_PRIZES_AND_TRACKS,
  getSiteOverrides,
  saveSiteOverrides,
  type OrganizerItem,
  type PrizeTrackItem,
} from '../utils/siteContent';

interface LandingContentEditorProps {
  event: EventItem;
  initialTab?: 'hero' | 'rounds' | 'prizes' | 'organizers' | 'faqs';
  onSave: (id: string, patch: Partial<EventItem>) => Promise<void>;
  onClose?: () => void;
  notify: (msg: string) => void;
}

const MONTHS: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};

function deriveIsoFromDateLabel(label: string, fallbackIso: string): string {
  const m = label.match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*(?:[,\s]+(\d{1,2}):(\d{2})\s*(AM|PM)?)?/i);
  if (!m) return fallbackIso;
  const day = m[1].padStart(2, '0');
  const mon = MONTHS[m[2].toLowerCase()];
  if (!mon) return fallbackIso;
  const yearMatch = fallbackIso.match(/^(\d{4})-/);
  const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
  let hour = Number(m[3] ?? 9);
  const min = String(Number(m[4] ?? 30)).padStart(2, '0');
  const ampm = m[5]?.toUpperCase();
  if (ampm === 'PM' && hour < 12) hour += 12;
  if (ampm === 'AM' && hour === 12) hour = 0;
  return `${year}-${mon}-${day}T${String(hour).padStart(2, '0')}:${min}:00+05:30`;
}

export function LandingContentEditor({
  event,
  initialTab = 'hero',
  onSave,
  onClose,
  notify,
}: LandingContentEditorProps) {
  const overrides = getSiteOverrides(event.id);
  const merged = { ...event, ...overrides };

  const [tab, setTab] = useState<'hero' | 'rounds' | 'prizes' | 'organizers' | 'faqs'>(initialTab);
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState(
    merged.title && !/hack\s*biet/i.test(merged.title) ? merged.title : 'INCEPTA'
  );
  const [tagline, setTagline] = useState(merged.tagline ?? '');
  const [date, setDate] = useState(merged.date ?? '');
  const [startIso, setStartIso] = useState(merged.startIso ?? '2026-12-12T09:30:00+05:30');
  const [venueName, setVenueName] = useState(merged.venueName ?? '');
  const [aboutHeading, setAboutHeading] = useState(
    merged.aboutHeading ?? DEFAULT_ABOUT_HEADING
  );
  const [description, setDescription] = useState(merged.description ?? '');
  const [teamMin, setTeamMin] = useState(String(merged.teamMin ?? 3));
  const [teamMax, setTeamMax] = useState(String(merged.teamMax ?? 4));
  const [studentFee, setStudentFee] = useState(String(merged.studentFee ?? 100));
  const [prize, setPrize] = useState(merged.prize ?? '₹35,000');
  const [capacity, setCapacity] = useState(String(merged.capacity ?? 500));
  const [googleSheetsWebhook, setGoogleSheetsWebhook] = useState(
    merged.googleSheetsWebhook ?? ''
  );
  const [heroBadge, setHeroBadge] = useState(
    overrides.heroBadge ?? 'BIET Davangere • Presented By UniCS'
  );
  const [bannerImage, setBannerImage] = useState(overrides.bannerImage ?? '');

  const [organizersList, setOrganizersList] = useState<OrganizerItem[]>(
    merged.organizersList && merged.organizersList.length > 0
      ? merged.organizersList.map((o) => ({ ...o }))
      : DEFAULT_ORGANIZERS.map((o) => ({ ...o }))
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

    const cleanedOrganizers = organizersList
      .map((o) => ({ name: o.name.trim(), email: o.email?.trim() || undefined }))
      .filter((o) => o.name);

    const cleanedRounds: Round[] = roundsList
      .map((r, i) => ({
        id: r.id || `r-custom-${Date.now()}-${i}`,
        title: r.title.trim(),
        type: r.type.trim() || 'Round',
        durationMinutes: Number(r.durationMinutes) || 30,
        status: r.status || 'upcoming',
        description: r.description.trim(),
        maxScore: Number(r.maxScore) || 0,
      }))
      .filter((r) => r.title);

    const patch: Partial<EventItem> = {
      title: title.trim() || 'INCEPTA',
      tagline: tagline.trim(),
      date: date.trim(),
      startIso: startIso.trim(),
      venueName: venueName.trim(),
      aboutHeading: aboutHeading.trim() || DEFAULT_ABOUT_HEADING,
      description: description.trim(),
      teamMin: Number(teamMin) || 3,
      teamMax: Number(teamMax) || 4,
      studentFee: Number(studentFee) || 0,
      outsiderFee: 0,
      prize: prize.trim(),
      capacity: Number(capacity) || 500,
      googleSheetsWebhook: googleSheetsWebhook.trim() || undefined,
      organizersList: cleanedOrganizers,
      prizesTracks: cleanedPrizes,
      faqs: cleanedFaqs,
      rounds: cleanedRounds,
    };

    saveSiteOverrides(event.id, {
      ...patch,
      bannerImage: bannerImage.trim() || undefined,
      heroBadge: heroBadge.trim() || undefined,
    });
    await onSave(event.id, patch);
    setBusy(false);
    notify('Landing content updated!');
    onClose?.();
  };

  return (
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
              { id: 'organizers', label: 'Organizers' },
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
            <label className="text-[11px] font-semibold text-[#E8C4B0]">Date Chip</label>
            <input
              required
              value={date}
              onChange={(e) => {
                const nextDate = e.target.value;
                setDate(nextDate);
                setStartIso((prev) => deriveIsoFromDateLabel(nextDate, prev));
              }}
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4]"
            />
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
          <div className="sm:col-span-2 space-y-2 rounded-xl border border-[#2A2229] bg-[#07070A] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-[11px] font-semibold text-[#E8C4B0]">
                Event Banner / Poster Image (URL or Upload)
              </label>
              <div className="flex items-center gap-2">
                <label className="cursor-pointer rounded border border-[#E8C4B0]/50 px-2.5 py-1 text-[11px] font-semibold text-[#E8C4B0] hover:bg-[#E8C4B0]/15">
                  Upload Image
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') {
                          setBannerImage(reader.result);
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                {bannerImage && (
                  <button
                    type="button"
                    onClick={() => setBannerImage('')}
                    className="rounded border border-rose-500/40 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/15"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <input
              value={bannerImage}
              onChange={(e) => setBannerImage(e.target.value)}
              placeholder="Paste image URL (https://...) or click Upload Image"
              className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4]"
            />
            {bannerImage && (
              <img
                src={bannerImage}
                alt="Hero banner preview"
                className="mt-2 max-h-40 w-full rounded-lg border border-[#2A2229] object-cover"
              />
            )}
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
          <div>
            <label className="text-[11px] font-semibold text-[#E8C4B0]">Countdown ISO</label>
            <input
              value={startIso}
              onChange={(e) => setStartIso(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 font-mono text-xs text-[#F4E9E4]"
            />
          </div>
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
          <div>
            <label className="text-[11px] font-semibold text-[#E8C4B0]">Capacity (Teams)</label>
            <input
              type="text"
              inputMode="numeric"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ''))}
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 font-mono text-sm text-[#F4E9E4]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[11px] font-semibold text-[#E8C4B0]">
              Google Sheets Apps Script Webhook URL (auto-syncs all registrations)
            </label>
            <input
              type="url"
              value={googleSheetsWebhook}
              onChange={(e) => setGoogleSheetsWebhook(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 font-mono text-xs text-[#F4E9E4] placeholder:text-[#8A6B73]"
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
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  value={r.title}
                  onChange={(e) =>
                    setRoundsList((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, title: e.target.value } : row))
                    )
                  }
                  placeholder="Round Title"
                  className="rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4]"
                />
                <input
                  value={r.type}
                  onChange={(e) =>
                    setRoundsList((prev) =>
                      prev.map((row, i) => (i === idx ? { ...row, type: e.target.value } : row))
                    )
                  }
                  placeholder="Platform / Type (e.g. Canva, HackerRank)"
                  className="rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4]"
                />
                <input
                  type="number"
                  min={0}
                  value={r.durationMinutes}
                  onChange={(e) =>
                    setRoundsList((prev) =>
                      prev.map((row, i) =>
                        i === idx ? { ...row, durationMinutes: Number(e.target.value) || 0 } : row
                      )
                    )
                  }
                  placeholder="Duration (mins)"
                  className="rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0}
                    value={r.maxScore ?? 100}
                    onChange={(e) =>
                      setRoundsList((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, maxScore: Number(e.target.value) || 0 } : row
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
              <textarea
                rows={2}
                value={r.description}
                onChange={(e) =>
                  setRoundsList((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, description: e.target.value } : row))
                  )
                }
                placeholder="Round rules, problem statements, and judging criteria..."
                className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#B89AA2]"
              />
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

      {tab === 'organizers' && (
        <div className="space-y-3">
          {organizersList.map((org, idx) => (
            <div key={idx} className="grid gap-2 rounded-xl border border-[#2A2229] bg-[#07070A] p-3 sm:grid-cols-12 sm:items-center">
              <span className="font-mono text-xs font-bold text-[#F2D9A6] sm:col-span-1">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <input
                value={org.name}
                onChange={(e) =>
                  setOrganizersList((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, name: e.target.value } : row))
                  )
                }
                placeholder="Organizer name"
                className="rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4] sm:col-span-5"
              />
              <input
                type="email"
                value={org.email ?? ''}
                onChange={(e) =>
                  setOrganizersList((prev) =>
                    prev.map((row, i) => (i === idx ? { ...row, email: e.target.value } : row))
                  )
                }
                placeholder="Email (optional)"
                className="rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 font-mono text-xs text-[#B89AA2] sm:col-span-5"
              />
              <button
                type="button"
                onClick={() => setOrganizersList((prev) => prev.filter((_, i) => i !== idx))}
                className="justify-self-end text-[#C98B9B] hover:text-[#F4E9E4] sm:col-span-1"
                aria-label={`Remove organizer ${idx + 1}`}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setOrganizersList((prev) => [...prev, { name: '', email: '' }])}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2229] px-4 py-1.5 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Organizer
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
          className="inline-flex items-center gap-1.5 rounded-full bg-[#E8C4B0] px-6 py-2 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" /> {busy ? 'Saving...' : 'Save All Changes'}
        </button>
      </div>
    </form>
  );
}
