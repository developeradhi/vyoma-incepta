import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Play, Pause, Square, RotateCcw, Clock, Trash2, Save, CheckCircle, XCircle, Copy, Check, UserCheck, UserPlus, QrCode, Download, Gavel, Trophy, ExternalLink, Sliders, RefreshCw, Pencil, Lock } from 'lucide-react';
import { CATEGORY_THEME } from '../data/seed';
import { useCampus } from '../store/CampusContext';
import { LandingContentEditor } from '../components/LandingContentEditor';
import { QuizControlPanel } from '../components/QuizControlPanel';
import type { EventCategory, Round } from '../types';

function getRoundRemainingSeconds(r: Round, nowMs: number): number {
  const full = Math.max(60, (Number(r.durationMinutes) || 30) * 60);
  if (r.status === 'ended') return 0;
  if (r.status === 'upcoming') {
    return typeof r.remainingSeconds === 'number' && r.remainingSeconds > 0 ? r.remainingSeconds : full;
  }
  const base =
    typeof r.remainingSeconds === 'number' && r.remainingSeconds >= 0 ? r.remainingSeconds : full;
  if (r.status === 'live' && r.startedAt) {
    const startMs = Date.parse(r.startedAt);
    if (Number.isFinite(startMs)) {
      const elapsed = Math.max(0, Math.floor((nowMs - startMs) / 1000));
      return Math.max(0, base - elapsed);
    }
  }
  return base;
}

function formatCountdown(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hrs > 0 ? `${String(hrs).padStart(2, '0')}:${mm}:${ss}` : `${mm}:${ss}`;
}

function splitIsoToDateAndTime(iso?: string): { datePart: string; timePart: string } {
  if (!iso) return { datePart: '2026-12-08', timePart: '14:00' };
  const m = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  if (m) return { datePart: m[1], timePart: m[2] };
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { datePart: '2026-12-08', timePart: '14:00' };
  const datePart = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
  const timePart = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
  return { datePart, timePart };
}

