import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, Lock, QrCode, ShieldCheck, Users } from 'lucide-react';
import QRCode from 'qrcode';
import { useCampus } from '../store/CampusContext';
import { BietEmblem, UnicsLogo, VyomaLogo } from '../components/BrandLogos';
import { TeamQrTicket } from '../components/TeamQrTicket';
import type { Ticket } from '../types';

const DRAFT_KEY = 'incepta_reg_draft_v2';
const STEPS = ['Leader', 'Team (3-4)', 'Review', 'Pay by UPI'] as const;

interface MemberRow {
  name: string;
  email: string;
}

interface RegDraft {
  eventId: string;
  teamCode?: string;
  leaderName: string;
  leaderPhone: string;
  leaderEmail: string;
  college: string;
  teamName: string;
  members: MemberRow[];
  utrNumber: string;
}

function generateTeamCode() {
  return `INC-${Math.floor(1000 + Math.random() * 9000)}`;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    currentUser,
    events,
    bookTicket,
    submitPayment,
    registerLeaderAccount,
    setAccountPassword,
    loginWithOAuthToken,
    lastError,
    clearLastError,
    notify,
  } = useCampus();
  const defaultEvent = useMemo(
    () => events.find((e) => e.id === 'evt-hackbiet') ?? events[0],
    [events]
  );

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<RegDraft>(() => {
    try {
      const saved = localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as RegDraft;
        return { ...parsed, teamCode: parsed.teamCode || generateTeamCode() };
      }
    } catch {
      // ignore invalid draft
    }
    return {
      eventId: defaultEvent?.id ?? 'evt-hackbiet',
      teamCode: generateTeamCode(),
      leaderName: currentUser?.name ?? '',
      leaderPhone: '',
      leaderEmail: currentUser?.email ?? '',
      college: currentUser?.college ?? '',
      teamName: '',
      members: [
        { name: currentUser?.name ?? '', email: currentUser?.email ?? '' },
        { name: '', email: '' },
        { name: '', email: '' },
      ],
      utrNumber: '',
    };
  });

  const [upiConfig, setUpiConfig] = useState({ upiId: 'adityagobbur@ptaxis', upiName: 'INCEPTA' });
  const [upiQr, setUpiQr] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [checkingStep, setCheckingStep] = useState(false);
  const [createdTicket, setCreatedTicket] = useState<Ticket | null>(null);
  const [leaderPassword, setLeaderPassword] = useState('');
  const [postRegPassword, setPostRegPassword] = useState('');
  const [postRegPasswordSaved, setPostRegPasswordSaved] = useState(false);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === draft.eventId) ?? defaultEvent,
    [events, draft.eventId, defaultEvent]
  );

  const selectedTitle =
    selectedEvent?.title && !/hack\s*biet/i.test(selectedEvent.title)
      ? selectedEvent.title
      : 'INCEPTA';

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // ignore storage quota errors
    }
  }, [draft]);

  useEffect(() => {
    fetch('/api/config/upi')
      .then((r) => r.json())
      .then((d) => {
        if (d.upiId) setUpiConfig({ upiId: d.upiId, upiName: d.upiName || 'INCEPTA' });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const oauthToken = searchParams.get('oauth_token');
    const oauthError = searchParams.get('oauth_error');
    if (oauthToken) {
      loginWithOAuthToken(oauthToken).then((u) => {
        setSearchParams({}, { replace: true });
        if (u) {
          setDraft((prev) => {
            const nextMembers = [...prev.members];
            nextMembers[0] = {
              name: prev.leaderName || u.name,
              email: prev.leaderEmail || u.email,
            };
            return {
              ...prev,
              leaderName: prev.leaderName || u.name,
              leaderEmail: prev.leaderEmail || u.email,
              members: nextMembers,
            };
          });
        }
      });
    } else if (oauthError) {
      notify(`OAuth error: ${decodeURIComponent(oauthError)}`);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, loginWithOAuthToken, notify]);

  useEffect(() => {
    if (!currentUser) return;
    setDraft((prev) => {
      if (prev.leaderName && prev.leaderEmail) return prev;
      const nextMembers = [...prev.members];
      nextMembers[0] = {
        name: prev.leaderName || currentUser.name,
        email: prev.leaderEmail || currentUser.email,
      };
      return {
        ...prev,
        leaderName: prev.leaderName || currentUser.name,
        leaderEmail: prev.leaderEmail || currentUser.email,
        members: nextMembers,
      };
    });
  }, [currentUser]);

  const fee = selectedEvent?.studentFee ?? 100;
  const teamCode = draft.teamCode || 'INC-2026';
  const paymentNote = `Team: ${draft.teamName.trim() || 'Team'} | Code: ${teamCode}`;
  const upiUri = `upi://pay?pa=${encodeURIComponent(upiConfig.upiId)}&pn=${encodeURIComponent(
    upiConfig.upiName
  )}&am=${fee}&cu=INR&tn=${encodeURIComponent(paymentNote)}`;

  useEffect(() => {
    if (step !== 3 || fee <= 0) return;
    QRCode.toDataURL(upiUri, { width: 220, margin: 1 })
      .then(setUpiQr)
      .catch(() => {});
  }, [step, fee, upiUri]);

  const validateStep = (s: number) => {
    const nextErr: Record<string, string> = {};
    if (s === 0) {
      if (!draft.leaderName.trim()) nextErr.leaderName = 'Team leader name is required.';
      const cleanPhone = draft.leaderPhone.replace(/\D/g, '');
      if (cleanPhone.length !== 10) {
        nextErr.leaderPhone = 'Enter a valid 10-digit mobile number.';
      }
      if (!EMAIL_RE.test(draft.leaderEmail.trim())) {
        nextErr.leaderEmail = 'Enter a valid email address (e.g. mail@mail.com).';
      }
      if (!draft.college.trim()) nextErr.college = 'College / institution is required.';
    }
    if (s === 1) {
      if (draft.teamName.trim().length < 2) {
        nextErr.teamName = 'Team name must be at least 2 characters.';
      }
      const min = Math.max(3, selectedEvent?.teamMin ?? 3);
      const max = Math.min(4, selectedEvent?.teamMax ?? 4);
      if (draft.members.length < min || draft.members.length > max) {
        nextErr.members = `Team must have ${min} to ${max} members.`;
      }
      const seenEmails = new Set<string>();
      for (let i = 0; i < draft.members.length; i++) {
        const m = draft.members[i];
        const em = m.email.trim().toLowerCase();
        if (!m.name.trim()) {
          nextErr[`m_name_${i}`] = `Member ${i + 1} name is required.`;
        }
        if (!EMAIL_RE.test(em)) {
          nextErr[`m_email_${i}`] = `Member ${i + 1} valid email is required.`;
        } else if (seenEmails.has(em)) {
          nextErr[`m_email_${i}`] = 'Duplicate email — each member must use a unique email address.';
        } else {
          seenEmails.add(em);
        }
      }
    }
    if (s === 3) {
      if (fee > 0 && draft.utrNumber.trim().length < 8) {
        nextErr.utrNumber = 'Enter a valid 8+ character UPI / UTR reference.';
      }
      if (!currentUser && leaderPassword.length < 8) {
        nextErr.leaderPassword = 'Create an account password (at least 8 characters) to access your pass later.';
      }
    }
    setErrors(nextErr);
    return Object.keys(nextErr).length === 0;
  };

  const handleNext = async () => {
    clearLastError();
    if (!validateStep(step)) return;

    if ((step === 0 || step === 1) && selectedEvent) {
      setCheckingStep(true);
      try {
        const token = sessionStorage.getItem('biet_auth_token') || localStorage.getItem('biet_auth_token');
        const res = await fetch('/api/registrations/check', {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            eventId: selectedEvent.id,
            leaderEmail: draft.leaderEmail.trim(),
            memberEmails: step === 1 ? draft.members.map((m) => m.email.trim()) : [],
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = data.error || 'Cannot proceed with these details.';
          if (data.field === 'leaderEmail') {
            setErrors((prev) => ({ ...prev, leaderEmail: msg }));
          } else if (data.field === 'memberEmail' && data.email) {
            const idx = draft.members.findIndex(
              (m) => m.email.trim().toLowerCase() === String(data.email).toLowerCase()
            );
            if (idx >= 0) {
              setErrors((prev) => ({ ...prev, [`m_email_${idx}`]: msg }));
            } else {
              setErrors((prev) => ({ ...prev, members: msg }));
            }
          } else {
            setErrors((prev) => ({ ...prev, members: msg }));
          }
          setCheckingStep(false);
          return;
        }
      } catch {
        // Allow proceeding if offline check cannot reach server; final submit still validates
      } finally {
        setCheckingStep(false);
      }
    }

    if (step === 0) {
      setDraft((prev) => {
        const nextMembers = [...prev.members];
        nextMembers[0] = {
          name: prev.leaderName.trim(),
          email: prev.leaderEmail.trim(),
        };
        return { ...prev, members: nextMembers };
      });
    }
    setStep((prev) => Math.min(3, prev + 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearLastError();
    if (!validateStep(3) || !selectedEvent) return;
    setBusy(true);

    if (fee > 0 && draft.utrNumber.trim()) {
      try {
        const token = sessionStorage.getItem('biet_auth_token') || localStorage.getItem('biet_auth_token');
        const checkRes = await fetch('/api/registrations/check', {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            eventId: selectedEvent.id,
            leaderEmail: draft.leaderEmail.trim(),
            memberEmails: draft.members.map((m) => m.email.trim()),
            utrNumber: draft.utrNumber.trim(),
          }),
        });
        const checkData = await checkRes.json().catch(() => ({}));
        if (!checkRes.ok) {
          const msg = checkData.error || 'Duplicate registration or UTR detected.';
          if (checkData.field === 'utrNumber') {
            setErrors((prev) => ({ ...prev, utrNumber: msg }));
          } else {
            setErrors((prev) => ({ ...prev, utrNumber: msg }));
          }
          setBusy(false);
          return;
        }
      } catch {
        // Fallback to server validation during submit
      }
    }
    if (!currentUser) {
      const account = await registerLeaderAccount(
        draft.leaderName.trim(),
        draft.leaderEmail.trim(),
        leaderPassword,
        draft.college.trim()
      );
      if (!account) {
        setBusy(false);
        return;
      }
    }
    const cleanNames = draft.members.map((m) => m.name.trim()).filter(Boolean);
    const cleanEmails = draft.members.map((m) => m.email.trim()).filter(Boolean);
    const ticket = await bookTicket(
      selectedEvent.id,
      draft.teamName.trim(),
      cleanNames,
      'student',
      draft.leaderName.trim(),
      draft.leaderEmail.trim(),
      draft.leaderPhone.replace(/\D/g, ''),
      cleanEmails,
      teamCode
    );
    let paymentSubmitted = false;
    if (ticket && fee > 0 && draft.utrNumber.trim()) {
      const pay = await submitPayment(ticket.id, draft.utrNumber.trim());
      paymentSubmitted = Boolean(pay);
    }
    setBusy(false);
    if (ticket) {
      localStorage.removeItem(DRAFT_KEY);
      setCreatedTicket(ticket);
      notify(
        fee > 0
          ? paymentSubmitted
            ? `Registration & payment (UTR ${draft.utrNumber.trim()}) submitted! Approval pending.`
            : 'Ticket created, but payment submission failed — please submit UTR from My Passes.'
          : 'Registration submitted! Your pass preview is ready.'
      );
    }
  };

  if (createdTicket) {
    return (
      <div className="relative z-10 mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-[#E8C4B0]/40 bg-[#101015] p-6 sm:p-8">
          <div className="flex items-center gap-3 text-[#F2D9A6]">
            <CheckCircle2 className="h-7 w-7" />
            <div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#E8C4B0]">
                Registration Recorded
              </span>
              <h1 className="font-serif text-2xl font-bold text-[#F4E9E4] sm:text-3xl">
                Welcome to {selectedTitle}
              </h1>
            </div>
          </div>
          <p className="mt-2 text-xs text-[#B89AA2]">
            Your pass code is <span className="font-mono font-bold text-[#F2D9A6]">{createdTicket.code}</span>.{' '}
            {createdTicket.status === 'confirmed'
              ? 'Download your PNG or PDF pass below.'
              : 'Your QR pass will be sent to your email soon once your UPI payment is verified.'}
          </p>
          <div className="mt-6">
            <TeamQrTicket ticket={createdTicket} event={selectedEvent} />
          </div>

          <div className="mt-6 rounded-2xl border border-[#2A2229] bg-[#07070A] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#E8C4B0]">
              <Lock className="h-3.5 w-3.5" />
              {postRegPasswordSaved ? 'Account Login Password Updated' : 'Set or Update Account Login Password'}
            </div>
            <p className="mt-1 text-[11px] text-[#B89AA2]">
              Use your email ({draft.leaderEmail || currentUser?.email}) and password to sign in anytime and view your pass.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <input
                type="password"
                minLength={8}
                value={postRegPassword}
                onChange={(e) => setPostRegPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                className="flex-1 min-w-[180px] rounded-xl border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] placeholder:text-[#B89AA2] outline-none focus:border-[#E8C4B0]"
              />
              <button
                type="button"
                onClick={async () => {
                  if (postRegPassword.length < 8) {
                    notify('Password must be at least 8 characters.');
                    return;
                  }
                  const ok = await setAccountPassword(postRegPassword);
                  if (ok) {
                    setPostRegPasswordSaved(true);
                    setPostRegPassword('');
                  }
                }}
                className="rounded-xl bg-[#E8C4B0] px-4 py-2 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6]"
              >
                {postRegPasswordSaved ? 'Saved ✓' : 'Save Password'}
              </button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/tickets"
              className="rounded-full bg-[#E8C4B0] px-5 py-2 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6]"
            >
              View All Passes
            </Link>
            <Link
              to="/"
              className="rounded-full border border-[#2A2229] px-5 py-2 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0]"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative z-10 mx-auto max-w-2xl px-4 py-10 pb-24 sm:px-6">
      <div className="rounded-3xl border border-[#2A2229] bg-[#101015]/95 p-6 shadow-2xl sm:p-8">
        {/* 1st College Logo, 2nd Forum Logo, 3rd Team Logo */}
        <div className="flex items-center justify-between border-b border-[#2A2229] pb-4">
          <BietEmblem className="h-9 w-auto" />
          <UnicsLogo className="h-9 w-auto" />
          <VyomaLogo className="h-10 w-auto" />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#C98B9B]">
              4-Step Registration Wizard &bull; Draft Autosaved
            </span>
            <h1 className="font-serif text-3xl font-bold text-[#F4E9E4]">
              Register for {selectedTitle}
            </h1>
          </div>
          <span className="rounded-full border border-[#2A2229] bg-[#07070A] px-3 py-1 font-mono text-xs text-[#F2D9A6]">
            Step {step + 1} / {STEPS.length}
          </span>
        </div>

        {fee > 0 && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-950/25 px-4 py-3 text-xs text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="leading-relaxed">
              <strong className="font-semibold text-amber-100">
                Heads up before registering:
              </strong>{' '}
              On Step 4, after paying <span className="font-mono font-bold text-[#F2D9A6]">₹{fee}</span> via UPI, remember to{' '}
              <strong className="text-amber-100">copy the 12-digit UTR / UPI Reference Number</strong> from your payment receipt (GPay / PhonePe / Paytm) so you can paste it to complete registration.
            </div>
          </div>
        )}

        {!currentUser && (
          <div className="mt-4 space-y-3 rounded-2xl border border-[#F2D9A6]/40 bg-[#07070A] p-4 text-xs text-[#F4E9E4]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#E8C4B0]">
                Quick Register / Sign In with Google, GitHub, or LinkedIn
              </span>
              <Link
                to="/login"
                className="font-semibold text-[#F2D9A6] hover:underline"
              >
                Or Sign In with Email →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <a
                href="/api/auth/oauth/google?next=/register"
                className="flex items-center justify-center gap-2 rounded-xl border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs font-semibold text-[#F4E9E4] transition hover:border-[#E8C4B0]"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                Google
              </a>
              <a
                href="/api/auth/oauth/github?next=/register"
                className="flex items-center justify-center gap-2 rounded-xl border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs font-semibold text-[#F4E9E4] transition hover:border-[#E8C4B0]"
              >
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                </svg>
                GitHub
              </a>
              <a
                href="/api/auth/oauth/linkedin?next=/register"
                className="flex items-center justify-center gap-2 rounded-xl border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs font-semibold text-[#F4E9E4] transition hover:border-[#E8C4B0]"
              >
                <svg className="h-4 w-4 fill-[#0A66C2]" viewBox="0 0 24 24">
                  <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.2V10.9H6.46M7.83 6.45c-.89 0-1.61.72-1.61 1.61s.72 1.61 1.61 1.61 1.61-.72 1.61-1.61-.72-1.61-1.61-1.61Z" />
                </svg>
                LinkedIn
              </a>
            </div>
            <p className="text-[11px] text-[#D0BCC2]">
              Or fill all steps directly — you will set your password in the final step.
            </p>
          </div>
        )}

        {/* Progress Bar */}
        <div className="mt-5 grid grid-cols-4 gap-2" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={4}>
          {STEPS.map((label, idx) => (
            <div key={label} className="space-y-1.5">
              <div
                className={`h-1.5 rounded-full transition-colors ${
                  idx <= step ? 'bg-[#E8C4B0]' : 'bg-[#2A2229]'
                }`}
              />
              <span
                className={`block font-mono text-[10px] uppercase ${
                  idx === step ? 'font-bold text-[#F2D9A6]' : 'text-[#B89AA2]'
                }`}
              >
                {idx + 1}. {label}
              </span>
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {step === 0 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-[#E8C4B0]">Team Leader Name</label>
                  <input
                    value={draft.leaderName}
                    onChange={(e) => setDraft({ ...draft, leaderName: e.target.value })}
                    placeholder="Full name as on College ID"
                    className="mt-1 w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  />
                  {errors.leaderName && <p className="mt-1 text-xs text-[#C98B9B]">{errors.leaderName}</p>}
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#E8C4B0]">Team Leader Mobile Number</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={draft.leaderPhone}
                    onChange={(e) => setDraft({ ...draft, leaderPhone: e.target.value.replace(/\D/g, '') })}
                    placeholder="10-digit mobile number"
                    className="mt-1 w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 font-mono text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  />
                  {errors.leaderPhone && <p className="mt-1 text-xs text-[#C98B9B]">{errors.leaderPhone}</p>}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-[#E8C4B0]">Leader Email</label>
                  <input
                    type="email"
                    value={draft.leaderEmail}
                    onChange={(e) => setDraft({ ...draft, leaderEmail: e.target.value })}
                    placeholder="mail@mail.com"
                    className="mt-1 w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  />
                  {errors.leaderEmail && <p className="mt-1 text-xs text-[#C98B9B]">{errors.leaderEmail}</p>}
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#E8C4B0]">College Name</label>
                  <input
                    value={draft.college}
                    onChange={(e) => setDraft({ ...draft, college: e.target.value })}
                    placeholder="Enter your college name"
                    className="mt-1 w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] placeholder:text-[#B89AA2] outline-none focus:border-[#E8C4B0]"
                  />
                  {errors.college && <p className="mt-1 text-xs text-[#C98B9B]">{errors.college}</p>}
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#E8C4B0]">Team Name</label>
                <input
                  value={draft.teamName}
                  onChange={(e) => setDraft({ ...draft, teamName: e.target.value })}
                  placeholder="e.g. Quantum Builders"
                  className="mt-1 w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
                {errors.teamName && <p className="mt-1 text-xs text-[#C98B9B]">{errors.teamName}</p>}
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E8C4B0]">
                    <Users className="h-3.5 w-3.5" /> Team Members (3 to 4 Total, Including Team Leader)
                  </label>
                  <div className="flex gap-3">
                    {draft.members.length > 3 && (
                      <button
                        type="button"
                        onClick={() => setDraft({ ...draft, members: draft.members.slice(0, 3) })}
                        className="font-mono text-[11px] text-[#C98B9B] hover:underline"
                      >
                        Remove P4
                      </button>
                    )}
                    {draft.members.length < 4 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            members: [...draft.members, { name: '', email: '' }],
                          })
                        }
                        className="font-mono text-[11px] text-[#F2D9A6] hover:underline"
                      >
                        + Add Member 4
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-2 space-y-2.5">
                  {draft.members.map((m, idx) => (
                    <div key={idx} className="rounded-xl border border-[#2A2229] bg-[#07070A] p-3">
                      <div className="mb-1.5 font-mono text-[10px] font-bold uppercase text-[#F2D9A6]">
                        Member P{idx + 1} {idx === 0 ? '(Team Leader — Auto-Included)' : ''}
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div>
                          <input
                            value={m.name}
                            onChange={(e) => {
                              const next = draft.members.map((row, i) =>
                                i === idx ? { ...row, name: e.target.value } : row
                              );
                              setDraft({ ...draft, members: next });
                            }}
                            placeholder={`Member ${idx + 1} full name`}
                            className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                          />
                          {errors[`m_name_${idx}`] && (
                            <p className="mt-1 text-[11px] text-[#C98B9B]">{errors[`m_name_${idx}`]}</p>
                          )}
                        </div>
                        <div>
                          <input
                            type="email"
                            value={m.email}
                            onChange={(e) => {
                              const next = draft.members.map((row, i) =>
                                i === idx ? { ...row, email: e.target.value } : row
                              );
                              setDraft({ ...draft, members: next });
                            }}
                            placeholder="mail@mail.com"
                            className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 font-mono text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                          />
                          {errors[`m_email_${idx}`] && (
                            <p className="mt-1 text-[11px] text-[#C98B9B]">{errors[`m_email_${idx}`]}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {errors.members && <p className="mt-1 text-xs text-[#C98B9B]">{errors.members}</p>}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3 rounded-2xl border border-[#2A2229] bg-[#07070A] p-5 text-sm">
              <div className="flex justify-between border-b border-[#2A2229] pb-2">
                <span className="text-[#B89AA2]">Event</span>
                <span className="font-semibold text-[#F4E9E4]">{selectedTitle}</span>
              </div>
              <div className="flex justify-between border-b border-[#2A2229] pb-2">
                <span className="text-[#B89AA2]">Leader</span>
                <span className="text-right font-semibold text-[#F4E9E4]">
                  {draft.leaderName} &bull; {draft.leaderPhone} &bull; {draft.leaderEmail}
                </span>
              </div>
              <div className="flex justify-between border-b border-[#2A2229] pb-2">
                <span className="text-[#B89AA2]">Team Name</span>
                <span className="font-semibold text-[#E8C4B0]">{draft.teamName}</span>
              </div>
              <div className="border-b border-[#2A2229] pb-2">
                <span className="text-[#B89AA2] block mb-1">Members ({draft.members.length})</span>
                <div className="space-y-1 font-mono text-xs text-[#F4E9E4]">
                  {draft.members.map((m, i) => (
                    <div key={i}>
                      P{i + 1}: {m.name} ({m.email})
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex justify-between pt-1">
                <span className="text-[#B89AA2]">Total Fee</span>
                <span className="font-mono text-lg font-bold text-[#F2D9A6]">
                  {fee === 0 ? 'FREE' : `₹${fee}`}
                </span>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 rounded-2xl border border-[#2A2229] bg-[#07070A] p-5">
              {fee === 0 ? (
                <div className="flex items-center gap-3 text-sm text-[#E8C4B0]">
                  <ShieldCheck className="h-5 w-5" />
                  No payment required for this event. Submit to generate your QR pass!
                </div>
              ) : (
                <>
                  <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      <strong>Copy your UTR number</strong> from your UPI app right after paying ₹{fee}, then paste it below before submitting.
                    </span>
                  </div>
                  <div className="flex flex-col items-center gap-4 sm:flex-row">
                    <div className="qr-light-box shrink-0 rounded-xl border-2 border-[#E8C4B0] bg-white p-2">
                      {upiQr ? (
                        <img src={upiQr} alt="UPI Payment QR" className="h-36 w-36" />
                      ) : (
                        <div className="flex h-36 w-36 items-center justify-center text-[#07070A]">
                          <QrCode className="h-10 w-10" />
                        </div>
                      )}
                    </div>
                    <div className="space-y-1.5 text-xs text-[#B89AA2]">
                      <div className="font-mono text-sm font-bold text-[#F2D9A6]">
                        Pay ₹{fee} via UPI
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span>UPI ID: <span className="font-mono text-[#F4E9E4]">{upiConfig.upiId}</span></span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(upiConfig.upiId);
                            notify('UPI ID copied!');
                          }}
                          className="rounded border border-[#2A2229] bg-[#101015] px-2 py-0.5 font-mono text-[10px] text-[#E8C4B0] hover:border-[#E8C4B0]"
                        >
                          Copy UPI ID
                        </button>
                      </div>
                      <p>Payee: <span className="font-semibold text-[#F4E9E4]">{upiConfig.upiName}</span></p>
                      <p>Team Code: <span className="font-mono font-bold text-[#F2D9A6]">{teamCode}</span></p>
                      <p>Payment Note: <span className="font-mono text-[#F4E9E4]">{paymentNote}</span></p>
                      <a
                        href={upiUri}
                        className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#E8C4B0] px-4 py-2.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6] transition-colors sm:w-auto"
                      >
                        Open UPI App &amp; Pay ₹{fee}
                      </a>
                      <p className="pt-1">On Laptop? Scan the QR code with any mobile UPI app. On Mobile? Tap the button above, then enter your 12-digit UTR below.</p>
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[#E8C4B0]">UPI / UTR Reference Number</label>
                    <input
                      value={draft.utrNumber}
                      onChange={(e) => setDraft({ ...draft, utrNumber: e.target.value })}
                      placeholder="e.g. 432198765432"
                      className="mt-1 w-full rounded-xl border border-[#2A2229] bg-[#101015] px-3.5 py-2.5 font-mono text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                    />
                    {errors.utrNumber && <p className="mt-1 text-xs text-[#C98B9B]">{errors.utrNumber}</p>}
                  </div>
                </>
              )}

              {!currentUser && (
                <div className="border-t border-[#2A2229] pt-4">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#E8C4B0]">
                    <Lock className="h-3.5 w-3.5" /> Create Account Password (for future login)
                  </label>
                  <input
                    type="password"
                    minLength={8}
                    value={leaderPassword}
                    onChange={(e) => setLeaderPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="mt-1 w-full rounded-xl border border-[#2A2229] bg-[#101015] px-3.5 py-2.5 text-sm text-[#F4E9E4] placeholder:text-[#B89AA2] outline-none focus:border-[#E8C4B0]"
                  />
                  {errors.leaderPassword && (
                    <p className="mt-1 text-xs text-[#C98B9B]">{errors.leaderPassword}</p>
                  )}
                </div>
              )}
            </div>
          )}

          {lastError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200">
              {lastError}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => {
                setErrors({});
                if (step === 0) {
                  if (window.history.length > 1) navigate(-1);
                  else navigate('/');
                } else {
                  setStep((s) => Math.max(0, s - 1));
                }
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[#2A2229] px-4 py-2 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0] transition-colors"
            >
              <ChevronLeft className="h-4 w-4" /> Back
            </button>

            {step < 3 ? (
              <button
                type="button"
                disabled={checkingStep}
                onClick={handleNext}
                className="inline-flex items-center gap-1 rounded-full bg-[#E8C4B0] px-6 py-2.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-60"
              >
                {checkingStep ? 'Checking...' : 'Continue'} <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-full bg-[#F2D9A6] px-7 py-2.5 text-xs font-bold text-[#07070A] hover:bg-[#E8C4B0] disabled:opacity-60"
              >
                {busy ? 'Submitting...' : 'Complete Registration'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