function format12Hour(timePart: string): string {
  const [hh, mm] = (timePart || '14:00').split(':').map(Number);
  const h24 = Number.isFinite(hh) ? hh : 14;
  const min = Number.isFinite(mm) ? mm : 0;
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${String(min).padStart(2, '0')} ${ampm}`;
}

function formatDisplayDateTime(datePart: string, timePart: string) {
  const [yStr, mStr, dStr] = (datePart || '2026-12-08').split('-');
  const t12 = format12Hour(timePart);
  return {
    date: `${dStr || '08'}-${mStr || '12'}-${yStr || '2026'}, ${t12}`,
    time: `${t12} onwards`,
    startIso: `${datePart || '2026-12-08'}T${timePart || '14:00'}:00+05:30`,
  };
}

function formatDeadlineDisplay(datePart: string, timePart: string): string {
  const [yStr, mStr, dStr] = (datePart || '2026-12-07').split('-');
  return `${dStr || '07'}-${mStr || '12'}-${yStr || '2026'}, ${format12Hour(timePart)}`;
}

const ALL_CATEGORIES: EventCategory[] = [
  'Hackathon',
  'Cultural',
  'Dance',
  'Quiz',
  'Gaming',
  'Workshop',
  'Sports',
];

export function OrganizerPage() {
  const {
    currentUser,
    events,
    tickets,
    submissions,
    payments,
    users,
    fetchUsers,
    fetchPayments,
    approvePayment,
    rejectPayment,
    appointStaff,
    removeUser,
    createEvent,
    updateEvent,
    deleteEvent,
    addRound,
    updateRound,
    deleteRound,
    updateRoundStatus,
    restartRound,
    updateTicketStatus,
    gradeSubmission,
    addAnnouncement,
    toggleLeaderboard,
  } = useCampus();

  const authorized =
    currentUser &&
    ['organizer', 'admin', 'superadmin'].includes(currentUser.role);
  const isSuperAdmin = currentUser?.role === 'superadmin';
  const isReadOnlyAdmin = currentUser?.role === 'admin';

  const [selectedId, setSelectedId] = useState(events[0]?.id ?? '');
  const [tab, setTab] = useState<'details' | 'customize' | 'rounds' | 'quiz' | 'tickets' | 'payments' | 'staff' | 'scoring' | 'notices'>('customize');
  const [customizeNotice, setCustomizeNotice] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [copiedUtr, setCopiedUtr] = useState<string | null>(null);

  // Appoint Volunteer / Room Supervisor form state
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<'volunteer' | 'supervisor'>('volunteer');
  const [staffRoom, setStaffRoom] = useState('');
  const [placeDrafts, setPlaceDrafts] = useState<Record<string, string>>({});
  const [savingPlaceId, setSavingPlaceId] = useState<string | null>(null);
  const [appointing, setAppointing] = useState(false);
  const [updatingRoundId, setUpdatingRoundId] = useState<string | null>(null);
  const [editingRoundId, setEditingRoundId] = useState<string | null>(null);
  const [editRoundTitle, setEditRoundTitle] = useState('');
  const [editRoundType, setEditRoundType] = useState('');
  const [editRoundMins, setEditRoundMins] = useState('60');
  const [editRoundKey, setEditRoundKey] = useState('');
  const [editRoundError, setEditRoundError] = useState('');
  const [isRefreshingPayments, setIsRefreshingPayments] = useState(false);
  const [processingPaymentId, setProcessingPaymentId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [restartTarget, setRestartTarget] = useState<{ id: string; title: string; mode: 'restart' | 'reopen' | 'end' } | null>(null);
  const [restartPassword, setRestartPassword] = useState('');
  const [restartError, setRestartError] = useState('');
  const [restarting, setRestarting] = useState(false);

  useEffect(() => {
    if (tab !== 'rounds') return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [tab]);

  useEffect(() => {
    if (authorized) {
      fetchPayments();
      fetchUsers();

      // Real-time auto-refresh: sync payments periodically
      const timer = setInterval(() => {
        if (!document.hidden) {
          fetchPayments();
        }
      }, 8000);
      return () => clearInterval(timer);
    }
  }, [authorized]);

  // Full Event Form State (used for Create & Edit)
  const [title, setTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<EventCategory>('Workshop');
  const [date, setDate] = useState('08, 09, 10 Dec 2026');
  const [time, setTime] = useState('2:00 PM – 4:00 PM');
  const [deadline, setDeadline] = useState('07-12-2026, 11:59 PM');
  const [createDeadlineDate, setCreateDeadlineDate] = useState('2026-12-07');
  const [createDeadlineTime, setCreateDeadlineTime] = useState('23:59');
  const [startIso, setStartIso] = useState('2026-12-08T14:00:00+05:30');
  const [venueName, setVenueName] = useState('SSM Cultural Hall, BIET Davangere');
  const [teamMin, setTeamMin] = useState('1');
  const [teamMax, setTeamMax] = useState('4');
  const [studentFee, setStudentFee] = useState('0');
  const [outsiderFee, setOutsiderFee] = useState('150');
  const [prize, setPrize] = useState('₹25,000 Pool');
  const [savingEvent, setSavingEvent] = useState(false);
  const [eventSaved, setEventSaved] = useState(false);
  const [editingDetails, setEditingDetails] = useState(false);

  // Edit active event fields
  const active = events.find((e) => e.id === selectedId) ?? events[0];
  const [editForm, setEditForm] = useState({
    title: '',
    tagline: '',
    description: '',
    category: 'Workshop' as EventCategory,
    date: '',
    time: '',
    deadline: '',
    startIso: '',
    venueId: 'v-custom',
    venueName: '',
    teamMin: '1',
    teamMax: '4',
    capacity: 0,
    studentFee: '0',
    outsiderFee: '150',
    prize: '',
    providesKit: false,
    providesMeal: false,
    mealType: '',
  });
  const [deadlineDatePart, setDeadlineDatePart] = useState('2026-12-07');
  const [deadlineTimePart, setDeadlineTimePart] = useState('18:00');

  useEffect(() => {
    if (!active) return;
    setEditForm({
      title: active.title,
      tagline: active.tagline,
      description: active.description,
      category: active.category,
      date: active.date,
      time: active.time,
      deadline: active.deadline,
      startIso: active.startIso,
      venueId: active.venueId || 'v-custom',
      venueName: active.venueName || '',
      teamMin: String(active.teamMin),
      teamMax: String(active.teamMax),
      capacity: active.capacity,
      studentFee: String(active.studentFee),
      outsiderFee: String(active.outsiderFee),
      prize: active.prize ?? '',
      providesKit: Boolean(active.providesKit),
      providesMeal: Boolean(active.providesMeal),
      mealType: active.mealType ?? '',
    });
    setEventSaved(false);
    setEditingDetails(false);
  }, [active?.id]);

  // Add Round
  const [roundTitle, setRoundTitle] = useState('');
  const [roundType, setRoundType] = useState('Coding');
  const [roundMins, setRoundMins] = useState('60');

  // Announcement
  const [annTitle, setAnnTitle] = useState('');
  const [annMsg, setAnnMsg] = useState('');

  // Scores
  const [scores, setScores] = useState<Record<string, string | number>>({});

  const downloadAttendeesCsv = () => {
    if (!active) return;
    const headers = [
      'Ticket Code',
      'Team Name',
      'Lead Name',
      'Email',
      'Visitor Type',
      'Members',
      'Status',
      'Checked In',
      'Kit Collected',
      'Meal Redeemed',
      'Assigned Room',
      'Seat Number',
      'Booked At',
    ];
    const rows = evTickets.map((t) => [
      t.code,
      `"${t.teamName.replace(/"/g, '""')}"`,
      `"${t.userName.replace(/"/g, '""')}"`,
      t.userEmail,
      t.visitorType,
      `"${t.members.join('; ').replace(/"/g, '""')}"`,
      t.status,
      t.checkedIn ? 'YES' : 'NO',
      t.kitCollected ? 'YES' : 'NO',
      t.foodRedeemed ? 'YES' : 'NO',
      t.assignedRoom || '',
      t.seatNumber || '',
      t.bookedAt,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `${active.title.replace(/\s+/g, '_')}_Attendees_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!authorized) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border-2 border-[#141413] bg-white p-10">
          <h1 className="font-serif text-2xl font-bold text-[#141413]">
            Organizer Authorization Required
          </h1>
          <p className="mt-1.5 text-sm text-[#6B6861]">
            Sign in with an Organizer, Admin, or Superadmin account to manage events.
          </p>
          <Link
            to="/login"
            className="mt-5 inline-block rounded-lg bg-[#141413] px-6 py-2.5 text-xs font-semibold text-white"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const evTickets = tickets.filter((t) => t.eventId === active?.id);
  const evSubs = submissions.filter((s) => s.eventId === active?.id);
  const evPayments = payments.filter((p) => p.eventId === active?.id);
  const evPendingPayments = evPayments.filter((p) => p.status === 'pending');
  const evStaff = users.filter(
    (u) =>
      ['volunteer', 'supervisor'].includes(u.role) &&
      (!u.assignedEventId || u.assignedEventId === active?.id)
  );

  const handleAppointStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName || !staffEmail || !staffPassword) return;
    setAppointing(true);
    const ok = await appointStaff({
      name: staffName.trim(),
      email: staffEmail.trim(),
      password: staffPassword,
      role: staffRole,
      assignedEventId: active?.id,
      assignedRoom: staffRoom.trim() || undefined,
    });
    setAppointing(false);
    if (ok) {
      setStaffName('');
      setStaffEmail('');
      setStaffPassword('');
      setStaffRoom('');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await createEvent({
      title,
      tagline,
      description: description || tagline,
      category,
      date,
      time,
      deadline,
      startIso,
      prize,
      venueId: 'v-custom',
      venueName: venueName.trim() || 'BIET Campus',
      teamMin: Math.max(1, Number(teamMin) || 1),
      teamMax: Math.max(1, Number(teamMax) || 4),
      capacity: 0,
      studentFee: Number(studentFee) || 0,
      outsiderFee: Number(outsiderFee) || 0,
      status: 'open',
      accentColor: CATEGORY_THEME[category]?.color ?? '#D94E28',
      rounds: [
        {
          id: `r-${Date.now()}`,
          title: 'Round 1: Qualifier',
          type: 'Coding',
          durationMinutes: 60,
          status: 'upcoming',
          description: 'Initial screening round.',
          maxScore: 100,
        },
      ],
      faqs: [],
    });
    if (created) {
      setSelectedId(created.id);
      setTitle('');
      setTagline('');
      setDescription('');
      setShowCreate(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || savingEvent) return;
    setSavingEvent(true);
    setEventSaved(false);
    try {
      await updateEvent(active.id, {
        ...editForm,
        teamMin: Math.max(1, Number(editForm.teamMin) || 1),
        teamMax: Math.max(1, Number(editForm.teamMax) || 1),
        studentFee: Number(editForm.studentFee) || 0,
        outsiderFee: Number(editForm.outsiderFee) || 0,
        venueName: editForm.venueName.trim() || active.venueName || 'BIET Campus',
        accentColor: CATEGORY_THEME[editForm.category]?.color ?? '#D94E28',
      });
      setEventSaved(true);
      setEditingDetails(false);
      setTimeout(() => setEventSaved(false), 2600);
    } finally {
      setSavingEvent(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2A2229] pb-6">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-[#E8C4B0]">
            INCEPTA Operations • {currentUser.name} ({currentUser.role})
          </span>
          <h1 className="mt-1 font-serif text-3xl font-bold text-[#F4E9E4] sm:text-4xl">
            Organizer Desk
          </h1>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#E8C4B0] px-4 py-2.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6]"
        >
          <Plus className="h-4 w-4" /> New Event
        </button>
      </div>

      {/* Create Event Full Form */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="mt-6 grid gap-3 rounded-2xl border-2 border-[#141413] bg-white p-6 sm:grid-cols-3"
        >
          <div className="sm:col-span-3 font-serif text-xl font-bold">
            Create New Event (All Fields)
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6B6861]">Event Title</label>
            <input required autoComplete="off" value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6B6861]">Short Tagline</label>
            <textarea required rows={2} value={tagline} onChange={(e) => setTagline(e.target.value)} className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm resize-y" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6B6861]">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as EventCategory)} className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm">
              {ALL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label className="text-[11px] font-semibold text-[#6B6861]">Description &amp; Rules</label>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6B6861]">Event Date (Calendar)</label>
            <input
              type="date"
              style={{ colorScheme: 'dark' }}
              value={splitIsoToDateAndTime(startIso).datePart}
              onChange={(e) => {
                const { timePart } = splitIsoToDateAndTime(startIso);
                const formatted = formatDisplayDateTime(e.target.value, timePart);
                setDate(formatted.date);
                setTime(formatted.time);
                setStartIso(formatted.startIso);
              }}
              className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6B6861]">Start Time (Clock)</label>
            <input
              type="time"
              style={{ colorScheme: 'dark' }}
              value={splitIsoToDateAndTime(startIso).timePart}
              onChange={(e) => {
                const { datePart } = splitIsoToDateAndTime(startIso);
                const formatted = formatDisplayDateTime(datePart, e.target.value);
                setDate(formatted.date);
                setTime(formatted.time);
                setStartIso(formatted.startIso);
              }}
              className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6B6861]">
              Registration Deadline ({deadline})
            </label>
            <div className="mt-1 flex gap-2">
              <input
                type="date"
                style={{ colorScheme: 'dark' }}
                value={createDeadlineDate}
                onChange={(e) => {
                  setCreateDeadlineDate(e.target.value);
                  setDeadline(formatDeadlineDisplay(e.target.value, createDeadlineTime));
                }}
                className="w-1/2 border border-[#E4E0D8] px-3 py-2 text-sm"
              />
              <input
                type="time"
                style={{ colorScheme: 'dark' }}
                value={createDeadlineTime}
                onChange={(e) => {
                  setCreateDeadlineTime(e.target.value);
                  setDeadline(formatDeadlineDisplay(createDeadlineDate, e.target.value));
                }}
                className="w-1/2 border border-[#E4E0D8] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6B6861]">Venue Name (Manual)</label>
            <input
              required
              autoComplete="off"
              value={venueName}
              onChange={(e) => setVenueName(e.target.value)}
              className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6B6861]">Prize Pool</label>
            <input autoComplete="off" value={prize} onChange={(e) => setPrize(e.target.value)} className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6B6861]">Min Team Size</label>
            <input type="text" inputMode="numeric" autoComplete="off" value={teamMin} onChange={(e) => setTeamMin(e.target.value.replace(/\D/g, ''))} className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6B6861]">Max Team Size</label>
            <input type="text" inputMode="numeric" autoComplete="off" value={teamMax} onChange={(e) => setTeamMax(e.target.value.replace(/\D/g, ''))} className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6B6861]">BIET Student Fee (₹)</label>
            <input type="text" inputMode="numeric" autoComplete="off" value={studentFee} onChange={(e) => setStudentFee(e.target.value.replace(/\D/g, ''))} className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-[#6B6861]">Outsider Fee (₹)</label>
            <input type="text" inputMode="numeric" autoComplete="off" value={outsiderFee} onChange={(e) => setOutsiderFee(e.target.value.replace(/\D/g, ''))} className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="sm:col-span-3 bg-[#D94E28] py-2.5 text-xs font-bold uppercase tracking-wider text-white">
            Publish Event
          </button>
        </form>
      )}

      {/* Event Switcher */}
      <div className="mt-6 flex flex-wrap gap-2">
        {events.map((ev) => (
          <button
            key={ev.id}
            onClick={() => setSelectedId(ev.id)}
            className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
              active?.id === ev.id
                ? 'border-[#E8C4B0] bg-[#E8C4B0] text-[#07070A]'
                : 'border-[#2A2229] bg-[#101015] text-[#F4E9E4] hover:border-[#E8C4B0]/60'
            }`}
          >
            {ev.title}
          </button>
        ))}
      </div>

      {events.length === 0 ? (
        <div className="mt-8 border border-dashed border-[#C7C1B5] bg-white p-10 text-center">
          <p className="font-serif text-xl font-bold text-[#141413]">No events created yet</p>
          <p className="mt-1 text-sm text-[#6B6861]">Click &ldquo;New Event&rdquo; above to publish your first college event.</p>
        </div>
      ) : active && (
        <div className="mt-6 border border-[#E4E0D8] bg-white">
          <div className="flex flex-wrap items-center justify-between border-b border-[#E4E0D8] px-4">
            <div className="flex flex-wrap">
              {(
                [
                  ['details', 'Event Details'],
                  ['customize', 'Site & Branding'],
                  ['rounds', 'Rounds & Live Control'],
                  ['quiz', 'Round 2 C Quiz'],
                  ['tickets', `Tickets (${evTickets.length})`],
                  [
                    'payments',
                    `Payments (${
                      evPendingPayments.length ? `${evPendingPayments.length} pending` : evPayments.length
                    })`,
                  ],
                  ['staff', `Staff & Volunteers (${evStaff.length})`],
                  ['scoring', `Submissions (${evSubs.length})`],
                  ['notices', 'Notices & Leaderboard'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={`border-b-2 px-4 py-3 text-xs font-semibold ${
                    tab === k
                      ? 'border-[#D94E28] text-[#141413]'
                      : 'border-transparent text-[#6B6861] hover:text-[#141413]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-6">
            {tab === 'details' && (
              <form onSubmit={handleUpdate} className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2A2229] bg-[#07070A] px-4 py-3">
                  <div className="flex items-center gap-2 text-xs">
                    {editingDetails ? (
                      <>
                        <Pencil className="h-3.5 w-3.5 text-[#E8C4B0]" />
                        <span className="font-semibold text-[#F4E9E4]">
                          Editing unlocked — update fields below and click Save Event Changes.
                        </span>
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5 text-[#E8C4B0]" />
                        <span className="font-medium text-[#B89AA2]">
                          Event details are locked to prevent accidental changes. Click Edit to modify.
                        </span>
                      </>
                    )}
                  </div>
                  {!editingDetails ? (
                    <button
                      type="button"
                      onClick={() => setEditingDetails(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8C4B0] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#07070A] hover:bg-[#F2D9A6] transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit Event Details
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setEditForm({
                          title: active.title,
                          tagline: active.tagline,
                          description: active.description,
                          category: active.category,
                          date: active.date,
                          time: active.time,
                          deadline: active.deadline,
                          startIso: active.startIso,
                          venueId: active.venueId || 'v-custom',
                          venueName: active.venueName || '',
                          teamMin: String(active.teamMin),
                          teamMax: String(active.teamMax),
                          capacity: active.capacity,
                          studentFee: String(active.studentFee),
                          outsiderFee: String(active.outsiderFee),
                          prize: active.prize ?? '',
                          providesKit: Boolean(active.providesKit),
                          providesMeal: Boolean(active.providesMeal),
                          mealType: active.mealType ?? '',
                        });
                        setEditingDetails(false);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A2229] bg-[#101015] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#F4E9E4] hover:border-[#E8C4B0] transition-colors"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                <fieldset
                  disabled={!editingDetails}
                  className={`sm:col-span-3 grid gap-4 sm:grid-cols-3 transition-opacity duration-150 ${
                    !editingDetails
                      ? 'opacity-55 grayscale-[40%] [&_*]:cursor-not-allowed'
                      : ''
                  }`}
                >
                <div>
                  <label className="text-[11px] font-semibold text-[#6B6861]">Title</label>
                  <input required value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#6B6861]">Tagline</label>
                  <textarea required rows={2} value={editForm.tagline} onChange={(e) => setEditForm({ ...editForm, tagline: e.target.value })} className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm resize-y" />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#6B6861]">Category</label>
                  <select value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value as EventCategory })} className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm">
                    {ALL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="text-[11px] font-semibold text-[#6B6861]">Description</label>
                  <textarea rows={3} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} className="mt-1 w-full border border-[#E4E0D8] px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#B89AA2]">Event Start Date (Calendar)</label>
                  <input
                    type="date"
                    style={{ colorScheme: 'dark' }}
                    value={splitIsoToDateAndTime(editForm.startIso).datePart}
                    onChange={(e) => {
                      const { timePart } = splitIsoToDateAndTime(editForm.startIso);
                      const formatted = formatDisplayDateTime(e.target.value, timePart);
                      setEditForm({ ...editForm, ...formatted });
                    }}
                    className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#B89AA2]">Start Time (Clock)</label>
                  <input
                    type="time"
                    style={{ colorScheme: 'dark' }}
                    value={splitIsoToDateAndTime(editForm.startIso).timePart}
                    onChange={(e) => {
                      const { datePart } = splitIsoToDateAndTime(editForm.startIso);
                      const formatted = formatDisplayDateTime(datePart, e.target.value);
                      setEditForm({ ...editForm, ...formatted });
                    }}
                    className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  />
                </div>
                {isSuperAdmin && (
                <div>
                  <label className="text-[11px] font-semibold text-[#B89AA2]">
                    Registration Deadline ({editForm.deadline || 'Set via pickers'})
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      type="date"
                      style={{ colorScheme: 'dark' }}
                      value={deadlineDatePart}
                      onChange={(e) => {
                        setDeadlineDatePart(e.target.value);
                        setEditForm({
                          ...editForm,
                          deadline: formatDeadlineDisplay(e.target.value, deadlineTimePart),
                        });
                      }}
                      className="w-1/2 rounded-lg border border-[#2A2229] bg-[#07070A] px-2.5 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                    />
                    <input
                      type="time"
                      style={{ colorScheme: 'dark' }}
                      value={deadlineTimePart}
                      onChange={(e) => {
                        setDeadlineTimePart(e.target.value);
                        setEditForm({
                          ...editForm,
                          deadline: formatDeadlineDisplay(deadlineDatePart, e.target.value),
                        });
                      }}
                      className="w-1/2 rounded-lg border border-[#2A2229] bg-[#07070A] px-2.5 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                    />
                  </div>
                </div>
                )}
                <div>
                  <label className="text-[11px] font-semibold text-[#B89AA2]">Venue (Manual)</label>
                  <input
                    required
                    autoComplete="off"
                    value={editForm.venueName}
                    onChange={(e) => setEditForm({ ...editForm, venueName: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#B89AA2]">Prize Pool</label>
                  <input value={editForm.prize} onChange={(e) => setEditForm({ ...editForm, prize: e.target.value })} className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]" />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#B89AA2]">Team Min / Max</label>
                  <div className="mt-1 flex gap-2">
                    <input type="text" placeholder="Min" inputMode="numeric" autoComplete="off" value={editForm.teamMin} onChange={(e) => setEditForm({ ...editForm, teamMin: e.target.value.replace(/\D/g, '') })} className="w-1/2 rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]" />
                    <input type="text" placeholder="Max" inputMode="numeric" autoComplete="off" value={editForm.teamMax} onChange={(e) => setEditForm({ ...editForm, teamMax: e.target.value.replace(/\D/g, '') })} className="w-1/2 rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]" />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-[#B89AA2]">Student Fee / Outsider Fee (₹)</label>
                  <div className="mt-1 flex gap-2">
                    <input type="text" placeholder="Student ₹" inputMode="numeric" autoComplete="off" value={editForm.studentFee} onChange={(e) => setEditForm({ ...editForm, studentFee: e.target.value.replace(/\D/g, '') })} className="w-1/2 rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]" />
                    <input type="text" placeholder="Outsider ₹" inputMode="numeric" autoComplete="off" value={editForm.outsiderFee} onChange={(e) => setEditForm({ ...editForm, outsiderFee: e.target.value.replace(/\D/g, '') })} className="w-1/2 rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]" />
                  </div>
                </div>
                <div className="sm:col-span-3">
                  <label className="text-[11px] font-semibold text-[#B89AA2]">Event Description</label>
                  <textarea
                    rows={3}
                    placeholder="Full event overview, objectives, and round summary..."
                    value={(editForm as Record<string, string>).description ?? active?.description ?? ''}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value } as typeof editForm)}
                    className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="text-[11px] font-semibold text-[#B89AA2]">Rules &amp; Guidelines (one per line)</label>
                  <textarea
                    rows={4}
                    placeholder="Enter each rule or guideline on a new line..."
                    value={(editForm as Record<string, string>).rulesText ?? (active?.rules || []).join('\n')}
                    onChange={(e) => setEditForm({ ...editForm, rulesText: e.target.value } as typeof editForm)}
                    className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  />
                </div>
                </fieldset>

                <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#2A2229]">
                  <button
                    type="submit"
                    disabled={savingEvent || (!editingDetails && !eventSaved)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-5 py-2.5 text-xs font-bold uppercase tracking-wider transition-[transform,background-color] duration-150 ${
                      eventSaved
                        ? 'bg-emerald-600 text-white scale-[1.02] shadow-lg shadow-emerald-600/25'
                        : 'bg-[#E8C4B0] text-[#07070A] hover:bg-[#F2D9A6]'
                    } disabled:opacity-45 disabled:cursor-not-allowed`}
                  >
                    {eventSaved ? (
                      <>
                        <CheckCircle className="h-3.5 w-3.5 animate-bounce" /> Saved!
                      </>
                    ) : (
                      <>
                        <Save className="h-3.5 w-3.5" /> {savingEvent ? 'Saving...' : 'Save Event Changes'}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`Delete "${active.title}"? This action cannot be undone.`)) {
                        deleteEvent(active.id);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-rose-200 hover:bg-rose-500/25 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete Event
                  </button>
                </div>
              </form>
            )}

            {tab === 'rounds' && (
              <div className="space-y-4">
                {!isSuperAdmin && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 px-4 py-2.5 text-xs text-amber-200">
                    Round details are locked by Superadmin. {isReadOnlyAdmin ? 'Admin access is view-only.' : 'Organizers can maintain round status only (Start / Pause / End / Restart with Superadmin password).'}
                  </div>
                )}
                {active.rounds.map((r) => {
                  const isBusy = updatingRoundId === r.id;
                  const isEditing = isSuperAdmin && editingRoundId === r.id;
                  const remainingSecs = getRoundRemainingSeconds(r, nowMs);
                  const statusStyles: Record<string, string> = {
                    live: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
                    paused: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
                    ended: 'bg-[#18151D] text-[#B89AA2] border-[#2A2229]',
                    upcoming: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
                  };
                  const handleRoundChange = async (nextStatus: 'live' | 'paused' | 'ended') => {
                    setUpdatingRoundId(r.id);
                    await updateRoundStatus(active.id, r.id, nextStatus);
                    setUpdatingRoundId(null);
                  };
                  return (
                    <div key={r.id} className="rounded-xl border border-[#2A2229] bg-[#101015] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#F4E9E4]">{r.title}</span>
                            <span className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${statusStyles[r.status] ?? statusStyles.upcoming}`}>
                              {r.status}
                            </span>
                            <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                              r.status === 'live'
                                ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300'
                                : r.status === 'paused'
                                ? 'border-amber-500/40 bg-amber-950/40 text-amber-300'
                                : 'border-[#2A2229] bg-[#07070A] text-[#E8C4B0]'
                            }`}>
                              <Clock className="h-3 w-3" />
                              Remaining: {formatCountdown(remainingSecs)}
                            </span>
                          </div>
                          <div className="mt-1 font-mono text-[11px] uppercase text-[#B89AA2]">{r.type} • {r.durationMinutes} min</div>
                        </div>
                        {!isReadOnlyAdmin && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {r.status !== 'live' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  if (r.status === 'ended') {
                                    setRestartPassword('');
                                    setRestartError('');
                                    setRestartTarget({ id: r.id, title: r.title, mode: 'reopen' });
                                  } else {
                                    handleRoundChange('live');
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
                              >
                                <Play className="h-3 w-3" /> {r.status === 'paused' ? 'Resume' : r.status === 'ended' ? 'Reopen' : 'Start'}
                              </button>
                            )}
                            {r.status === 'live' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleRoundChange('paused')}
                                className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                              >
                                <Pause className="h-3 w-3" /> Pause
                              </button>
                            )}
                            {r.status !== 'ended' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setRestartPassword('');
                                  setRestartError('');
                                  setRestartTarget({ id: r.id, title: r.title, mode: 'end' });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-1.5 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0] disabled:opacity-50"
                              >
                                <Square className="h-3 w-3" /> End
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setRestartPassword('');
                                setRestartError('');
                                setRestartTarget({ id: r.id, title: r.title, mode: 'restart' });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-900/40 disabled:opacity-50"
                            >
                              <RotateCcw className="h-3 w-3" /> Restart
                            </button>
                            {isSuperAdmin && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    if (isEditing) {
                                      setEditingRoundId(null);
                                    } else {
                                      setEditingRoundId(r.id);
                                      setEditRoundTitle(r.title);
                                      setEditRoundType(r.type);
                                      setEditRoundMins(String(r.durationMinutes));
                                      setEditRoundKey('');
                                      setEditRoundError('');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-1.5 text-xs font-semibold text-[#E8C4B0] hover:border-[#E8C4B0] disabled:opacity-50"
                                >
                                  <Pencil className="h-3 w-3" /> {isEditing ? 'Cancel' : 'Edit'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={async () => {
                                    if (!window.confirm(`Delete round "${r.title}"?`)) return;
                                    setUpdatingRoundId(r.id);
                                    await deleteRound(active.id, r.id);
                                    if (editingRoundId === r.id) setEditingRoundId(null);
                                    setUpdatingRoundId(null);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                                >
                                  <Trash2 className="h-3 w-3" /> Delete
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>

                      {isEditing && (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!editRoundTitle.trim() || !editRoundKey.trim()) return;
                            setUpdatingRoundId(r.id);
                            setEditRoundError('');
                            const res = await updateRound(active.id, r.id, {
                              title: editRoundTitle.trim(),
                              type: editRoundType.trim() || 'Round',
                              durationMinutes: Math.max(5, Number(editRoundMins) || 30),
                              password: editRoundKey,
                            });
                            setUpdatingRoundId(null);
                            if (res.ok) {
                              setEditRoundKey('');
                              setEditingRoundId(null);
                            } else {
                              setEditRoundError(res.error || 'Invalid superadmin / DB reset key.');
                            }
                          }}
                          className="grid gap-3 rounded-lg border border-[#2A2229] bg-[#07070A] p-3 pt-3 sm:grid-cols-[1fr_8rem_6.5rem_11rem_auto] sm:items-end"
                        >
                          <div>
                            <label className="block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2] mb-1">
                              Round Title
                            </label>
                            <input
                              required
                              value={editRoundTitle}
                              onChange={(e) => setEditRoundTitle(e.target.value)}
                              className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                            />
                          </div>
                          <div>
                            <label className="block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2] mb-1">
                              Round Type
                            </label>
                            <input
                              required
                              value={editRoundType}
                              onChange={(e) => setEditRoundType(e.target.value)}
                              className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                            />
                          </div>
                          <div>
                            <label className="block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2] mb-1">
                              Duration (min)
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              required
                              value={editRoundMins}
                              onChange={(e) => setEditRoundMins(e.target.value.replace(/\D/g, ''))}
                              className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                            />
                          </div>
                          <div>
                            <label className="block font-mono text-[10px] uppercase tracking-wider text-amber-300 mb-1">
                              Admin Key *
                            </label>
                            <input
                              type="password"
                              autoComplete="off"
                              required
                              value={editRoundKey}
                              onChange={(e) => setEditRoundKey(e.target.value)}
                              placeholder="DB reset / admin key"
                              className="w-full rounded-lg border border-amber-500/40 bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4] outline-none focus:border-amber-400"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={isBusy || !editRoundKey.trim()}
                            className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#E8C4B0] px-4 py-1.5 text-xs font-bold uppercase text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-50"
                          >
                            <Save className="h-3.5 w-3.5" /> Save
                          </button>
                          {editRoundError && (
                            <p className="sm:col-span-5 text-[11px] text-rose-400">{editRoundError}</p>
                          )}
                        </form>
                      )}
                    </div>
                  );
                })}

                {isSuperAdmin && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!roundTitle.trim()) return;
                    await addRound(active.id, {
                      title: roundTitle,
                      type: roundType,
                      durationMinutes: Math.max(5, Number(roundMins) || 60),
                      description: `${roundType} round`,
                      maxScore: 100,
                    });
                    setRoundTitle('');
                  }}
                  className="grid gap-3 rounded-xl border border-[#2A2229] bg-[#07070A] p-4 sm:grid-cols-[1fr_10rem_8.5rem_auto] sm:items-end"
                >
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2] mb-1">
                      Round Title
                    </label>
                    <input
                      autoComplete="off"
                      value={roundTitle}
                      onChange={(e) => setRoundTitle(e.target.value)}
                      className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2] mb-1">
                      Round Type
                    </label>
                    <input
                      autoComplete="off"
                      value={roundType}
                      onChange={(e) => setRoundType(e.target.value)}
                      className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2] mb-1">
                      Duration (min)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      value={roundMins}
                      onChange={(e) => setRoundMins(e.target.value.replace(/\D/g, ''))}
                      className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#E8C4B0] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#07070A] hover:bg-[#F2D9A6] transition-colors"
                  >
                    + Add Round
                  </button>
                </form>
                )}

                {restartTarget && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                    <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-[#101015] p-6 text-[#F4E9E4] shadow-2xl space-y-4">
                      <div className="flex items-center gap-2 font-serif text-xl font-bold text-amber-300">
                        <RotateCcw className="h-5 w-5" />{' '}
                        {restartTarget.mode === 'reopen'
                          ? 'Reopen Ended Round'
                          : restartTarget.mode === 'end'
                          ? 'End Round & Lock Quiz'
                          : 'Restart Round Timer'}
                      </div>
                      <div className="rounded-lg border border-amber-500/35 bg-amber-950/30 px-3 py-2 text-xs font-bold text-amber-200">
                        Call Superadmin to continue.
                      </div>
                      <p className="text-xs text-[#B89AA2] leading-relaxed">
                        Enter the Superadmin DB-reset key to{' '}
                        {restartTarget.mode === 'reopen'
                          ? 'reopen'
                          : restartTarget.mode === 'end'
                          ? 'end and lock'
                          : 'restart'}{' '}
                        <span className="font-semibold text-[#F4E9E4]">{restartTarget.title}</span>.
                      </p>
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-semibold text-[#E8C4B0]">
                          Superadmin Password (DB Reset Passkey)
                        </label>
                        <input
                          type="password"
                          value={restartPassword}
                          onChange={(e) => setRestartPassword(e.target.value)}
                          placeholder="Enter DB reset / superadmin password"
                          className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-xs text-[#F4E9E4] outline-none focus:border-amber-400"
                        />
                        {restartError && <p className="text-[11px] text-rose-400">{restartError}</p>}
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRestartTarget(null);
                            setRestartPassword('');
                            setRestartError('');
                          }}
                          className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs font-semibold text-[#F4E9E4]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={restarting || !restartPassword.trim()}
                          onClick={async () => {
                            setRestarting(true);
                            setRestartError('');
                            const res =
                              restartTarget.mode === 'reopen'
                                ? await updateRoundStatus(active.id, restartTarget.id, 'live', restartPassword)
                                : restartTarget.mode === 'end'
                                ? await updateRoundStatus(active.id, restartTarget.id, 'ended', restartPassword)
                                : await restartRound(active.id, restartTarget.id, restartPassword);
                            setRestarting(false);
                            if (res.ok) {
                              setRestartTarget(null);
                              setRestartPassword('');
                            } else {
                              setRestartError(res.error || 'Invalid password. Call Superadmin to continue.');
                            }
                          }}
                          className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                        >
                          {restarting
                            ? restartTarget.mode === 'reopen'
                              ? 'Reopening...'
                              : restartTarget.mode === 'end'
                              ? 'Ending...'
                              : 'Restarting...'
                            : restartTarget.mode === 'reopen'
                            ? 'Confirm Reopen'
                            : restartTarget.mode === 'end'
                            ? 'Confirm End'
                            : 'Confirm Restart'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {tab === 'quiz' && (
              <QuizControlPanel
                eventId={active.id}
                isSuperAdmin={isSuperAdmin}
                isReadOnlyAdmin={isReadOnlyAdmin}
              />
            )}

            {tab === 'tickets' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E4E0D8]">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-semibold text-[#141413]">
                      Total: {evTickets.length} teams
                    </span>
                    <span className="text-emerald-700 font-medium">
                      Confirmed: {evTickets.filter((t) => t.status === 'confirmed').length}
                    </span>
                    <span className="text-[#52504A] font-medium">
                      Admitted: {evTickets.filter((t) => t.checkedIn).length}
                    </span>
                  </div>
                  {evTickets.length > 0 && (
                    <button
                      type="button"
                      onClick={downloadAttendeesCsv}
                      className="inline-flex items-center gap-1.5 border border-[#141413] bg-white px-3 py-1.5 text-xs font-semibold text-[#141413] hover:bg-[#FAF8F5] transition-colors rounded shadow-xs"
                    >
                      <Download className="h-3.5 w-3.5 text-[#D94E28]" /> Export Roster CSV
                    </button>
                  )}
                </div>

                <div className="divide-y divide-[#E4E0D8]">
                  {evTickets.length === 0 ? (
                    <p className="py-4 text-xs text-[#6B6861]">No tickets booked for this event yet.</p>
                  ) : (
                    evTickets.map((t) => (
                      <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                        <div>
                          <span className="font-mono font-bold">{t.code}</span> •{' '}
                          <span className="font-semibold">{t.teamName}</span> ({t.visitorType})
                          {t.assignedRoom && (
                            <span className="ml-2 font-mono text-[10px] bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded border border-amber-200">
                              {t.assignedRoom}
                            </span>
                          )}
                          {t.checkedIn && (
                            <span className="ml-2 text-[10px] text-emerald-700 font-bold uppercase">
                              ✓ Admitted
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              placeholder="Assign place..."
                              value={placeDrafts[t.id] ?? t.assignedRoom ?? ''}
                              onChange={(e) => setPlaceDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                              className="w-28 rounded border border-[#E4E0D8] bg-white px-2 py-1 text-xs text-[#1A1A1A] outline-none focus:border-[#D94E28]"
                            />
                            <button
                              type="button"
                              disabled={savingPlaceId === t.id}
                              onClick={async () => {
                                setSavingPlaceId(t.id);
                                try {
                                  const token = localStorage.getItem('vyoma_auth_token') || '';
                                  const res = await fetch(`/api/tickets/${t.id}/place`, {
                                    method: 'PATCH',
                                    headers: {
                                      'Content-Type': 'application/json',
                                      ...(token ? { Authorization: `Bearer ${token}` } : {}),
                                    },
                                    body: JSON.stringify({ assignedRoom: placeDrafts[t.id] ?? t.assignedRoom ?? '' }),
                                  });
                                  if (res.ok) {
                                    setPlaceDrafts((prev) => ({ ...prev, [t.id]: (prev[t.id] ?? t.assignedRoom ?? '').trim() }));
                                  }
                                } finally {
                                  setSavingPlaceId(null);
                                }
                              }}
                              className="rounded border border-[#D94E28] bg-white px-2 py-1 text-[11px] font-semibold text-[#D94E28] hover:bg-[#FFF5F2] disabled:opacity-50"
                            >
                              {savingPlaceId === t.id ? '...' : 'Save'}
                            </button>
                          </div>
                          <button
                            type="button"
                            disabled={t.status === 'confirmed'}
                            onClick={() => updateTicketStatus(t.id, 'confirmed')}
                            className={`rounded border px-2.5 py-1 font-semibold transition-colors ${
                              t.status === 'confirmed'
                                ? 'border-[#15803D] bg-[#15803D] text-white cursor-default'
                                : 'border-[#15803D] bg-white text-[#15803D] hover:bg-[#ECFDF5]'
                            }`}
                          >
                            {t.status === 'confirmed' ? '✓ Confirmed' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            disabled={t.status === 'waitlisted'}
                            onClick={() => updateTicketStatus(t.id, 'waitlisted')}
                            className={`rounded border px-2.5 py-1 font-semibold transition-colors ${
                              t.status === 'waitlisted'
                                ? 'border-[#B45309] bg-[#B45309] text-white cursor-default'
                                : 'border-[#B45309] bg-white text-[#B45309] hover:bg-[#FFFBEB]'
                            }`}
                          >
                            {t.status === 'waitlisted' ? 'Waitlisted' : 'Waitlist'}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {tab === 'payments' && (() => {
              const verifiedPaymentsCount = evPayments.filter((p) => p.status === 'approved').length;
              const assignedFee = Number(active.studentFee) || 0;
              const verifiedTotalAmount = assignedFee * verifiedPaymentsCount;
              return (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-[#2A2229] bg-[#07070A] p-4">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">Assigned Fee</div>
                    <div className="mt-1 font-mono text-xl font-bold text-[#F4E9E4]">₹{assignedFee.toLocaleString('en-IN')}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">Verified Payments</div>
                    <div className="mt-1 font-mono text-xl font-bold text-emerald-400">{verifiedPaymentsCount}</div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#B89AA2]">Amount Total (Fee × Verified)</div>
                    <div className="mt-1 font-mono text-xl font-bold text-[#E8C4B0]">₹{verifiedTotalAmount.toLocaleString('en-IN')}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between pb-2 border-b border-[#E4E0D8]">
                  <div className="text-xs text-[#6B6861]">
                    Showing UPI payments submitted for <strong>{active.title}</strong>
                  </div>
                  <button
                    type="button"
                    disabled={isRefreshingPayments}
                    onClick={async () => {
                      if (isRefreshingPayments) return;
                      setIsRefreshingPayments(true);
                      try {
                        await Promise.all([
                          fetchPayments(),
                          new Promise((r) => setTimeout(r, 350)),
                        ]);
                      } finally {
                        setIsRefreshingPayments(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold underline text-[#141413] disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isRefreshingPayments ? 'animate-spin' : ''}`} />
                    {isRefreshingPayments ? 'Refreshing...' : 'Refresh Payments'}
                  </button>
                </div>

                {evPayments.length === 0 ? (
                  <p className="py-6 text-xs text-[#6B6861] text-center">
                    No payment submissions for this event yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E4E0D8]">
                    {evPayments.map((p) => {
                      const isPending = p.status === 'pending';
                      const isApproved = p.status === 'approved';
                      return (
                        <div
                          key={p.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  isPending
                                    ? 'bg-amber-100 text-amber-800'
                                    : isApproved
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-red-100 text-red-800'
                                }`}
                              >
                                {p.status}
                              </span>
                              <span className="font-semibold text-[#141413]">{p.teamName}</span>
                              <span className="text-[#6B6861]">({p.userName} &bull; {p.userEmail})</span>
                            </div>

                            <div className="flex items-center gap-2 font-mono">
                              <span className="text-[#6B6861]">UTR:</span>
                              <span className="font-bold text-[#D94E28]">{p.utrNumber}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(p.utrNumber);
                                  setCopiedUtr(p.utrNumber);
                                  setTimeout(() => setCopiedUtr(null), 2000);
                                }}
                                className="text-[#6B6861] hover:text-[#141413]"
                              >
                                {copiedUtr === p.utrNumber ? (
                                  <Check className="h-3 w-3 text-emerald-600 inline" />
                                ) : (
                                  <Copy className="h-3 w-3 inline" />
                                )}
                              </button>
                              <span className="rounded bg-[#141413] px-1.5 py-0.2 text-[10px] font-bold text-white">
                                ₹{p.amount}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {isPending ? (
                              <>
                                <button
                                  type="button"
                                  disabled={processingPaymentId === p.id}
                                  onClick={async () => {
                                    setProcessingPaymentId(p.id);
                                    await approvePayment(p.id);
                                    setProcessingPaymentId(null);
                                  }}
                                  className="inline-flex items-center gap-1 rounded bg-emerald-700 px-3 py-1.5 font-bold uppercase text-white hover:bg-emerald-800 text-[11px] disabled:opacity-50"
                                >
                                  <CheckCircle className="h-3.5 w-3.5" />{' '}
                                  {processingPaymentId === p.id ? 'Approving...' : 'Approve'}
                                </button>
                                <button
                                  type="button"
                                  disabled={processingPaymentId === p.id}
                                  onClick={async () => {
                                    const reason = prompt('Rejection reason (shown to participant):', 'Payment note not found in statement');
                                    if (reason !== null) {
                                      setProcessingPaymentId(p.id);
                                      await rejectPayment(p.id, reason);
                                      setProcessingPaymentId(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-3 py-1.5 font-bold uppercase text-red-700 hover:bg-red-100 text-[11px] disabled:opacity-50"
                                >
                                  <XCircle className="h-3.5 w-3.5" /> Reject
                                </button>
                              </>
                            ) : isApproved ? (
                              <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                                <CheckCircle className="h-3.5 w-3.5" /> Confirmed
                              </span>
                            ) : (
                              <span className="text-red-700 font-semibold inline-flex items-center gap-1">
                                <XCircle className="h-3.5 w-3.5" /> Rejected
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              );
            })()}

            {tab === 'staff' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E4E0D8]">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-[#141413]">
                      Room Supervisors &amp; Event Volunteers
                    </h3>
                    <p className="text-xs text-[#6B6861]">
                      Appoint trusted students or coordinators to scan passes, monitor hall rooms, and manage check-ins for <strong>{active.title}</strong>.
                    </p>
                  </div>

                  <Link
                    to="/scanner"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#D94E28] transition-colors"
                  >
                    <QrCode className="h-3.5 w-3.5" /> Launch QR Scanner Desk →
                  </Link>
                </div>

                {/* Appoint Staff Form */}
                <form
                  onSubmit={handleAppointStaff}
                  className="rounded-xl border-2 border-[#141413] bg-[#FAF8F5] p-5 space-y-3"
                >
                  <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#D94E28] flex items-center gap-1.5">
                    <UserPlus className="h-3.5 w-3.5" /> Appoint New Staff / Hall Supervisor
                  </div>

                  <div className="grid gap-3 sm:grid-cols-5">
                    <input
                      required
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      placeholder="Staff Member Name"
                      className="border border-[#E4E0D8] bg-white px-3 py-2 text-xs rounded-sm focus:border-[#141413] focus:outline-none"
                    />

                    <input
                      required
                      type="email"
                      value={staffEmail}
                      onChange={(e) => setStaffEmail(e.target.value)}
                      placeholder="Email Address"
                      className="border border-[#E4E0D8] bg-white px-3 py-2 text-xs rounded-sm focus:border-[#141413] focus:outline-none"
                    />

                    <input
                      required
                      type="password"
                      value={staffPassword}
                      onChange={(e) => setStaffPassword(e.target.value)}
                      placeholder="Login Password"
                      className="border border-[#E4E0D8] bg-white px-3 py-2 text-xs rounded-sm focus:border-[#141413] focus:outline-none"
                    />

                    <select
                      value={staffRole}
                      onChange={(e) => setStaffRole(e.target.value as 'volunteer' | 'supervisor')}
                      className="border border-[#E4E0D8] bg-white px-3 py-2 text-xs rounded-sm capitalize focus:border-[#141413] focus:outline-none font-semibold"
                    >
                      <option value="supervisor">Room Supervisor</option>
                      <option value="volunteer">Event Volunteer</option>
                    </select>

                    <input
                      value={staffRoom}
                      onChange={(e) => setStaffRoom(e.target.value)}
                      autoComplete="off"
                      placeholder="Assigned Room / Door"
                      className="border border-[#E4E0D8] bg-white px-3 py-2 text-xs rounded-sm focus:border-[#141413] focus:outline-none"
                    />
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={appointing}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#D94E28] px-4 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#bf4321] disabled:opacity-50"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      {appointing ? 'Appointing...' : 'Appoint Staff Member'}
                    </button>
                  </div>
                </form>

                {/* Appointed Staff Roster */}
                <div className="rounded-xl border border-[#E4E0D8] bg-white overflow-hidden shadow-xs">
                  <div className="bg-[#FAF8F5] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#6B6861] border-b border-[#E4E0D8]">
                    Appointed Roster ({evStaff.length})
                  </div>

                  {evStaff.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#6B6861]">
                      No supervisors or volunteers appointed for this event yet. Use the form above to add hall supervisors or volunteers.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E4E0D8]">
                      {evStaff.map((s) => (
                        <div
                          key={s.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-[#FAF8F5]"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-[#141413]">{s.name}</span>
                              <span
                                className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                  s.role === 'supervisor'
                                    ? 'bg-purple-100 text-purple-800 border border-purple-200'
                                    : 'bg-blue-100 text-blue-800 border border-blue-200'
                                }`}
                              >
                                {s.role === 'supervisor' ? 'Room Supervisor' : 'Volunteer'}
                              </span>
                              {s.assignedRoom && (
                                <span className="rounded bg-[#141413] text-white px-2 py-0.5 text-[10px] font-mono">
                                  {s.assignedRoom}
                                </span>
                              )}
                            </div>
                            <div className="text-[#6B6861] font-mono text-[11px]">
                              {s.email} {s.appointedBy ? `• Appointed by ${s.appointedBy}` : ''}
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <Link
                              to="/scanner"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#141413] hover:underline"
                            >
                              <QrCode className="h-3 w-3" /> Scanner Terminal
                            </Link>

                            <button
                              onClick={() => removeUser(s.id)}
                              className="text-red-600 hover:text-red-800 text-xs font-semibold"
                            >
                              Revoke
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'scoring' && (
              <div className="space-y-6">
                {/* Standardized Scoring Criteria Banner */}
                <div className="rounded-xl border border-[#E8C4B0]/35 bg-[#101015] p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="font-mono text-[10px] uppercase font-bold text-[#E8C4B0] tracking-wider flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5" /> Official 4-Part Evaluation Criteria (100 pts total)
                    </span>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#F4E9E4]">
                      <span>💡 <strong className="text-[#F2D9A6]">Innovation:</strong> 25 pts</span>
                      <span>⚙️ <strong className="text-[#F2D9A6]">Technical Complexity:</strong> 25 pts</span>
                      <span>🎨 <strong className="text-[#F2D9A6]">UI/UX Design:</strong> 25 pts</span>
                      <span>🎤 <strong className="text-[#F2D9A6]">Presentation &amp; Defense:</strong> 25 pts</span>
                    </div>
                  </div>

                  <Link
                    to="/judge"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8C4B0] hover:bg-[#F2D9A6] px-4 py-2 text-xs font-bold text-[#07070A] transition-colors shadow-xs"
                  >
                    <Gavel className="w-3.5 h-3.5" /> Open Full Jury Desk →
                  </Link>
                </div>

                {evSubs.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#6B6861]">
                    No submissions received for this event yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {evSubs.map((s) => {
                      const currentVal = scores[s.id] !== undefined ? scores[s.id] : (s.score !== undefined ? s.score : '');
                      const hasRubric = Boolean(s.rubric && (s.rubric.innovation !== undefined || s.rubric.technical !== undefined));

                      return (
                        <div
                          key={s.id}
                          className="rounded-xl border border-[#E4E0D8] bg-white p-5 space-y-4 shadow-xs"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#FAF8F5] pb-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-serif text-base font-bold text-[#141413]">
                                  {s.teamName}
                                </span>
                                {s.qualified && (
                                  <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full text-[10px] font-bold">
                                    <Trophy className="w-3 h-3 text-amber-600" /> Shortlisted Finalist
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-[#6B6861] mt-0.5">
                                Submitter: {s.userName} • Round ID: {s.roundId} • Time: {s.submittedAt}
                              </div>
                            </div>

                            {/* Project Deliverable Link */}
                            <a
                              href={s.content.startsWith('http') ? s.content : `https://${s.content}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E0D8] bg-[#FAF8F5] px-3 py-1.5 text-xs font-mono font-bold text-[#D94E28] hover:border-[#141413] transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span className="max-w-[200px] truncate">{s.content}</span>
                            </a>
                          </div>

                          {/* 4-Criteria Breakdown Badges */}
                          {hasRubric && s.rubric ? (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#FAF8F5] p-3 rounded-xl border border-[#E4E0D8]/60 text-xs">
                              <div className="p-2 bg-white rounded-lg border border-[#E4E0D8]">
                                <span className="text-[10px] font-mono text-[#6B6861] block">💡 Innovation</span>
                                <span className="font-bold font-mono text-[#141413]">{s.rubric.innovation ?? '—'} / 25</span>
                              </div>
                              <div className="p-2 bg-white rounded-lg border border-[#E4E0D8]">
                                <span className="text-[10px] font-mono text-[#6B6861] block">⚙️ Technical</span>
                                <span className="font-bold font-mono text-[#141413]">{s.rubric.technical ?? '—'} / 25</span>
                              </div>
                              <div className="p-2 bg-white rounded-lg border border-[#E4E0D8]">
                                <span className="text-[10px] font-mono text-[#6B6861] block">🎨 UI / UX</span>
                                <span className="font-bold font-mono text-[#141413]">{s.rubric.design ?? '—'} / 25</span>
                              </div>
                              <div className="p-2 bg-white rounded-lg border border-[#E4E0D8]">
                                <span className="text-[10px] font-mono text-[#6B6861] block">🎤 Presentation</span>
                                <span className="font-bold font-mono text-[#141413]">{s.rubric.presentation ?? '—'} / 25</span>
                              </div>
                            </div>
                          ) : (
                            <div className="text-[11px] text-[#6B6861] italic bg-[#FAF8F5] px-3 py-2 rounded-lg">
                              Criteria pending evaluation by jury panel (Use Jury Desk to score individual rubrics).
                            </div>
                          )}

                          {/* Feedback & Evaluator Info */}
                          {s.feedback && (
                            <div className="text-xs bg-amber-50/60 border border-amber-200/60 p-3 rounded-lg text-amber-950">
                              <span className="font-bold block text-[10px] uppercase tracking-wider text-amber-800">
                                Judge Feedback ({s.evaluatedBy || 'Evaluator'}):
                              </span>
                              <p className="mt-0.5 italic">"{s.feedback}"</p>
                            </div>
                          )}

                          {/* Quick Score & Shortlist Action */}
                          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#FAF8F5]">
                            <div className="flex items-center gap-2">
                              <label className="text-xs font-bold text-[#141413]">
                                Cumulative Total Marks:
                              </label>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={currentVal}
                                  placeholder="0-100"
                                  onChange={(e) => {
                                    const raw = e.target.value.replace(/[^0-9]/g, '');
                                    const num = raw === '' ? '' : Math.min(100, Math.max(0, parseInt(raw, 10)));
                                    setScores((p) => ({ ...p, [s.id]: num }));
                                  }}
                                  className="w-20 border-2 border-[#141413] rounded-lg px-2.5 py-1 font-mono font-bold text-center text-sm focus:border-[#D94E28] outline-none bg-white"
                                />
                                <span className="font-mono text-xs text-[#6B6861]">/ 100</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const finalScore = Number(currentVal) || 0;
                                  gradeSubmission(s.id, finalScore, false, s.rubric, s.feedback);
                                }}
                                className="rounded-lg border border-[#E4E0D8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#141413] hover:bg-[#FAF8F5] transition-colors"
                              >
                                Save Score
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const finalScore = Number(currentVal) || 0;
                                  gradeSubmission(s.id, finalScore, true, s.rubric, s.feedback);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] hover:bg-[#D94E28] px-4 py-1.5 text-xs font-bold text-white transition-colors shadow-xs"
                              >
                                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                                Save &amp; Shortlist Finalist
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'notices' && (
              <div className="grid gap-6 md:grid-cols-2">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!annTitle.trim()) return;
                    await addAnnouncement(active.id, annTitle, annMsg);
                    setAnnTitle('');
                    setAnnMsg('');
                  }}
                  className="space-y-3 border border-[#E4E0D8] p-4"
                >
                  <div className="font-serif text-lg font-bold">Post Announcement</div>
                  <input required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Title" className="w-full border border-[#E4E0D8] px-3 py-2 text-xs" />
                  <textarea required rows={3} value={annMsg} onChange={(e) => setAnnMsg(e.target.value)} placeholder="Message..." className="w-full border border-[#E4E0D8] px-3 py-2 text-xs" />
                  <button type="submit" className="bg-[#D94E28] px-4 py-2 text-xs font-semibold text-white">Post Notice</button>
                </form>

                <div className="flex flex-col justify-between border border-[#E4E0D8] p-4">
                  <div>
                    <div className="font-serif text-lg font-bold">Leaderboard Visibility</div>
                    <p className="mt-1 text-xs text-[#4A4843]">Publish or hide the live leaderboard on the event page.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleLeaderboard(active.id)}
                    className={`mt-4 rounded border py-2.5 text-xs font-semibold text-white transition-colors ${
                      active.leaderboardPublished
                        ? 'border-[#15803D] bg-[#15803D] hover:bg-[#166534]'
                        : 'border-[#141413] bg-[#141413] hover:bg-[#33312E]'
                    }`}
                  >
                    {active.leaderboardPublished ? 'Published (Click to Hide)' : 'Hidden (Click to Publish)'}
                  </button>
                </div>
              </div>
            )}
            {tab === 'customize' && (
              <div className="space-y-4">
                {customizeNotice && (
                  <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700">
                    {customizeNotice}
                  </div>
                )}
                <LandingContentEditor
                  key={active.id}
                  event={active}
                  showPreview
                  onSave={updateEvent}
                  notify={(msg) => {
                    setCustomizeNotice(msg);
                    setTimeout(() => setCustomizeNotice(''), 3000);
                  }}
                />
              </div>
            )}

          </div>
        </div>
      )}
    </div>
  );
}
