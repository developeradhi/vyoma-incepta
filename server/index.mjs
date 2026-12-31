import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import {
  isSupabaseConfigured,
  syncFromSupabase,
  persistToSupabase,
  persistToSupabaseAsync,
  clearDemoDataInSupabase,
} from './supabase.mjs';
import {
  isMailerConfigured,
  sendOtpEmail,
  sendTeamRegistrationEmail,
  sendTeamUpdatedEmail,
  sendIndividualPassesForTicket,
  sendCertificatesForTicket,
  getTicketRecipients,
  sendBroadcastEmail,
} from './mailer.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load server/.env if present
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx > 0) {
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

const DB_PATH = path.join(__dirname, 'db.json');
const PORT = Number(process.env.PORT || 3001);
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || 'http://localhost:5173';
const TOKEN_TTL_SEC = 24 * 60 * 60;
const TOKEN_SECRET = (() => {
  if (process.env.BIET_SECRET) return process.env.BIET_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('BIET_SECRET environment variable must be set in production');
  }
  const secretPath = path.join(__dirname, '.dev-secret');
  if (fs.existsSync(secretPath)) {
    const saved = fs.readFileSync(secretPath, 'utf8').trim();
    if (saved.length >= 32) return saved;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(secretPath, generated, { mode: 0o600 });
  console.warn('[auth] BIET_SECRET not set; using persisted dev secret in server/.dev-secret');
  return generated;
})();

const revokedTokens = new Set();
const rateLimitStore = new Map();
const otpStore = new Map();

function hashOtp(email, otp) {
  return crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(`${email.toLowerCase()}:${otp}`)
    .digest('hex');
}

function isRateLimited(key, maxAttempts, windowMs) {
  const now = Date.now();
  if (rateLimitStore.size > 2000) {
    for (const [k, list] of rateLimitStore.entries()) {
      const fresh = list.filter((ts) => now - ts < 120_000);
      if (fresh.length === 0) rateLimitStore.delete(k);
      else rateLimitStore.set(k, fresh);
    }
  }
  const hits = (rateLimitStore.get(key) || []).filter((ts) => now - ts < windowMs);
  if (hits.length >= maxAttempts) {
    rateLimitStore.set(key, hits);
    return true;
  }
  hits.push(now);
  rateLimitStore.set(key, hits);
  return false;
}

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  if (Array.isArray(xff) && xff.length > 0) {
    return String(xff[0]).split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

const EMAIL_FORMAT_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const INVALID_BIET_DOMAINS = new Set(['biet.edu', 'biet.com', 'biet.in', 'biet.org', 'bietdvg.com', 'bietdvg.in']);
const TYPO_MAIL_DOMAINS = new Set(['gamil.com', 'gmial.com', 'gmal.com', 'gmail.co', 'gmail.con', 'yaho.com', 'yahoo.co', 'outlok.com', 'hotmal.com']);

function validateEmailDomain(email) {
  const clean = String(email || '').trim().toLowerCase();
  if (!EMAIL_FORMAT_RE.test(clean)) {
    return 'Enter a valid email address (e.g. name@gmail.com or name@bietdvg.edu).';
  }
  const domain = clean.split('@')[1] || '';
  if (INVALID_BIET_DOMAINS.has(domain)) {
    return `Domain "@${domain}" does not exist. Use "@bietdvg.edu" or a personal email like "@gmail.com".`;
  }
  if (TYPO_MAIL_DOMAINS.has(domain)) {
    return `Domain "@${domain}" looks like a typo. Please check your email domain.`;
  }
  return null;
}

function makeUniqueId(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, expected] = String(stored || '').split(':');
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expected, 'hex');
  if (actual.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actual, expectedBuf);
}

function signToken(payload) {
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    jti: crypto.randomUUID(),
    iat: nowSec,
    exp: nowSec + TOKEN_TTL_SEC,
  };
  const data = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token) return null;
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;
  const expected = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof parsed.exp !== 'number' || parsed.exp <= nowSec) return null;
    if (parsed.jti && revokedTokens.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function createSeedDb() {
  return {
    users: [],
    events: [
      {
        id: 'evt-hackbiet',
        title: 'INCEPTA',
        tagline: 'The Beginning of the Brilliance — Organized by VYOMA',
        description:
          'Three-round technical event across three days (8–10 December 2026, 2:00 PM – 4:00 PM) at SSM Cultural Hall: Round 1 Creative Design Challenge (Canva Free Version Only), Round 2 C Programming Quiz (Offline Written Test, 30 Questions), and Round 3 Website Building Challenge (Google AI Studio) — organized by VYOMA & UniCS Forum at BIET Davangere.',
        category: 'Workshop',
        date: '08, 09, 10 Dec 2026',
        time: '2:00 PM – 4:00 PM',
        deadline: '07-12-2026, 6:00 PM',
        startIso: '2026-12-08T14:00:00+05:30',
        prize: 'To Be Announced',
        venueId: 'v-ilab',
        venueName: 'SSM Cultural Hall, BIET Davangere',
        teamMin: 2,
        teamMax: 4,
        capacity: 500,
        studentFee: 111,
        outsiderFee: 0,
        status: 'live',
        accentColor: '#1D4ED8',
        leaderboardPublished: false,
        providesKit: false,
        providesMeal: false,
        mealType: '',
        certificateEnabled: true,
        rounds: [
          {
            id: 'r-incepta-1',
            title: 'Round 1: CANVEXA — Creative Design Challenge',
            type: 'Canva (Free Version Only)',
            durationMinutes: 120,
            status: 'upcoming',
            description:
              'Day 1 (8 Dec 2026, 2:00 PM – 4:00 PM) • Five themes provided on-day (choose any ONE and create an original Digital Poster). Strictly Canva Free Version Only (Canva Pro or premium elements are not allowed). Judging (100 Marks): Creativity & Originality 30, Visual Design & Layout 25, Relevance to Selected Theme 25, Clarity of Communication 20.',
            maxScore: 100,
          },
          {
            id: 'r-incepta-2',
            title: 'Round 2: QUIZORA — C Programming Quiz',
            type: 'Offline Written Test (30 Questions)',
            durationMinutes: 120,
            status: 'upcoming',
            description:
              'Day 2 (9 Dec 2026, 2:00 PM – 4:00 PM) • Offline written test containing 30 questions answered on the provided answer sheet. No negative marking. Mobile phones, notes, or internet assistance are not allowed unless permitted by coordinators. No elimination — every team participates in all three rounds.',
            maxScore: 100,
          },
          {
            id: 'r-incepta-session',
            title: 'LinkedIn Session & Photo Session',
            type: 'On-Site Session',
            durationMinutes: 20,
            status: 'upcoming',
            description:
              'Covers LinkedIn profile setup (photo, headline, About, skills, projects, certificates), networking, and writing an event post, followed by an on-site team photo session mentioning INCEPTA – The Beginning of the Brilliance.',
            maxScore: 0,
          },
          {
            id: 'r-incepta-3',
            title: 'Round 3: VIBENEXIS — Website Building Challenge',
            type: 'Google AI Studio',
            durationMinutes: 120,
            status: 'upcoming',
            description:
              'Day 3 (10 Dec 2026, 2:00 PM – 4:00 PM) • Five problem statements provided on-day (choose any ONE and build a clean, responsive website using Google AI Studio — aistudio.google.com). Beginner-friendly with a live step-by-step demonstration; no prior website-building or AI experience required.',
            maxScore: 100,
          },
        ],
        announcements: [],
        faqs: [],
      },
    ],
    tickets: [],
    submissions: [],
    payments: [],
  };
}

let memoryDb = null;

function loadDb() {
  if (memoryDb) return memoryDb;
  if (!fs.existsSync(DB_PATH)) {
    const seed = createSeedDb();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2));
    memoryDb = seed;
    return memoryDb;
  }
  const data = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  let needsSave = false;
  if (!data.events || data.events.length === 0) {
    data.events = createSeedDb().events;
    needsSave = true;
  }
  if (!data.users || data.users.length === 0) {
    data.users = createSeedDb().users;
    needsSave = true;
  }
  if (!data.payments) {
    data.payments = [];
    needsSave = true;
  }
  if (needsSave) {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
  }
  memoryDb = data;
  return memoryDb;
}

let dbWriteInFlight = false;
let dbWriteQueued = false;

async function flushDbAsync() {
  if (dbWriteInFlight) {
    dbWriteQueued = true;
    return;
  }
  dbWriteInFlight = true;
  try {
    do {
      dbWriteQueued = false;
      if (memoryDb) {
        await fs.promises.writeFile(DB_PATH, JSON.stringify(memoryDb));
      }
    } while (dbWriteQueued);
  } catch (err) {
    console.warn('[db] Async write failed:', err.message);
  } finally {
    dbWriteInFlight = false;
  }
}

function saveDb(db) {
  memoryDb = db;
  void flushDbAsync();
}

function sanitizeUser(u) {
  const { passwordHash, ...safe } = u;
  return { ...safe, hasPassword: Boolean(passwordHash) };
}

const ALLOWED_EVENT_FIELDS = [
  'title',
  'tagline',
  'description',
  'category',
  'date',
  'time',
  'deadline',
  'startIso',
  'prize',
  'venueId',
  'venueName',
  'teamMin',
  'teamMax',
  'capacity',
  'studentFee',
  'outsiderFee',
  'status',
  'accentColor',
  'rounds',
  'announcements',
  'faqs',
  'providesKit',
  'providesMeal',
  'mealType',
  'certificateEnabled',
  'aboutHeading',
  'prizesTracks',
  'organizersList',
  'googleSheetsWebhook',
];

function isAllowedWebhookUrl(urlStr) {
  if (!urlStr || typeof urlStr !== 'string') return false;
  try {
    const parsed = new URL(urlStr.trim());
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'script.google.com' ||
        parsed.hostname === 'script.googleusercontent.com')
    );
  } catch {
    return false;
  }
}

function sanitizeSheetValue(val) {
  if (typeof val !== 'string') return val;
  return /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
}

function sanitizeSheetPayload(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = sanitizeSheetValue(v);
  }
  return out;
}

function getTicketAttendedDays(t) {
  const days = [];
  if (t.day1CheckedIn || t.checkedIn) days.push('Day 1');
  if (t.day2CheckedIn) days.push('Day 2');
  if (t.day3CheckedIn) days.push('Day 3');
  return days;
}

function formatIstTimestamp(isoOrDate) {
  if (!isoOrDate) return '';
  const raw = String(isoOrDate).trim();
  const d = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00.000Z`) : new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return (
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    }).format(d) + ' IST'
  );
}

function buildTicketSheetPayload(t, db) {
  const attendedDays = getTicketAttendedDays(t);
  const members = Array.isArray(t.members) ? t.members : [];
  const memberEmails = Array.isArray(t.memberEmails) ? t.memberEmails : [];
  const matchedPayment = (db?.payments || []).find((p) => p.ticketId === t.id);
  const paymentStatus =
    matchedPayment?.status || (t.status === 'confirmed' ? 'approved' : t.status || 'pending');
  return {
    type: 'registration',
    code: t.code,
    eventTitle: t.eventTitle,
    teamName: t.teamName,
    userName: t.userName,
    userEmail: t.userEmail,
    leaderPhone: t.leaderPhone || '',
    membersText: members.join(', '),
    memberEmailsText: memberEmails.join(', '),
    member1: members[0] || t.userName || '',
    member2: members[1] || '',
    member3: members[2] || '',
    member4: members[3] || '',
    member1Email: memberEmails[0] || t.userEmail || '',
    member2Email: memberEmails[1] || '',
    member3Email: memberEmails[2] || '',
    member4Email: memberEmails[3] || '',
    status: t.status,
    paymentStatus,
    day1CheckedIn: t.day1CheckedIn || t.checkedIn ? 'YES' : 'NO',
    day2CheckedIn: t.day2CheckedIn ? 'YES' : 'NO',
    day3CheckedIn: t.day3CheckedIn ? 'YES' : 'NO',
    daysAttended: attendedDays.length > 0 ? attendedDays.join(', ') : 'None',
    daysAttendedCount: attendedDays.length,
    assignedRoom: t.assignedRoom || '',
    seatNumber: t.seatNumber || '',
    tableNumber: t.seatNumber || '',
    bookedAt: formatIstTimestamp(t.bookedAt),
    createdAt: formatIstTimestamp(t.bookedAt),
    checkedInAt: t.checkedInAt ? formatIstTimestamp(t.checkedInAt) : '',
    checkedInBy: t.checkedInBy || '',
  };
}

function buildJurySheetPayload(ev, sub) {
  const roundObj = (ev?.rounds || []).find((r) => r.id === sub.roundId);
  return {
    type: 'jury_score',
    submissionId: sub.id,
    eventTitle: ev?.title || sub.eventId,
    roundId: sub.roundId || '',
    roundTitle: roundObj?.title || sub.roundId || '',
    teamName: sub.teamName,
    userName: sub.userName,
    score: sub.score ?? '',
    qualified: sub.qualified ? 'YES' : 'NO',
    innovation: sub.rubric?.innovation ?? '',
    technical: sub.rubric?.technical ?? '',
    design: sub.rubric?.design ?? '',
    presentation: sub.rubric?.presentation ?? '',
    feedback: sub.feedback || '',
    evaluatedBy: sub.evaluatedBy || '',
    evaluatedAt: formatIstTimestamp(sub.evaluatedAt || new Date().toISOString()),
    judgedAt: formatIstTimestamp(sub.evaluatedAt || new Date().toISOString()),
  };
}

const passDispatchInFlight = new Set();

function dispatchPassEmailIfNeeded(ev, ticket, db) {
  if (!ev || !ticket || ticket.passEmailSentAt || passDispatchInFlight.has(ticket.id)) return;
  passDispatchInFlight.add(ticket.id);
  sendIndividualPassesForTicket(ev, ticket)
    .then((resMail) => {
      if ((resMail?.sent || 0) > 0) {
        ticket.passEmailSentAt = new Date().toISOString();
        saveDb(db);
        persistToSupabase('tickets', 'upsert', ticket);
      }
    })
    .catch((err) => console.warn('[mailer] pass dispatch failed:', err.message))
    .finally(() => passDispatchInFlight.delete(ticket.id));
}

function getEventFee(ev, _visitorType) {
  const studentFee = Number(ev?.studentFee || 0);
  const outsiderFee = Number(ev?.outsiderFee || 0);
  // Treat all emails & participants identically (no BIET free bypass)
  return studentFee > 0 ? studentFee : outsiderFee;
}

function backfillMissingPayments(db) {
  if (!db || !Array.isArray(db.tickets)) return 0;
  if (!Array.isArray(db.payments)) db.payments = [];
  const existingTicketIds = new Set(db.payments.map((p) => p.ticketId));
  let added = 0;
  for (const t of db.tickets) {
    if (!t || t.status === 'cancelled' || existingTicketIds.has(t.id)) continue;
    const ev = (db.events || []).find((e) => e.id === t.eventId);
    const fee = getEventFee(ev, t.visitorType);
    if (fee <= 0) continue;
    const pay = {
      id: makeUniqueId('pay'),
      ticketId: t.id,
      eventId: t.eventId,
      eventTitle: t.eventTitle || ev?.title || 'INCEPTA',
      userId: t.userId,
      userName: t.userName,
      userEmail: t.userEmail,
      teamName: t.teamName,
      amount: fee,
      utrNumber: `UPI Note: ${t.teamName} (${t.code})`,
      status: t.status === 'confirmed' ? 'approved' : 'pending',
      submittedAt: t.bookedAt
        ? String(t.bookedAt).includes('T')
          ? t.bookedAt
          : `${t.bookedAt}T00:00:00.000Z`
        : new Date().toISOString(),
      ...(t.status === 'confirmed' ? { reviewedBy: 'System Sync', reviewedAt: new Date().toISOString() } : {}),
    };
    db.payments.push(pay);
    existingTicketIds.add(t.id);
    void persistToSupabaseAsync('tickets', 'upsert', t).then(() =>
      persistToSupabaseAsync('payments', 'upsert', pay)
    );
    added++;
  }
  if (added > 0) saveDb(db);
  return added;
}

function sanitizeEvent(ev, includeSecrets = false) {
  if (!ev || includeSecrets) return ev;
  const { googleSheetsWebhook: _, ...safe } = ev;
  if (Array.isArray(safe.rounds)) {
    safe.rounds = safe.rounds.map((r) => {
      if (!r || typeof r !== 'object') return r;
      const { quizQuestions: _q, quizAttempts: _a, ...publicRound } = r;
      return publicRound;
    });
  }
  return safe;
}

function findQuizEventAndRound(db, eventId, roundId) {
  const ev =
    (eventId && db.events.find((e) => e.id === eventId)) ||
    db.events.find((e) => e.id === 'evt-hackbiet') ||
    db.events[0];
  if (!ev) return { ev: null, round: null };
  if (!Array.isArray(ev.rounds)) ev.rounds = [];
  let round =
    (roundId && ev.rounds.find((r) => r.id === roundId)) ||
    (!roundId && ev.rounds.find((r) => r.id === 'r-incepta-2')) ||
    (!roundId && ev.rounds.find((r) => /quiz/i.test(r.title || ''))) ||
    (!roundId && (ev.rounds[1] || ev.rounds[0]));
  if (!round) {
    const isDemo = roundId === 'r-incepta-demo';
    round = {
      id: roundId || 'r-incepta-2',
      title: isDemo ? 'Demo Round: Practice & Anti-Cheat Test' : 'Round 2: C Programming Quiz',
      status: 'upcoming',
      durationMinutes: isDemo ? 10 : 45,
      quizQuestions: [],
      quizAttempts: [],
    };
    ev.rounds.push(round);
  }
  if (!Array.isArray(round.quizQuestions)) round.quizQuestions = [];
  if (!Array.isArray(round.quizAttempts)) round.quizAttempts = [];
  return { ev, round };
}

function seededIndices(length, seedStr) {
  const arr = Array.from({ length }, (_, i) => i);
  const hash = crypto.createHash('sha256').update(String(seedStr)).digest();
  for (let i = arr.length - 1; i > 0; i--) {
    const byte = hash[i % hash.length];
    const j = byte % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function getRoundRemainingSecNow(r) {
  if (!r) return 0;
  const full = Math.max(60, (Number(r.durationMinutes) || 30) * 60);
  if (r.status === 'ended') return 0;
  if (r.status === 'upcoming') {
    return typeof r.remainingSeconds === 'number' && r.remainingSeconds > 0 ? r.remainingSeconds : full;
  }
  const base = typeof r.remainingSeconds === 'number' && r.remainingSeconds >= 0 ? r.remainingSeconds : full;
  if (r.status === 'live' && r.startedAt) {
    const startMs = Date.parse(r.startedAt);
    if (Number.isFinite(startMs)) {
      const elapsed = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      return Math.max(0, base - elapsed);
    }
  }
  return base;
}

function buildClientQuizQuestions(questions, ticketId) {
  const qOrder = seededIndices(questions.length, `q:${ticketId}`);
  return qOrder.map((origIdx) => {
    const q = questions[origIdx];
    const optOrder = seededIndices(4, `opt:${ticketId}:${q.id}`);
    return {
      id: q.id,
      prompt: q.prompt,
      codeSnippet: q.codeSnippet || '',
      options: optOrder.map((oi) => q.options[oi]),
      points: Number(q.points) || 1,
    };
  });
}

function gradeAndFinalizeQuizAttempt(db, ev, round, attempt, { terminatedByViolation = false } = {}) {
  if (!attempt || attempt.status === 'submitted') return attempt;
  const questions = Array.isArray(round.quizQuestions) ? round.quizQuestions : [];
  let totalPossible = 0;
  let earned = 0;
  let correctCount = 0;

  for (const q of questions) {
    const pts = Math.max(1, Number(q.points) || 1);
    totalPossible += pts;
    const chosenShuffled = attempt.answers?.[q.id];
    if (typeof chosenShuffled === 'number' && chosenShuffled >= 0 && chosenShuffled < 4) {
      const optOrder = seededIndices(4, `opt:${attempt.ticketId}:${q.id}`);
      const origChosenIdx = optOrder[chosenShuffled];
      if (origChosenIdx === Number(q.correctIndex)) {
        earned += pts;
        correctCount += 1;
      }
    }
  }

  const maxScore = Math.max(1, Number(round.maxScore) || 100);
  const finalScore = totalPossible > 0 ? Math.round((earned / totalPossible) * maxScore) : 0;
  const nowIso = new Date().toISOString();

  attempt.status = 'submitted';
  attempt.submittedAt = nowIso;
  attempt.score = finalScore;
  attempt.correctCount = correctCount;
  attempt.totalQuestions = questions.length;
  attempt.terminatedByViolation = Boolean(terminatedByViolation);

  const ticket = db.tickets.find((t) => t.id === attempt.ticketId);
  if (!Array.isArray(db.submissions)) db.submissions = [];
  const existingSub = db.submissions.find(
    (s) =>
      s.eventId === ev.id &&
      s.roundId === round.id &&
      ((ticket?.userId && s.userId === ticket.userId) ||
        s.teamName.toLowerCase() === attempt.teamName.toLowerCase())
  );
  const summaryText = `Quiz Submitted (${correctCount}/${questions.length} correct)`;
  const feedbackText = `Auto-graded ${round.title} • Violations: ${attempt.violations || 0}${terminatedByViolation ? ' (Auto-submitted on 2nd violation)' : ''}`;

  if (existingSub) {
    existingSub.score = finalScore;
    existingSub.content = summaryText;
    existingSub.feedback = feedbackText;
    existingSub.evaluatedBy = 'Quiz Engine';
    existingSub.evaluatedAt = nowIso;
    persistToSupabase('submissions', 'upsert', existingSub);
  } else {
    const newSub = {
      id: makeUniqueId('sub'),
      eventId: ev.id,
      roundId: round.id,
      userId: ticket?.userId || attempt.userId || `team-${attempt.ticketId}`,
      userName: ticket?.userName || attempt.leaderName || attempt.teamName,
      teamName: attempt.teamName,
      content: summaryText,
      score: finalScore,
      qualified: false,
      feedback: feedbackText,
      evaluatedBy: 'Quiz Engine',
      evaluatedAt: nowIso,
      submittedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    db.submissions.unshift(newSub);
    persistToSupabase('submissions', 'insert', newSub);
  }
  return attempt;
}

function pickEventFields(body) {
  const clean = {};
  if (!body || typeof body !== 'object') return clean;
  for (const key of ALLOWED_EVENT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, key) && body[key] !== undefined) {
      if (key === 'googleSheetsWebhook') {
        const val = String(body[key] || '').trim();
        if (val && !isAllowedWebhookUrl(val)) {
          throw new Error('googleSheetsWebhook must be an HTTPS script.google.com URL');
        }
        clean[key] = val;
      } else {
        clean[key] = body[key];
      }
    }
  }
  return clean;
}

async function postToSheetsWebhook(sheetsHook, payload) {
  let r;
  try {
    r = await fetch(sheetsHook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sanitizeSheetPayload(payload)),
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
    });
    if (r.status >= 300 && r.status < 400) {
      const loc = r.headers.get('location') || '';
      if (!isAllowedWebhookUrl(loc)) {
        throw new Error('Blocked unsafe redirect from Sheets webhook');
      }
      r = await fetch(loc, {
        method: 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(15_000),
      });
    }
  } catch (fetchErr) {
    const detail = fetchErr?.cause?.code || fetchErr?.cause?.message || fetchErr.message;
    throw new Error(`Network/URL error (${detail})`);
  }
  const text = await r.text();
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {}
  if (!r.ok || (parsed && parsed.ok === false)) {
    throw new Error(parsed?.error || `Sheets webhook HTTP ${r.status}`);
  }
}

const DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbzvYX95ZPpaZ_3Nc-C__OleOQZjkF1KawbypLL66tU6sIfXsAAyCsk-U4csNHBWw51ajQ/exec';

function toIstDayNumber(isoOrDate) {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return 0;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  const [y, m, day] = parts.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, day) / 86_400_000);
}

function getEventFestDayNow(startIso) {
  if (!startIso) return 1;
  const diff = toIstDayNumber(new Date()) - toIstDayNumber(startIso);
  if (diff <= 0) return 1;
  if (diff === 1) return 2;
  return 3;
}

function getGoogleSheetsHooks(ev) {
  const clean = (raw) =>
    typeof raw === 'string' ? raw.trim().replace(/^["']|["']$/g, '').trim() : '';
  const primary = clean(
    ev?.googleSheetsWebhook ||
      process.env.GOOGLE_SHEETS_WEBHOOK_URL ||
      DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL
  );
  const secondary = clean(
    ev?.secondaryGoogleSheetsWebhook ||
      process.env.SECONDARY_GOOGLE_SHEETS_WEBHOOK_URL ||
      'https://script.google.com/macros/s/AKfycbxoYFZW2zsVLxDfZWZHvmKrgVVmj5s3YhjRJEhAO2IbU_s1EIhLibF3Yp8KTd4HM3qm/exec'
  );
  const hooks = [];
  if (isAllowedWebhookUrl(primary)) hooks.push(primary);
  if (isAllowedWebhookUrl(secondary) && secondary !== primary) hooks.push(secondary);
  return hooks;
}

function forwardToGoogleSheets(ev, payload) {
  const hooks = getGoogleSheetsHooks(ev);
  for (const hook of hooks) {
    postToSheetsWebhook(hook, payload).catch((err) =>
      console.warn('[sheets] webhook failed:', err.message)
    );
  }
}

/**
 * Push all users, registrations, and payments for an event to Google Sheets.
 */
async function syncEventToGoogleSheets(ev, db) {
  const hooks = getGoogleSheetsHooks(ev);
  if (hooks.length === 0) {
    throw new Error('Valid HTTPS Google Apps Script webhook URL is not configured');
  }
  const pushRow = (payload) => Promise.all(hooks.map((h) => postToSheetsWebhook(h, payload)));

  const evTickets = db.tickets.filter((t) => t.eventId === ev.id);
  const evPayments = (db.payments || []).filter((pay) => pay.eventId === ev.id);
  const evSubmissions = (db.submissions || []).filter((sub) => sub.eventId === ev.id);

  for (const u of db.users) {
    await pushRow({
      type: 'account_signup',
      provider: u.authProvider || 'email',
      userId: u.id,
      userName: u.name,
      userEmail: u.email,
      college: u.college || 'BIET',
      role: u.role,
      timestamp: formatIstTimestamp(u.createdAt),
    });
  }
  for (const t of evTickets) {
    await pushRow(buildTicketSheetPayload(t, db));
  }
  for (const pay of evPayments) {
    await pushRow({
      type: 'payment',
      paymentId: pay.id,
      ticketId: pay.ticketId,
      eventTitle: pay.eventTitle,
      teamName: pay.teamName,
      userName: pay.userName,
      userEmail: pay.userEmail,
      amount: pay.amount,
      utrNumber: pay.utrNumber,
      status: pay.status,
      submittedAt: formatIstTimestamp(pay.submittedAt),
      reviewedBy: pay.reviewedBy || '',
      reviewedAt: pay.reviewedAt ? formatIstTimestamp(pay.reviewedAt) : '',
      verifiedAt: pay.reviewedAt ? formatIstTimestamp(pay.reviewedAt) : '',
    });
  }
  for (const sub of evSubmissions) {
    await pushRow(buildJurySheetPayload(ev, sub));
  }

  return {
    ok: true,
    users: db.users.length,
    tickets: evTickets.length,
    payments: evPayments.length,
    juryScores: evSubmissions.length,
  };
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    let bytes = 0;
    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes > 10 * 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      body += chunk;
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

const BULK_MAIL_PASSWORD_HASH =
  process.env.BULK_MAIL_PASSWORD_HASH ||
  'cf80beb390f031c361d861821ccd80ee:73575bc9aa26287c6cd8f94fd69bb5f3d9a06f2ee6dc89fa929112a87564eb8a05156e7ad2d9f66e21e0aa125f2359c812bf8f2d7bb5766f08d766770e7cbc23';

function isAllowedOrigin(origin) {
  if (!origin) return false;
  const configured = ALLOWED_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean);
  if (configured.includes(origin)) return true;
  if (
    origin === 'https://incepta.vyoma.cc.cd' ||
    origin === 'https://vyoma-incepta.vercel.app' ||
    origin === 'https://vyoma-incepta.onrender.com'
  ) {
    return true;
  }
  if (/^https?:\/\/[a-z0-9-]+\.(ngrok-free\.dev|ngrok\.app|ngrok\.io)$/i.test(origin)) return true;
  return /^http:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}):5173$/.test(origin);
}

function send(res, status, data, cacheOpts = null) {
  const durationMs = res.reqStart ? (performance.now() - res.reqStart).toFixed(2) : '0.00';
  const bodyStr = JSON.stringify(data);
  const bodyBuf = Buffer.from(bodyStr, 'utf8');
  const isGet200 = status === 200 && res.req?.method === 'GET';
  const etag = isGet200 ? `"${crypto.createHash('sha1').update(bodyBuf).digest('hex').slice(0, 16)}"` : null;
  const cacheControl = cacheOpts?.swr
    ? 'public, max-age=15, stale-while-revalidate=60'
    : 'no-store';
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': cacheControl,
    'Access-Control-Allow-Origin': res.reqOrigin || ALLOWED_ORIGIN,
    Vary: 'Origin, Accept-Encoding',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    'X-Response-Time': `${durationMs}ms`,
  };
  if (etag) {
    headers.ETag = etag;
    if (res.req?.headers?.['if-none-match'] === etag) {
      res.writeHead(304, headers);
      return res.end();
    }
  }
  const acceptEnc = String(res.req?.headers?.['accept-encoding'] || '');
  if (bodyBuf.length >= 1024 && acceptEnc.includes('br')) {
    headers['Content-Encoding'] = 'br';
    res.writeHead(status, headers);
    return res.end(zlib.brotliCompressSync(bodyBuf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } }));
  }
  res.writeHead(status, headers);
  return res.end(bodyBuf);
}

function redirect(res, location) {
  res.writeHead(302, {
    Location: location,
    'Cache-Control': 'no-cache, no-store',
  });
  res.end();
}

function getBaseUrl(req) {
  if (process.env.OAUTH_REDIRECT_BASE) {
    return process.env.OAUTH_REDIRECT_BASE.replace(/\/+$/, '');
  }
  const proto = req.headers['x-forwarded-proto'] || (req.socket.encrypted ? 'https' : 'http');
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

const oauthStateStore = new Map();

function pruneOauthStates() {
  const cutoff = Date.now() - 10 * 60 * 1000;
  for (const [st, info] of oauthStateStore.entries()) {
    if (info.createdAt < cutoff) oauthStateStore.delete(st);
  }
}

function getSafeNextPath(raw) {
  const val = String(raw || '').trim();
  if (val === '/register') return '/register';
  return '/login';
}

function handleOAuthSuccess(res, baseUrl, { email, name, provider, nextPath }) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const db = loadDb();
  let user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
  const nowIso = new Date().toISOString();

  if (!user) {
    user = {
      id: `u-${Date.now()}`,
      name: name || cleanEmail.split('@')[0],
      email: cleanEmail,
      college: 'Participant',
      role: 'participant',
      authProvider: provider,
      createdAt: nowIso,
      lastLoginAt: nowIso,
    };
    db.users.push(user);
    saveDb(db);
    persistToSupabase('users', 'insert', user);
  } else {
    const isPrivileged = [
      'superadmin',
      'admin',
      'organizer',
      'treasurer',
      'judge',
      'supervisor',
      'volunteer',
    ].includes(user.role);
    if (isPrivileged && user.authProvider !== provider) {
      return redirect(
        res,
        `${baseUrl}/login?oauth_error=Privileged+account+must+sign+in+with+original+provider`
      );
    }
    user.authProvider = provider;
    user.lastLoginAt = nowIso;
    saveDb(db);
    persistToSupabase('users', 'upsert', user);
  }

  const mainEv = db.events.find((e) => e.id === 'evt-hackbiet') ?? db.events[0];
  forwardToGoogleSheets(mainEv, {
    type: 'oauth_login',
    provider,
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    college: user.college,
    role: user.role,
    timestamp: nowIso,
  });

  const tok = signToken({ id: user.id, role: user.role });
  const targetPath = getSafeNextPath(nextPath);
  return redirect(res, `${baseUrl}${targetPath}?oauth_token=${encodeURIComponent(tok)}`);
}

const server = http.createServer(async (req, res) => {
  res.reqStart = performance.now();
  const origin = req.headers.origin;
  res.reqOrigin = isAllowedOrigin(origin) ? origin : ALLOWED_ORIGIN;
  if (req.method === 'OPTIONS') return send(res, 204, {});

  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  const p = url.pathname;
  const db = loadDb();

  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  const session = verifyToken(token);
  const authUser = session ? db.users.find((u) => u.id === session.id) : null;

  const isPaymentApprover =
    authUser && ['treasurer', 'superadmin'].includes(authUser.role);
  const isPaymentViewer =
    authUser && ['treasurer', 'admin', 'superadmin'].includes(authUser.role);
  const isOrganizerPlus =
    authUser && ['organizer', 'admin', 'superadmin'].includes(authUser.role);
  const isJudgePlus =
    authUser && ['judge', 'admin', 'superadmin'].includes(authUser.role);
  const isCertificateIssuerPlus =
    authUser && ['certificate_issuer', 'superadmin'].includes(authUser.role);
  const isStaffPlus =
    authUser && ['volunteer', 'supervisor', 'judge', 'certificate_issuer', 'organizer', 'admin', 'superadmin'].includes(authUser.role);
  const isAdminPlus =
    authUser && ['admin', 'superadmin'].includes(authUser.role);
  const isSuperAdmin = authUser?.role === 'superadmin';

  // Hardcoded Admin Lock: no DB record may be rewritten/modified/deleted without Superadmin + Admin Lock password
  const checkAdminLockPassword = (password) => {
    if (!isSuperAdmin) {
      return { status: 403, error: 'Admin Lock: Superadmin approval with password required to modify DB.' };
    }
    if (isRateLimited(`passkey:${authUser.id}`, 10, 60_000)) {
      return { status: 429, error: 'Too many Admin Lock password attempts. Please wait a minute.' };
    }
    const rawPass = String(password || '');
    const valid = Boolean(rawPass && verifyPassword(rawPass, BULK_MAIL_PASSWORD_HASH));
    if (!valid) {
      return { status: 403, error: 'Admin Lock: Invalid Superadmin / DB reset password. Modification blocked.' };
    }
    return null;
  };

  const clientIp = getClientIp(req);

  try {
    if (
      authUser?.role === 'admin' &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
      !p.startsWith('/api/auth/')
    ) {
      return send(res, 403, { error: 'Admin role is view-only. Superadmin approval required to modify data.' });
    }
    // --- Google OAuth ---
    if (req.method === 'GET' && p === '/api/auth/oauth/google') {
      const state = crypto.randomBytes(24).toString('hex');
      pruneOauthStates();
      oauthStateStore.set(state, {
        provider: 'google',
        nextPath: getSafeNextPath(url.searchParams.get('next')),
        createdAt: Date.now(),
      });
      const baseUrl = getBaseUrl(req);
      const redirectUri = `${baseUrl}/api/auth/oauth/google/callback`;
      const params = new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID || '',
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        prompt: 'select_account',
        access_type: 'online',
      });
      return redirect(res, `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
    }

    if (req.method === 'GET' && p === '/api/auth/oauth/google/callback') {
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const errParam = url.searchParams.get('error');
      const baseUrl = getBaseUrl(req);

      if (errParam) {
        return redirect(res, `${baseUrl}/login?oauth_error=${encodeURIComponent(errParam)}`);
      }
      const stateInfo = oauthStateStore.get(state);
      if (!state || !stateInfo || stateInfo.provider !== 'google') {
        return redirect(res, `${baseUrl}/login?oauth_error=Invalid+or+expired+OAuth+state`);
      }
      oauthStateStore.delete(state);

      try {
        const redirectUri = `${baseUrl}/api/auth/oauth/google/callback`;
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code: String(code || ''),
            client_id: process.env.GOOGLE_CLIENT_ID || '',
            client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
            redirect_uri: redirectUri,
            grant_type: 'authorization_code',
          }),
        });
        const tokenData = await tokenRes.json();
        if (!tokenRes.ok || !tokenData.access_token) {
          return redirect(
            res,
            `${baseUrl}/login?oauth_error=${encodeURIComponent(
              tokenData.error_description || 'Failed to exchange Google token'
            )}`
          );
        }

        const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        const profile = await userRes.json();
        if (!userRes.ok || !profile.email || profile.email_verified !== true) {
          return redirect(res, `${baseUrl}/login?oauth_error=Google+email+must+be+verified`);
        }

        return handleOAuthSuccess(res, baseUrl, {
          email: profile.email,
          name: profile.name || profile.given_name,
          provider: 'google',
          nextPath: stateInfo.nextPath,
        });
      } catch (err) {
        return redirect(
          res,
          `${baseUrl}/login?oauth_error=${encodeURIComponent(
            err instanceof Error ? err.message : 'Google authentication failed'
          )}`
        );
      }
    }

    // --- GitHub OAuth ---
    if (req.method === 'GET' && p === '/api/auth/oauth/github') {
      const state = crypto.randomBytes(24).toString('hex');
      pruneOauthStates();
      oauthStateStore.set(state, {
        provider: 'github',
        nextPath: getSafeNextPath(url.searchParams.get('next')),
        createdAt: Date.now(),
      });
      const baseUrl = getBaseUrl(req);
      const redirectUri = `${baseUrl}/api/auth/oauth/github/callback`;
      const params = new URLSearchParams({
        client_id: process.env.GITHUB_CLIENT_ID || '',
        redirect_uri: redirectUri,
        scope: 'read:user user:email',
        state,
      });
      return redirect(res, `https://github.com/login/oauth/authorize?${params.toString()}`);
    }

    if (req.method === 'GET' && p === '/api/auth/oauth/github/callback') {
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const errParam = url.searchParams.get('error');
      const baseUrl = getBaseUrl(req);

      if (errParam) {
        return redirect(res, `${baseUrl}/login?oauth_error=${encodeURIComponent(errParam)}`);
      }
      const stateInfo = oauthStateStore.get(state);
      if (!state || !stateInfo || stateInfo.provider !== 'github') {
        return redirect(res, `${baseUrl}/login?oauth_error=Invalid+or+expired+OAuth+state`);
      }
      oauthStateStore.delete(state);

      try {
        const redirectUri = `${baseUrl}/api/auth/oauth/github/callback`;
        const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            client_id: process.env.GITHUB_CLIENT_ID || '',
            client_secret: process.env.GITHUB_CLIENT_SECRET || '',
            code: String(code || ''),
            redirect_uri: redirectUri,
          }),
        });
        const tokenData = await tokenRes.json();
        if (!tokenRes.ok || !tokenData.access_token) {
          return redirect(
            res,
            `${baseUrl}/login?oauth_error=${encodeURIComponent(
              tokenData.error_description || 'Failed to exchange GitHub token'
            )}`
          );
        }

        const userRes = await fetch('https://api.github.com/user', {
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            'User-Agent': 'BIET-Events-App',
          },
        });
        const ghUser = await userRes.json();
        let email = null;

        const emailsRes = await fetch('https://api.github.com/user/emails', {
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            'User-Agent': 'BIET-Events-App',
          },
        });
        if (emailsRes.ok) {
          const list = await emailsRes.json();
          const primary =
            list.find((e) => e.primary && e.verified) || list.find((e) => e.verified);
          if (primary) email = primary.email;
        }

        if (!email) {
          return redirect(
            res,
            `${baseUrl}/login?oauth_error=No+verified+email+found+on+GitHub+account`
          );
        }

        return handleOAuthSuccess(res, baseUrl, {
          email,
          name: ghUser.name || ghUser.login,
          provider: 'github',
          nextPath: stateInfo.nextPath,
        });
      } catch (err) {
        return redirect(
          res,
          `${baseUrl}/login?oauth_error=${encodeURIComponent(
            err instanceof Error ? err.message : 'GitHub authentication failed'
          )}`
        );
      }
    }

    // --- LinkedIn OAuth ---
    if (req.method === 'GET' && p === '/api/auth/oauth/linkedin') {
      const state = crypto.randomBytes(24).toString('hex');
      pruneOauthStates();
      oauthStateStore.set(state, {
        provider: 'linkedin',
        nextPath: getSafeNextPath(url.searchParams.get('next')),
        createdAt: Date.now(),
      });
      const baseUrl = getBaseUrl(req);
      const redirectUri = `${baseUrl}/api/auth/oauth/linkedin/callback`;
      const params = new URLSearchParams({
        response_type: 'code',
        client_id: process.env.LINKEDIN_CLIENT_ID || '',
        redirect_uri: redirectUri,
        state,
        scope: 'openid profile email',
      });
      return redirect(res, `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`);
    }

    if (req.method === 'GET' && p === '/api/auth/oauth/linkedin/callback') {
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state');
      const errParam = url.searchParams.get('error');
      const baseUrl = getBaseUrl(req);

      if (errParam) {
        return redirect(res, `${baseUrl}/login?oauth_error=${encodeURIComponent(errParam)}`);
      }
      const stateInfo = oauthStateStore.get(state);
      if (!state || !stateInfo || stateInfo.provider !== 'linkedin') {
        return redirect(res, `${baseUrl}/login?oauth_error=Invalid+or+expired+OAuth+state`);
      }
      oauthStateStore.delete(state);

      try {
        const redirectUri = `${baseUrl}/api/auth/oauth/linkedin/callback`;
        const tokenRes = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'authorization_code',
            code: String(code || ''),
            redirect_uri: redirectUri,
            client_id: process.env.LINKEDIN_CLIENT_ID || '',
            client_secret: process.env.LINKEDIN_CLIENT_SECRET || '',
          }).toString(),
        });
        const tokenData = await tokenRes.json();
        if (!tokenRes.ok || !tokenData.access_token) {
          return redirect(
            res,
            `${baseUrl}/login?oauth_error=${encodeURIComponent(
              tokenData.error_description || 'Failed to exchange LinkedIn token'
            )}`
          );
        }

        const userRes = await fetch('https://api.linkedin.com/v2/userinfo', {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        const liUser = await userRes.json();
        if (!userRes.ok || !liUser.email || liUser.email_verified === false) {
          return redirect(res, `${baseUrl}/login?oauth_error=Failed+to+fetch+verified+LinkedIn+profile`);
        }

        return handleOAuthSuccess(res, baseUrl, {
          email: liUser.email,
          name: liUser.name || `${liUser.given_name || ''} ${liUser.family_name || ''}`.trim(),
          provider: 'linkedin',
          nextPath: stateInfo.nextPath,
        });
      } catch (err) {
        return redirect(
          res,
          `${baseUrl}/login?oauth_error=${encodeURIComponent(
            err instanceof Error ? err.message : 'LinkedIn authentication failed'
          )}`
        );
      }
    }

    // AUTH
    if (req.method === 'POST' && p === '/api/auth/login') {
      const { email, password } = await readJson(req);
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (
        isRateLimited(`login:${clientIp}:${cleanEmail}`, 10, 60_000) ||
        isRateLimited(`login-ip:${clientIp}`, 200, 60_000)
      ) {
        return send(res, 429, { error: 'Too many login attempts. Please wait a minute.' });
      }
      const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (!user || !verifyPassword(String(password || ''), user.passwordHash)) {
        return send(res, 401, { error: 'Invalid email or password' });
      }
      const tok = signToken({ id: user.id, role: user.role });
      return send(res, 200, { user: sanitizeUser(user), token: tok });
    }

    if (req.method === 'POST' && p === '/api/auth/reset-password') {
      const { email, otp, newPassword } = await readJson(req);
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (
        isRateLimited(`reset:${cleanEmail}`, 6, 60_000) ||
        isRateLimited(`reset-ip:${clientIp}`, 60, 60_000)
      ) {
        return send(res, 429, { error: 'Too many password reset attempts. Please wait a minute.' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return send(res, 400, { error: 'Valid email address is required' });
      }
      if (String(newPassword || '').length < 8 || String(newPassword || '').length > 128) {
        return send(res, 400, { error: 'New password must be between 8 and 128 characters' });
      }
      const rec = otpStore.get(cleanEmail);
      if (!rec || Date.now() > rec.expiresAt) {
        return send(res, 400, { error: 'OTP expired or not requested. Click Send OTP first.' });
      }
      if (rec.attempts >= 5) {
        otpStore.delete(cleanEmail);
        return send(res, 429, { error: 'Too many wrong OTP attempts. Request a new code.' });
      }
      const expected = Buffer.from(rec.otpHash, 'hex');
      const actual = Buffer.from(hashOtp(cleanEmail, String(otp || '').trim()), 'hex');
      if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
        rec.attempts += 1;
        return send(res, 400, { error: 'Invalid OTP code' });
      }
      const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (!user) {
        return send(res, 404, { error: 'No account found with that email' });
      }
      otpStore.delete(cleanEmail);
      user.passwordHash = hashPassword(String(newPassword));
      user.updatedAt = new Date().toISOString();
      saveDb(db);
      persistToSupabase('users', 'upsert', user);
      return send(res, 200, { ok: true });
    }

    if (req.method === 'POST' && p === '/api/auth/send-otp') {
      const { email, purpose } = await readJson(req);
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (
        isRateLimited(`otp:${clientIp}:${cleanEmail}`, 5, 60_000) ||
        isRateLimited(`otp-ip:${clientIp}`, 200, 60_000)
      ) {
        return send(res, 429, { error: 'Too many OTP requests. Please wait a minute.' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return send(res, 400, { error: 'Valid email address is required' });
      }
      const existingUser = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
      if (purpose !== 'reset') {
        return send(res, 400, { error: 'OTP is only used for password resets; signups do not require OTP.' });
      }
      if (!existingUser) {
        return send(res, 404, { error: 'No account found with that email address' });
      }
      const otp = crypto.randomInt(100000, 1000000).toString();
      otpStore.set(cleanEmail, {
        otpHash: hashOtp(cleanEmail, otp),
        expiresAt: Date.now() + 10 * 60_000,
        attempts: 0,
        verified: false,
        verifiedUntil: 0,
      });

      const mailRes = await sendOtpEmail(cleanEmail, otp);
      if (mailRes.ok) {
        return send(res, 200, { ok: true, emailed: true });
      }

      console.log(`[otp] ${cleanEmail} -> ${otp}`);
      return send(res, 200, {
        ok: true,
        emailed: false,
        ...(process.env.NODE_ENV !== 'production' ? { devOtp: otp } : {}),
      });
    }

    if (req.method === 'POST' && p === '/api/auth/verify-otp') {
      const { email, otp } = await readJson(req);
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (
        isRateLimited(`otp-verify:${clientIp}:${cleanEmail}`, 10, 60_000) ||
        isRateLimited(`otp-verify-ip:${clientIp}`, 200, 60_000)
      ) {
        return send(res, 429, { error: 'Too many verification attempts. Please wait.' });
      }
      const rec = otpStore.get(cleanEmail);
      if (!rec || Date.now() > rec.expiresAt) {
        return send(res, 400, { error: 'OTP expired or not requested' });
      }
      if (rec.attempts >= 5) {
        otpStore.delete(cleanEmail);
        return send(res, 429, { error: 'Too many wrong OTP attempts. Request a new code.' });
      }
      const expected = Buffer.from(rec.otpHash, 'hex');
      const actual = Buffer.from(hashOtp(cleanEmail, String(otp || '').trim()), 'hex');
      if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
        rec.attempts += 1;
        return send(res, 400, { error: 'Invalid OTP code' });
      }
      rec.verified = true;
      rec.verifiedUntil = Date.now() + 15 * 60_000;
      return send(res, 200, { ok: true, verified: true });
    }

    if (req.method === 'POST' && p === '/api/auth/signup') {
      const { name, email, password, college } = await readJson(req);
      if (!name || !email || !password) {
        return send(res, 400, { error: 'Name, email, and password are required' });
      }
      if (String(password).length < 8 || String(password).length > 128) {
        return send(res, 400, { error: 'Password must be between 8 and 128 characters' });
      }
      const cleanEmail = String(email).trim().toLowerCase();
      if (
        isRateLimited(`signup:${clientIp}:${cleanEmail}`, 8, 60_000) ||
        isRateLimited(`signup-ip:${clientIp}`, 200, 60_000)
      ) {
        return send(res, 429, { error: 'Too many signup attempts. Please wait a minute.' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return send(res, 400, { error: 'Valid email address is required' });
      }
      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return send(res, 409, { error: 'Email already registered' });
      }
      const newUser = {
        id: makeUniqueId('u'),
        name: String(name).trim(),
        email: cleanEmail,
        college: String(college || 'Not specified').trim(),
        role: 'participant',
        authProvider: 'email',
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };
      db.users.push(newUser);
      saveDb(db);
      persistToSupabase('users', 'insert', newUser);
      const mainEv = db.events.find((e) => e.id === 'evt-hackbiet') ?? db.events[0];
      forwardToGoogleSheets(mainEv, {
        type: 'account_signup',
        provider: 'email',
        userId: newUser.id,
        userName: newUser.name,
        userEmail: newUser.email,
        college: newUser.college,
        role: newUser.role,
        timestamp: newUser.createdAt,
      });
      const tok = signToken({ id: newUser.id, role: newUser.role });
      return send(res, 201, { user: sanitizeUser(newUser), token: tok });
    }

    if (req.method === 'POST' && p === '/api/auth/register-leader') {
      const { name, email, password, college } = await readJson(req);
      const cleanName = String(name || '').trim();
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (
        isRateLimited(`reg-leader:${clientIp}:${cleanEmail}`, 8, 60_000) ||
        isRateLimited(`reg-leader-ip:${clientIp}`, 200, 60_000)
      ) {
        return send(res, 429, { error: 'Too many registration attempts. Please wait a minute.' });
      }
      if (!cleanName) {
        return send(res, 400, { error: 'Leader name is required' });
      }
      const emailDomainErr = validateEmailDomain(cleanEmail);
      if (emailDomainErr) {
        return send(res, 400, { error: emailDomainErr });
      }
      if (String(password || '').length < 8 || String(password || '').length > 128) {
        return send(res, 400, { error: 'Password must be between 8 and 128 characters' });
      }
      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return send(res, 409, { error: 'An account with this email already exists. Please sign in first.' });
      }
      const newUser = {
        id: makeUniqueId('u'),
        name: cleanName,
        email: cleanEmail,
        college: String(college || 'Participant').trim(),
        role: 'participant',
        authProvider: 'email',
        passwordHash: hashPassword(String(password)),
        createdAt: new Date().toISOString(),
      };
      db.users.push(newUser);
      saveDb(db);
      persistToSupabase('users', 'insert', newUser);
      const mainEv = db.events.find((e) => e.id === 'evt-hackbiet') ?? db.events[0];
      forwardToGoogleSheets(mainEv, {
        type: 'account_signup',
        provider: 'registration',
        userId: newUser.id,
        userName: newUser.name,
        userEmail: newUser.email,
        college: newUser.college,
        role: newUser.role,
        timestamp: newUser.createdAt,
      });
      const tok = signToken({ id: newUser.id, role: newUser.role });
      return send(res, 201, { user: sanitizeUser(newUser), token: tok });
    }

    if (req.method === 'POST' && p === '/api/auth/set-password') {
      if (!authUser) return send(res, 401, { error: 'Unauthorized' });
      const { currentPassword, password } = await readJson(req);
      if (authUser.passwordHash) {
        if (!currentPassword || !verifyPassword(String(currentPassword), authUser.passwordHash)) {
          return send(res, 401, { error: 'Current password is incorrect' });
        }
      }
      if (String(password || '').length < 8 || String(password || '').length > 128) {
        return send(res, 400, { error: 'New password must be between 8 and 128 characters' });
      }
      authUser.passwordHash = hashPassword(String(password));
      saveDb(db);
      persistToSupabase('users', 'upsert', authUser);
      return send(res, 200, { ok: true, user: sanitizeUser(authUser) });
    }

    if (req.method === 'POST' && p === '/api/auth/logout') {
      if (session?.jti) {
        revokedTokens.add(session.jti);
      }
      return send(res, 200, { ok: true });
    }

    if (req.method === 'GET' && p === '/api/auth/me') {
      if (!authUser) return send(res, 401, { error: 'Unauthorized' });
      return send(res, 200, { user: sanitizeUser(authUser) });
    }

    // HEALTH CHECK (for uptime monitors & Render keep-alive)
    if (req.method === 'GET' && (p === '/api/health' || p === '/health')) {
      return send(res, 200, { ok: true, events: db.events.length, users: db.users.length });
    }

    // BOOTSTRAP
    if (req.method === 'GET' && p === '/api/bootstrap') {
      let scopedTickets = [];
      let scopedSubmissions = [];
      let scopedPayments = [];
      if (isStaffPlus || isPaymentViewer) {
        if (isPaymentViewer) backfillMissingPayments(db);
        scopedTickets = db.tickets;
        scopedSubmissions = db.submissions;
        scopedPayments = isPaymentViewer ? db.payments || [] : [];
      } else if (authUser) {
        scopedTickets = db.tickets.filter(
          (t) =>
            t.userId === authUser.id ||
            (t.userEmail && t.userEmail.toLowerCase() === authUser.email.toLowerCase()) ||
            (Array.isArray(t.memberEmails) &&
              t.memberEmails.some((em) => String(em || '').toLowerCase() === authUser.email.toLowerCase()))
        );
        scopedSubmissions = db.submissions.filter((s) => s.userId === authUser.id);
        scopedPayments = (db.payments || []).filter(
          (pay) =>
            pay.userId === authUser.id ||
            (pay.userEmail && pay.userEmail.toLowerCase() === authUser.email.toLowerCase())
        );
      }
      return send(res, 200, {
        user: authUser ? sanitizeUser(authUser) : null,
        events: db.events.map((ev) => sanitizeEvent(ev, isOrganizerPlus)),
        tickets: scopedTickets,
        submissions: scopedSubmissions,
        payments: scopedPayments,
      });
    }

    if (req.method === 'POST' && p === '/api/volunteer-certificate-intake') {
      const body = await readJson(req);
      const name = String(body?.name || '').trim();
      const email = String(body?.email || '').trim().toLowerCase();
      const phone = String(body?.phone || '').trim();
      const usn = String(body?.usn || '').trim().toUpperCase();
      const department = String(body?.department || '').trim();
      const role = 'volunteer';

      if (!name || name.length < 2 || name.length > 100) {
        return send(res, 400, { error: 'Valid full name (2–100 chars) is required' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return send(res, 400, { error: 'Valid email address is required' });
      }
      if (!phone || phone.length < 7 || phone.length > 20) {
        return send(res, 400, { error: 'Valid phone number is required' });
      }

      if (!Array.isArray(db.volunteerCertificateIntake)) {
        db.volunteerCertificateIntake = [];
      }
      const existingIdx = db.volunteerCertificateIntake.findIndex(
        (item) => String(item.email || '').toLowerCase() === email
      );
      const entry = {
        id: existingIdx >= 0 ? db.volunteerCertificateIntake[existingIdx].id : `vci-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name,
        email,
        phone,
        usn,
        department,
        role,
        submittedAt: new Date().toISOString(),
      };
      if (existingIdx >= 0) {
        db.volunteerCertificateIntake[existingIdx] = entry;
      } else {
        db.volunteerCertificateIntake.push(entry);
      }
      await saveDb();
      const mainEv = db.events?.[0] || {};
      forwardToGoogleSheets(mainEv, {
        type: 'volunteer_data',
        ...entry,
      });
      return send(res, 200, { ok: true });
    }

    if (req.method === 'POST' && p === '/api/volunteer-certificate-intake/list') {
      const body = await readJson(req);
      if (!isSuperAdmin) return send(res, 403, { error: 'Superadmin access required' });
      const lockFail = checkAdminLockPassword(body?.bulkPassword);
      if (lockFail) return send(res, lockFail.status, { error: lockFail.error });
      return send(res, 200, { entries: db.volunteerCertificateIntake || [] });
    }

    if (req.method === 'GET' && p.startsWith('/api/feedback/lookup/')) {
      const code = decodeURIComponent(p.slice('/api/feedback/lookup/'.length)).trim().toUpperCase();
      if (!code || code.length < 3) {
        return send(res, 400, { error: 'Valid Team ID / Pass Code is required' });
      }
      const ticket = (db.tickets || []).find((t) => String(t.code || '').trim().toUpperCase() === code);
      if (!ticket) {
        return send(res, 404, { error: 'Team ID not found' });
      }
      const alreadySubmitted = (db.feedbacks || []).some(
        (f) => !String(f.id || '').startsWith('vfb-') && String(f.teamCode || '').trim().toUpperCase() === code
      );
      return send(res, 200, { ok: true, teamCode: ticket.code, teamName: ticket.teamName || '', alreadySubmitted });
    }

    if (req.method === 'POST' && p === '/api/feedback') {
      const body = await readJson(req);
      const teamCode = String(body?.teamCode || '').trim().toUpperCase();
      const ticket = (db.tickets || []).find((t) => String(t.code || '').trim().toUpperCase() === teamCode);
      if (!ticket) {
        return send(res, 404, { error: 'Invalid Team ID / Pass Code' });
      }
      const teamName = String(ticket.teamName || body?.teamName || '').trim();
      const rawSections = body?.sections && typeof body.sections === 'object' ? body.sections : null;

      if (!teamCode || !teamName) {
        return send(res, 400, { error: 'Valid Team ID and Team Name are required' });
      }
      if (!rawSections) {
        return send(res, 400, { error: 'All feedback sections are required' });
      }

      const cleanSection = (s) => ({
        rating: Math.min(5, Math.max(1, Number(s?.rating) || 5)),
        comments: String(s?.comments || '').trim().slice(0, 1500),
      });
      const sections = {
        round1: cleanSection(rawSections.round1),
        round2: cleanSection(rawSections.round2),
        round3: cleanSection(rawSections.round3),
        volunteering: cleanSection(rawSections.volunteering),
        organizing: cleanSection(rawSections.organizing),
      };
      if (Object.values(sections).some((s) => !s.comments)) {
        return send(res, 400, { error: 'Please fill in written feedback for every section' });
      }

      if (!Array.isArray(db.feedbacks)) db.feedbacks = [];
      if (db.feedbacks.some((f) => !String(f.id || '').startsWith('vfb-') && String(f.teamCode || '').trim().toUpperCase() === teamCode)) {
        return send(res, 409, { error: 'Feedback has already been submitted for this team.' });
      }
      const entry = {
        id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        teamCode,
        teamName,
        sections,
        submittedAt: new Date().toISOString(),
      };
      db.feedbacks.push(entry);
      await saveDb();
      persistToSupabase('feedbacks', 'upsert', entry);
      const mainEv = db.events?.[0] || {};
      forwardToGoogleSheets(mainEv, { type: 'feedback', ...entry });
      return send(res, 200, { ok: true });
    }

    if (req.method === 'POST' && p === '/api/volunteer-feedback') {
      const body = await readJson(req);
      const name = String(body?.name || '').trim();
      const usn = String(body?.usn || '').trim().toUpperCase();
      const certId = String(body?.certId || '').trim();
      const email = String(body?.email || '').trim().toLowerCase();
      const rating = Math.max(0, Math.min(5, Number(body?.rating || 0)));
      const comments = String(body?.comments || '').trim();
      if (name.length < 2) return send(res, 400, { error: 'Valid Volunteer Certificate ID is required.' });
      if (rating < 1) return send(res, 400, { error: 'Please select a star rating.' });
      if (!comments) return send(res, 400, { error: 'Feedback comments are required.' });
      if (!Array.isArray(db.feedbacks)) db.feedbacks = [];
      const alreadyVolFb = db.feedbacks.some(
        (f) =>
          String(f.id || '').startsWith('vfb-') &&
          ((certId && f.sections?.volunteer?.certId === certId) ||
            (usn && String(f.teamCode || '').trim().toUpperCase() === usn))
      );
      if (alreadyVolFb) {
        return send(res, 409, { error: 'Feedback has already been submitted for this volunteer.' });
      }
      const entry = {
        id: `vfb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        teamCode: usn || certId || 'VOLUNTEER',
        teamName: `${name} (Volunteer)`,
        sections: {
          volunteer: { rating, comments, certId, ...(email ? { email } : {}) },
        },
        submittedAt: new Date().toISOString(),
      };
      db.feedbacks.push(entry);
      await saveDb();
      persistToSupabase('feedbacks', 'upsert', entry);
      const mainEv = db.events?.[0] || {};
      forwardToGoogleSheets(mainEv, { type: 'volunteer_feedback', name, usn, email, rating, comments, submittedAt: entry.submittedAt });
      return send(res, 200, { ok: true });
    }

    if (req.method === 'GET' && p === '/api/feedback') {
      if (!isOrganizerPlus) return send(res, 403, { error: 'Organizer or Admin access required' });
      return send(res, 200, { feedbacks: db.feedbacks || [] });
    }

    if (req.method === 'DELETE' && p.startsWith('/api/feedback/')) {
      if (!isSuperAdmin) return send(res, 403, { error: 'Superadmin access required' });
      const body = await readJson(req).catch(() => ({}));
      const lockFail = checkAdminLockPassword(body?.password);
      if (lockFail) return send(res, lockFail.status, { error: lockFail.error });
      const id = decodeURIComponent(p.slice('/api/feedback/'.length)).trim();
      const idx = (db.feedbacks || []).findIndex((f) => f.id === id);
      if (idx === -1) return send(res, 404, { error: 'Feedback not found' });
      db.feedbacks.splice(idx, 1);
      await saveDb(db);
      persistToSupabase('feedbacks', 'delete', null, id);
      return send(res, 200, { ok: true });
    }

    if (req.method === 'GET' && p === '/api/certificates/volunteer-intake') {
      if (!isCertificateIssuerPlus) return send(res, 403, { error: 'Certificate Issuer or Superadmin access required' });
      const mainEv = db.events.find((e) => e.id === 'evt-hackbiet') ?? db.events[0];
      const hostRound = mainEv?.rounds?.[0];
      const selfRegs = [
        ...(Array.isArray(hostRound?.volunteerRegistrations) ? hostRound.volunteerRegistrations : []),
        ...(Array.isArray(mainEv?.volunteerRegistrations) ? mainEv.volunteerRegistrations : []),
        ...(Array.isArray(db.volunteerRegistrations) ? db.volunteerRegistrations : []),
      ];
      const combined = [...(db.volunteerCertificateIntake || []), ...selfRegs];
      const sentVolunteerEmails = new Set(
        (mainEv?.certificateRequests || [])
          .filter((r) => r.emailsSentAt && Array.isArray(r.customRecipients))
          .flatMap((r) => r.customRecipients.map((cr) => String(cr?.email || '').trim().toLowerCase()))
          .filter(Boolean)
      );
      const seenEmails = new Set();
      const entries = [];
      for (const v of combined) {
        const em = String(v.email || '').trim().toLowerCase();
        if (em && seenEmails.has(em)) continue;
        if (em) seenEmails.add(em);
        entries.push({
          id: v.id,
          name: v.name,
          email: v.email,
          usn: v.usn || '',
          department: v.department || '',
          role: v.role || 'volunteer',
          submittedAt: v.submittedAt || v.createdAt || '',
          alreadySent: Boolean(em && sentVolunteerEmails.has(em)),
        });
      }
      return send(res, 200, { entries });
    }

    if (req.method === 'GET' && p.startsWith('/api/certificates/verify/')) {
      const certId = decodeURIComponent(p.slice('/api/certificates/verify/'.length)).trim().toUpperCase();
      if (!certId || certId.length < 4) {
        return send(res, 400, { error: 'Valid Certificate ID is required' });
      }
      const list = Array.isArray(db.issuedCertificates) ? db.issuedCertificates : [];
      const found = list.find((c) => String(c.certId || '').trim().toUpperCase() === certId);
      if (!found) {
        return send(res, 404, { verified: false, error: 'Certificate ID not found' });
      }
      return send(res, 200, {
        verified: true,
        certificate: {
          certId: found.certId,
          recipientName: found.recipientName || found.name || '',
          role: found.role || 'participant',
          teamName: found.teamName || '',
          eventTitle: found.eventTitle || 'INCEPTA 2026',
          issuedAt: found.issuedAt || '',
        },
      });
    }

    if (req.method === 'POST' && p === '/api/admin/verify-bulk-password') {
      const body = await readJson(req);
      if (!isSuperAdmin) return send(res, 403, { error: 'Superadmin access required' });
      const lockFail = checkAdminLockPassword(body?.bulkPassword);
      if (lockFail) return send(res, lockFail.status, { error: lockFail.error });
      return send(res, 200, { ok: true });
    }

    // USER MANAGEMENT & VOLUNTEER APPOINTMENTS
    if (req.method === 'GET' && p === '/api/users') {
      if (!isOrganizerPlus) return send(res, 403, { error: 'Organizer or Admin access required' });
      return send(res, 200, { users: db.users.map(sanitizeUser) });
    }

    if (req.method === 'POST' && p === '/api/users') {
      if (!isOrganizerPlus) return send(res, 403, { error: 'Organizer or Admin access required' });
      const { name, email, password, college, role, assignedEventId, assignedRoom } = await readJson(req);
      if (!name || !email || !password || !role) {
        return send(res, 400, { error: 'All fields are required' });
      }
      if (String(password).length < 6) {
        return send(res, 400, { error: 'Password must be at least 6 characters' });
      }
      const allowedRoles = ['participant', 'volunteer', 'supervisor', 'judge', 'treasurer', 'certificate_issuer', 'organizer', 'admin', 'superadmin'];
      if (!allowedRoles.includes(role)) {
        return send(res, 400, { error: `Invalid role. Allowed roles: ${allowedRoles.join(', ')}` });
      }
      // If organizer, only allowed to appoint volunteer, supervisor, judge or student
      if (['admin', 'superadmin', 'organizer', 'treasurer'].includes(role) && !isAdminPlus) {
        return send(res, 403, { error: 'Organizers can only appoint volunteers, room supervisors, or judges' });
      }
      if (['admin', 'superadmin'].includes(role) && authUser.role !== 'superadmin') {
        return send(res, 403, { error: 'Only superadmin can create admins' });
      }
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return send(res, 400, { error: 'Valid email address is required' });
      }
      if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return send(res, 409, { error: 'Email already exists' });
      }
      const created = {
        id: makeUniqueId('u'),
        name: String(name).trim(),
        email: cleanEmail,
        college: college || 'BIET',
        role,
        authProvider: 'email',
        assignedEventId: assignedEventId || null,
        assignedRoom: assignedRoom || null,
        appointedBy: authUser.name,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };
      db.users.push(created);
      saveDb(db);
      persistToSupabase('users', 'insert', created);
      const mainEv = db.events.find((e) => e.id === 'evt-hackbiet') ?? db.events[0];
      forwardToGoogleSheets(mainEv, {
        type: 'account_signup',
        provider: 'admin_created',
        userId: created.id,
        userName: created.name,
        userEmail: created.email,
        college: created.college,
        role: created.role,
        timestamp: created.createdAt,
      });
      return send(res, 201, { user: sanitizeUser(created) });
    }

    if (req.method === 'PATCH' && p.startsWith('/api/users/')) {
      const body = await readJson(req);
      const lockFail = checkAdminLockPassword(body.password);
      if (lockFail) return send(res, lockFail.status, { error: lockFail.error });
      const targetId = p.split('/').pop();
      const target = db.users.find((u) => u.id === targetId);
      if (!target) return send(res, 404, { error: 'User not found' });

      const allowedRoles = ['participant', 'volunteer', 'supervisor', 'judge', 'treasurer', 'certificate_issuer', 'organizer', 'admin', 'superadmin'];

      if (body.role !== undefined) {
        if (!allowedRoles.includes(body.role)) {
          return send(res, 400, { error: `Invalid role. Allowed roles: ${allowedRoles.join(', ')}` });
        }
        if (['admin', 'superadmin'].includes(body.role) && authUser.role !== 'superadmin') {
          return send(res, 403, { error: 'Only superadmin can grant admin privileges' });
        }
        target.role = body.role;
      }

      if (body.name && typeof body.name === 'string') target.name = body.name.trim();
      if (body.college && typeof body.college === 'string') target.college = body.college.trim();
      if (body.assignedEventId !== undefined) target.assignedEventId = body.assignedEventId || null;
      if (body.assignedRoom !== undefined) target.assignedRoom = body.assignedRoom || null;
      target.updatedAt = new Date().toISOString();
      target.appointedBy = authUser.name;

      saveDb(db);
      persistToSupabase('users', 'upsert', target);
      return send(res, 200, { user: sanitizeUser(target) });
    }

    if (req.method === 'DELETE' && p.startsWith('/api/users/')) {
      if (!isSuperAdmin) {
        return send(res, 403, { error: 'Superadmin approval with password required to remove users' });
      }
      if (isRateLimited(`passkey:${authUser.id}`, 10, 60_000)) {
        return send(res, 429, { error: 'Too many password attempts. Please wait a minute.' });
      }
      const targetId = p.split('/').pop();
      const target = db.users.find((u) => u.id === targetId);
      if (!target) return send(res, 404, { error: 'User not found' });
      if (target.id === authUser.id) {
        return send(res, 400, { error: 'Cannot remove your own account' });
      }
      const { password } = await readJson(req);
      const validPass = Boolean(password && verifyPassword(String(password), BULK_MAIL_PASSWORD_HASH));
      if (!validPass) {
        return send(res, 403, { error: 'Invalid superadmin password / action passkey. User removal blocked.' });
      }
      db.users = db.users.filter((u) => u.id !== targetId);
      saveDb(db);
      persistToSupabase('users', 'delete', null, targetId);
      return send(res, 200, { ok: true });
    }

    // EVENTS (Admin Lock required for create / rewrite / delete)
    if (req.method === 'POST' && p === '/api/events') {
      const body = await readJson(req);
      const lockFail = checkAdminLockPassword(body.password);
      if (lockFail) return send(res, lockFail.status, { error: lockFail.error });
      const clean = pickEventFields(body);
      if (!clean.title || typeof clean.title !== 'string') {
        return send(res, 400, { error: 'Event title is required' });
      }
      const created = {
        ...clean,
        id: `evt-${Date.now()}`,
        rounds: Array.isArray(clean.rounds) ? clean.rounds : [],
        announcements: Array.isArray(clean.announcements) ? clean.announcements : [],
        faqs: Array.isArray(clean.faqs) ? clean.faqs : [],
        leaderboardPublished: false,
      };
      db.events.unshift(created);
      saveDb(db);
      persistToSupabase('events', 'insert', created);
      return send(res, 201, { event: created });
    }

    if (req.method === 'PUT' && p.match(/^\/api\/events\/[^/]+$/)) {
      if (!isOrganizerPlus) {
        return send(res, 403, { error: 'Organizer or Superadmin access required' });
      }
      if (isRateLimited(`passkey:${authUser.id}`, 10, 60_000)) {
        return send(res, 429, { error: 'Too many Admin Lock password attempts. Please wait a minute.' });
      }
      const id = p.split('/').pop();
      const body = await readJson(req);
      const rawPass = String(body.password || '');
      if (!rawPass || !verifyPassword(rawPass, BULK_MAIL_PASSWORD_HASH)) {
        return send(res, 403, { error: 'Admin Lock: Invalid Superadmin / DB reset password. Modification blocked.' });
      }
      const clean = pickEventFields(body);
      const existingEv = db.events.find((e) => e.id === id);
      if (!isSuperAdmin) {
        if (clean.deadline !== undefined && existingEv && clean.deadline !== existingEv.deadline) {
          return send(res, 403, { error: 'Only superadmin can edit Registration Closes (deadline).' });
        }
        delete clean.deadline;
        delete clean.rounds;
        delete clean.studentFee;
        delete clean.outsiderFee;
        delete clean.teamMin;
        delete clean.teamMax;
      }
      db.events = db.events.map((e) => (e.id === id ? { ...e, ...clean, id } : e));
      saveDb(db);
      const updated = db.events.find((e) => e.id === id);
      if (updated) persistToSupabase('events', 'upsert', updated);
      return send(res, 200, { event: updated });
    }

    if (req.method === 'DELETE' && p.match(/^\/api\/events\/[^/]+$/)) {
      const body = await readJson(req);
      const lockFail = checkAdminLockPassword(body.password);
      if (lockFail) return send(res, lockFail.status, { error: lockFail.error });
      const id = p.split('/').pop();
      db.events = db.events.filter((e) => e.id !== id);
      saveDb(db);
      persistToSupabase('events', 'delete', null, id);
      return send(res, 200, { ok: true });
    }

    if (req.method === 'POST' && p.match(/^\/api\/events\/[^/]+\/rounds$/)) {
      const id = p.split('/')[3];
      const round = await readJson(req);
      const lockFail = checkAdminLockPassword(round.password);
      if (lockFail) return send(res, lockFail.status, { error: lockFail.error });
      const { password: _pw, ...roundFields } = round;
      const newRound = { ...roundFields, id: `r-${Date.now()}`, status: 'upcoming' };
      db.events = db.events.map((e) =>
        e.id === id ? { ...e, rounds: [...e.rounds, newRound] } : e
      );
      saveDb(db);
      const updated = db.events.find((e) => e.id === id);
      if (updated) persistToSupabase('events', 'upsert', updated);
      return send(res, 201, { round: newRound });
    }

    if (req.method === 'PATCH' && p.match(/^\/api\/events\/[^/]+\/rounds\/[^/]+$/)) {
      if (!isOrganizerPlus) return send(res, 403, { error: 'Organizer or Superadmin access required' });
      const parts = p.split('/');
      const eventId = parts[3];
      const roundId = parts[5];
      const body = await readJson(req);
      const isEditingFields =
        body.title !== undefined ||
        body.type !== undefined ||
        body.durationMinutes !== undefined ||
        body.description !== undefined;

      let authCheckedPass = false;
      const checkAdminKey = () => {
        if (authCheckedPass) return null;
        if (isRateLimited(`passkey:${authUser.id}`, 10, 60_000)) {
          return { status: 429, error: 'Too many password attempts. Please wait a minute.' };
        }
        const rawPass = String(body.password || '');
        const valid = Boolean(rawPass && verifyPassword(rawPass, BULK_MAIL_PASSWORD_HASH));
        if (!valid) {
          return { status: 403, error: 'Invalid superadmin / DB reset key. Call Superadmin to continue.' };
        }
        authCheckedPass = true;
        return null;
      };

      if (isEditingFields && !isSuperAdmin) {
        return send(res, 403, { error: 'Only superadmin can edit round details. Organizers can only maintain round status.' });
      }

      if (isEditingFields || body.action === 'restart' || body.status === 'ended') {
        const fail = checkAdminKey();
        if (fail) return send(res, fail.status, { error: fail.error });
      }

      let reopenError = null;
      let updatedRound = null;
      db.events = db.events.map((e) => {
        if (e.id !== eventId) return e;
        const rounds = e.rounds.map((r) => {
          if (r.id !== roundId) return r;
          if (r.status === 'ended' && body.status === 'live' && body.action !== 'restart') {
            const fail = checkAdminKey();
            if (fail) {
              reopenError = fail;
              return r;
            }
          }
          const next = { ...r };
          if (typeof body.title === 'string' && body.title.trim()) {
            next.title = body.title.trim();
          }
          if (typeof body.type === 'string' && body.type.trim()) {
            next.type = body.type.trim();
          }
          if (body.durationMinutes !== undefined && Number(body.durationMinutes) >= 1) {
            next.durationMinutes = Math.round(Number(body.durationMinutes));
          }
          if (typeof body.description === 'string') {
            next.description = body.description.trim();
          }

          const fullSeconds = Math.max(60, (Number(next.durationMinutes) || 30) * 60);
          if (body.action === 'restart') {
            next.status = 'upcoming';
            next.remainingSeconds = fullSeconds;
            next.startedAt = null;
          } else if (body.status && ['upcoming', 'live', 'paused', 'ended'].includes(body.status)) {
            if (body.status === 'live') {
              const canResume =
                r.status === 'paused' &&
                typeof r.remainingSeconds === 'number' &&
                r.remainingSeconds > 0;
              next.remainingSeconds = canResume ? r.remainingSeconds : fullSeconds;
              next.startedAt = new Date().toISOString();
            } else if (body.status === 'paused') {
              const base =
                typeof r.remainingSeconds === 'number' ? r.remainingSeconds : fullSeconds;
              const elapsed =
                r.status === 'live' && r.startedAt
                  ? Math.max(0, Math.floor((Date.now() - Date.parse(r.startedAt)) / 1000))
                  : 0;
              next.remainingSeconds = Math.max(0, base - elapsed);
              next.startedAt = null;
            } else if (body.status === 'ended') {
              next.remainingSeconds = 0;
              next.startedAt = null;
              if (Array.isArray(next.quizAttempts)) {
                for (const att of next.quizAttempts) {
                  if (att.status === 'in_progress') {
                    gradeAndFinalizeQuizAttempt(db, e, next, att, { terminatedByViolation: false });
                  }
                }
              }
            } else if (body.status === 'upcoming') {
              next.remainingSeconds = fullSeconds;
              next.startedAt = null;
            }
            next.status = body.status;
          }
          updatedRound = next;
          return next;
        });
        return {
          ...e,
          status: rounds.some((r) => r.status === 'live') ? 'live' : e.status,
          rounds,
        };
      });
      if (reopenError) {
        return send(res, reopenError.status, { error: reopenError.error });
      }
      saveDb(db);
      const updated = db.events.find((e) => e.id === eventId);
      if (updated) persistToSupabase('events', 'upsert', updated);
      return send(res, 200, { ok: true, round: updatedRound });
    }

    if (req.method === 'DELETE' && p.match(/^\/api\/events\/[^/]+\/rounds\/[^/]+$/)) {
      const body = await readJson(req);
      const lockFail = checkAdminLockPassword(body.password);
      if (lockFail) return send(res, lockFail.status, { error: lockFail.error });
      const parts = p.split('/');
      const eventId = parts[3];
      const roundId = parts[5];
      db.events = db.events.map((e) => {
        if (e.id !== eventId) return e;
        return {
          ...e,
          rounds: e.rounds.filter((r) => r.id !== roundId),
        };
      });
      saveDb(db);
      const updated = db.events.find((e) => e.id === eventId);
      if (updated) persistToSupabase('events', 'upsert', updated);
      return send(res, 200, { ok: true });
    }

    if (req.method === 'POST' && p.match(/^\/api\/events\/[^/]+\/announcements$/)) {
      if (!isOrganizerPlus) return send(res, 403, { error: 'Organizer access required' });
      const eventId = p.split('/')[3];
      const { title, message } = await readJson(req);
      const ann = { id: `ann-${Date.now()}`, title, message, createdAt: 'Just now' };
      db.events = db.events.map((e) =>
        e.id === eventId ? { ...e, announcements: [ann, ...e.announcements] } : e
      );
      saveDb(db);
      const updated = db.events.find((e) => e.id === eventId);
      if (updated) persistToSupabase('events', 'upsert', updated);
      return send(res, 201, { announcement: ann });
    }

    if (req.method === 'DELETE' && p.match(/^\/api\/events\/[^/]+\/announcements\/[^/]+$/)) {
      if (!isOrganizerPlus) return send(res, 403, { error: 'Organizer access required' });
      const parts = p.split('/');
      const eventId = parts[3];
      const annId = decodeURIComponent(parts[5] || '');
      const ev = db.events.find((e) => e.id === eventId);
      if (!ev) return send(res, 404, { error: 'Event not found' });
      ev.announcements = (ev.announcements || []).filter((a) => a.id !== annId);
      saveDb(db);
      persistToSupabase('events', 'upsert', ev);
      return send(res, 200, { ok: true });
    }

    if (req.method === 'PATCH' && p.match(/^\/api\/events\/[^/]+\/leaderboard$/)) {
      if (!isOrganizerPlus) return send(res, 403, { error: 'Organizer access required' });
      const eventId = p.split('/')[3];
      db.events = db.events.map((e) =>
        e.id === eventId ? { ...e, leaderboardPublished: !e.leaderboardPublished } : e
      );
      saveDb(db);
      const updated = db.events.find((e) => e.id === eventId);
      if (updated) persistToSupabase('events', 'upsert', updated);
      return send(res, 200, { ok: true });
    }

    // PRE-CHECK REGISTRATION EMAILS & UTR (BEFORE CREATING ACCOUNT/TICKET)
    if (req.method === 'POST' && p === '/api/registrations/check') {
      if (isRateLimited(`reg-check:${clientIp}`, 45, 60_000)) {
        return send(res, 429, { error: 'Too many verification requests. Please wait a minute.' });
      }
      const { eventId, leaderEmail, memberEmails, utrNumber } = await readJson(req);
      const cleanLeaderEmail = String(leaderEmail || '').trim().toLowerCase();
      const cleanMembers = Array.isArray(memberEmails)
        ? memberEmails.map((em) => String(em || '').trim().toLowerCase()).filter(Boolean)
        : [];
      const cleanUtr = String(utrNumber || '').trim();

      if (cleanUtr) {
        const dupUtr = (db.payments || []).find(
          (pay) =>
            pay.utrNumber &&
            pay.utrNumber.toLowerCase() === cleanUtr.toLowerCase() &&
            (pay.status === 'pending' || pay.status === 'approved')
        );
        if (dupUtr) {
          return send(res, 409, {
            step: 3,
            field: 'utrNumber',
            error: 'This UTR / Transaction ID has already been submitted by another team.',
          });
        }
      }

      if (cleanLeaderEmail && !authUser && db.users.some((u) => u.email.toLowerCase() === cleanLeaderEmail)) {
        return send(res, 409, {
          step: 0,
          field: 'leaderEmail',
          error: 'An account with this email already exists. Please sign in first.',
        });
      }

      if (new Set(cleanMembers).size !== cleanMembers.length) {
        return send(res, 400, {
          step: 1,
          field: 'members',
          error: 'Each team member must have a unique email address.',
        });
      }

      const incomingEmails = new Set([cleanLeaderEmail, ...cleanMembers].filter(Boolean));
      if (authUser?.role !== 'superadmin') {
        for (const existing of db.tickets) {
          if (existing.eventId !== eventId || existing.status === 'cancelled') continue;
          if (
            (authUser && existing.userId === authUser.id) ||
            (cleanLeaderEmail && existing.userEmail && existing.userEmail.toLowerCase() === cleanLeaderEmail)
          ) {
            return send(res, 409, {
              step: 0,
              field: 'leaderEmail',
              error: 'This leader email is already registered for this event.',
            });
          }
          const existingEmails = [
            existing.userEmail ? existing.userEmail.toLowerCase() : '',
            ...(Array.isArray(existing.memberEmails)
              ? existing.memberEmails.map((em) => String(em || '').trim().toLowerCase())
              : []),
          ].filter(Boolean);
          const dupEmail = existingEmails.find((em) => incomingEmails.has(em));
          if (dupEmail) {
            return send(res, 409, {
              step: 1,
              field: 'memberEmail',
              email: dupEmail,
              error: `${dupEmail} is already registered in team "${existing.teamName}" for this event.`,
            });
          }
        }
      }

      return send(res, 200, { ok: true });
    }

    // TICKETS
function isRegistrationClosedByDeadline(ev) {
  if (!ev) return true;
  if (ev.registrationsClosed) return true;
  const raw = String(ev.deadline || '').trim();
  if (!raw) return false;
  // Support DD-MM-YYYY, h:mm AM/PM (e.g. "07-12-2026, 6:00 PM") in IST (+05:30)
  const dmy = raw.match(/^(\d{1,2})-(\d{1,2})-(\d{4})(?:,\s*(\d{1,2}):(\d{2})\s*(AM|PM))?$/i);
  if (dmy) {
    const [, dd, mm, yyyy, hhRaw, minRaw, ampm] = dmy;
    let hh = hhRaw ? Number(hhRaw) : 23;
    const min = minRaw ? Number(minRaw) : 59;
    if (ampm) {
      const up = ampm.toUpperCase();
      if (up === 'PM' && hh < 12) hh += 12;
      if (up === 'AM' && hh === 12) hh = 0;
    }
    const iso = `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}T${String(hh).padStart(2, '0')}:${String(min).padStart(2, '0')}:00+05:30`;
    const ms = Date.parse(iso);
    if (Number.isFinite(ms)) return Date.now() > ms;
  }
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? Date.now() > parsed : false;
}

    if (req.method === 'POST' && p === '/api/tickets') {
      const { eventId, teamName, members, visitorType, guestName, guestEmail, leaderPhone, memberEmails, code: requestedCode } = await readJson(req);
      const ev = db.events.find((e) => e.id === eventId);
      if (!ev) return send(res, 404, { error: 'Event not found' });
      if (!authUser) {
        return send(res, 401, {
          error: 'Please sign in to book a pass.',
        });
      }
      if (!isSuperAdmin) {
        return send(res, 403, {
          error: 'Public registrations are closed. Only Superadmin can add new teams.',
        });
      }
      if (isRateLimited(`tickets:${authUser.id}`, 10, 60_000)) {
        return send(res, 429, { error: 'Too many ticket requests. Please wait a minute.' });
      }
      const minMembers = Math.max(Number(ev.teamMin) || 2, 1);
      const maxMembers = Math.max(Number(ev.teamMax) || 4, minMembers);
      const cleanTeamName = String(teamName || '').trim();
      if (cleanTeamName.length < 2 || cleanTeamName.length > 80) {
        return send(res, 400, { error: 'Team name must be between 2 and 80 characters.' });
      }
      const cleanPhone = String(leaderPhone || '').replace(/\D/g, '');
      if (cleanPhone.length !== 10) {
        return send(res, 400, { error: 'A valid 10-digit team leader mobile number is required.' });
      }
      const cleanMembers = Array.isArray(members)
        ? members.map((m) => String(m || '').trim()).filter(Boolean).slice(0, maxMembers)
        : [];
      const cleanMemberEmails = Array.isArray(memberEmails)
        ? memberEmails.map((em) => String(em || '').trim().toLowerCase()).filter(Boolean).slice(0, maxMembers)
        : [];

      if (cleanMembers.length < minMembers || cleanMembers.length > maxMembers) {
        return send(res, 400, { error: `Team must have ${minMembers} to ${maxMembers} members.` });
      }
      if (cleanMemberEmails.length !== cleanMembers.length) {
        return send(res, 400, { error: 'Each team member must have a valid email address.' });
      }
      for (const em of cleanMemberEmails) {
        const domainErr = validateEmailDomain(em);
        if (domainErr) {
          return send(res, 400, { error: `${em}: ${domainErr}` });
        }
      }
      if (new Set(cleanMemberEmails).size !== cleanMemberEmails.length) {
        return send(res, 400, { error: 'Each team member must have a unique email address.' });
      }
      if (authUser.role !== 'superadmin') {
        if (
          db.tickets.some(
            (t) =>
              t.eventId === eventId &&
              t.status !== 'cancelled' &&
              t.teamName &&
              t.teamName.trim().toLowerCase() === cleanTeamName.toLowerCase()
          )
        ) {
          return send(res, 409, { error: `Team name "${cleanTeamName}" is already registered for this event.` });
        }

        const leaderEmailLower = authUser.email.toLowerCase();
        const incomingEmails = new Set([leaderEmailLower, ...cleanMemberEmails]);

        for (const existing of db.tickets) {
          if (existing.eventId !== eventId || existing.status === 'cancelled') continue;
          if (
            existing.userId === authUser.id ||
            (existing.userEmail && existing.userEmail.toLowerCase() === leaderEmailLower)
          ) {
            return send(res, 409, { error: 'You are already registered for this event.' });
          }
          const existingEmails = [
            existing.userEmail ? existing.userEmail.toLowerCase() : '',
            ...(Array.isArray(existing.memberEmails)
              ? existing.memberEmails.map((em) => String(em || '').trim().toLowerCase())
              : []),
          ].filter(Boolean);
          const dupEmail = existingEmails.find((em) => incomingEmails.has(em));
          if (dupEmail) {
            return send(res, 409, {
              error: `${dupEmail} is already registered in team "${existing.teamName}" for this event.`,
            });
          }
        }
      }
      const activeCount = db.tickets.filter(
        (t) => t.eventId === eventId && t.status !== 'cancelled'
      ).length;
      if (ev.capacity > 0 && activeCount >= ev.capacity) {
        return send(res, 409, { error: 'Event capacity reached. Registration is closed.' });
      }
      const cleanReqCode = String(requestedCode || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
      let ticketCode = '';
      if (
        cleanReqCode &&
        cleanReqCode.length >= 5 &&
        !/-P\d+$/i.test(cleanReqCode) &&
        !db.tickets.some((t) => t.code === cleanReqCode)
      ) {
        ticketCode = cleanReqCode;
      } else {
        for (let attempt = 0; attempt < 20; attempt++) {
          const candidate = `INC-${crypto.randomInt(1000, 10000)}`;
          if (!db.tickets.some((t) => t.code === candidate)) {
            ticketCode = candidate;
            break;
          }
        }
        if (!ticketCode) {
          ticketCode = `INC-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        }
      }
      const serverVisitorType = 'student';
      const fee = getEventFee(ev, serverVisitorType);
      const ticket = {
        id: makeUniqueId('tkt'),
        code: ticketCode,
        eventId,
        eventTitle: ev.title,
        userId: authUser.id,
        userName: authUser.name || String(guestName || '').trim() || 'Participant',
        userEmail: authUser.email,
        leaderPhone: cleanPhone,
        visitorType: serverVisitorType,
        teamName: cleanTeamName,
        members: cleanMembers,
        memberEmails: cleanMemberEmails,
        status: fee > 0 ? 'pending' : 'confirmed',
        bookedAt: new Date().toISOString(),
      };
      db.tickets.unshift(ticket);
      let autoPayment = null;
      if (fee > 0) {
        if (!db.payments) db.payments = [];
        autoPayment = {
          id: makeUniqueId('pay'),
          ticketId: ticket.id,
          eventId: ticket.eventId,
          eventTitle: ticket.eventTitle,
          userId: authUser.id,
          userName: authUser.name,
          userEmail: authUser.email,
          teamName: ticket.teamName,
          amount: fee,
          utrNumber: `UPI Note: ${ticket.teamName} (${ticket.code})`,
          status: 'pending',
          submittedAt: new Date().toISOString(),
        };
        db.payments.unshift(autoPayment);
      }
      saveDb(db);
      // Persist ticket FIRST before payment so Supabase FK payments_ticket_id_fkey never fails
      await persistToSupabaseAsync('tickets', 'insert', ticket);
      if (autoPayment) {
        await persistToSupabaseAsync('payments', 'insert', autoPayment);
      }

      forwardToGoogleSheets(ev, buildTicketSheetPayload(ticket, db));

      void sendTeamRegistrationEmail(ev, ticket);
      if (ticket.status === 'confirmed') {
        dispatchPassEmailIfNeeded(ev, ticket, db);
      }

      return send(res, 201, { ticket });
    }

    if (req.method === 'PATCH' && p.match(/^\/api\/tickets\/[^/]+\/place$/)) {
      if (!isOrganizerPlus) return send(res, 403, { error: 'Organizer or Admin access required' });
      const id = p.split('/')[3];
      const ticket = db.tickets.find((t) => t.id === id);
      if (!ticket) return send(res, 404, { error: 'Ticket not found' });
      if (authUser.role === 'organizer' && authUser.assignedEventId && ticket.eventId !== authUser.assignedEventId) {
        return send(res, 403, { error: 'You can only assign places for your assigned event' });
      }
      const body = await readJson(req);
      const nextRoom = String(body.assignedRoom || '').trim() || undefined;
      ticket.assignedRoom = nextRoom;
      saveDb(db);
      persistToSupabase('tickets', 'upsert', ticket);
      return send(res, 200, { ok: true, assignedRoom: ticket.assignedRoom || '' });
    }

    if (req.method === 'PATCH' && p.match(/^\/api\/tickets\/[^/]+$/)) {
      if (!isOrganizerPlus) return send(res, 403, { error: 'Organizer access required' });
      const id = p.split('/').pop();
      const ticket = db.tickets.find((t) => t.id === id);
      if (!ticket) return send(res, 404, { error: 'Ticket not found' });

      const body = await readJson(req);
      const prevStatus = ticket.status;
      const prevTeamName = ticket.teamName;
      const prevUserName = ticket.userName;
      const prevUserEmail = ticket.userEmail;
      const prevPhone = ticket.leaderPhone || '';
      const prevRoom = ticket.assignedRoom || '';
      const prevMembers = Array.isArray(ticket.members) ? [...ticket.members] : [];
      const prevMemberEmails = Array.isArray(ticket.memberEmails) ? [...ticket.memberEmails] : [];
      const previousEmails = [prevUserEmail, ...prevMemberEmails].filter(Boolean);
      const changes = [];

      if (body.status !== undefined) {
        if (!['confirmed', 'pending', 'waitlisted', 'cancelled'].includes(body.status)) {
          return send(res, 400, { error: 'Invalid ticket status' });
        }
        if (body.status !== prevStatus) {
          changes.push(`Status: ${prevStatus} → ${body.status}`);
        }
        ticket.status = body.status;
      }

      const updatedPayments = [];
      const updatedSubmissions = [];
      let updatedUser = null;

      // Superadmin can edit team name, leader info, members, emails, and assigned room
      if (
        body.teamName !== undefined ||
        body.userName !== undefined ||
        body.userEmail !== undefined ||
        body.leaderPhone !== undefined ||
        body.members !== undefined ||
        body.memberEmails !== undefined ||
        body.assignedRoom !== undefined
      ) {
        const lockFail = checkAdminLockPassword(body.password);
        if (lockFail) return send(res, lockFail.status, { error: lockFail.error });
        if (body.teamName !== undefined) {
          const cleanTeamName = String(body.teamName || '').trim();
          if (cleanTeamName.length < 2) {
            return send(res, 400, { error: 'Team name must be at least 2 characters' });
          }
          if (cleanTeamName !== prevTeamName) {
            changes.push(`Team Name: "${prevTeamName}" → "${cleanTeamName}"`);
          }
          ticket.teamName = cleanTeamName;
        }
        if (body.userName !== undefined) {
          const nextName = String(body.userName || '').trim() || ticket.userName;
          if (nextName !== prevUserName) changes.push(`Leader Name: "${prevUserName}" → "${nextName}"`);
          ticket.userName = nextName;
        }
        if (body.userEmail !== undefined) {
          const nextEmail = String(body.userEmail || '').trim().toLowerCase() || ticket.userEmail;
          const domainErr = validateEmailDomain(nextEmail);
          if (domainErr) return send(res, 400, { error: domainErr });
          if (nextEmail !== String(prevUserEmail || '').toLowerCase()) {
            changes.push(`Leader Email: ${prevUserEmail} → ${nextEmail}`);
          }
          ticket.userEmail = nextEmail;
        }
        if (body.leaderPhone !== undefined) {
          const nextPhone = String(body.leaderPhone || '').trim();
          if (nextPhone !== prevPhone) changes.push(`Leader Mobile: ${prevPhone || '—'} → ${nextPhone || '—'}`);
          ticket.leaderPhone = nextPhone;
        }
        if (body.assignedRoom !== undefined) {
          const nextRoom = String(body.assignedRoom || '').trim() || undefined;
          if ((nextRoom || '') !== prevRoom) changes.push(`Assigned Room: ${prevRoom || 'Unassigned'} → ${nextRoom || 'Unassigned'}`);
          ticket.assignedRoom = nextRoom;
        }
        if (Array.isArray(body.members)) {
          const cleanMembers = body.members.map((m) => String(m || '').trim()).filter(Boolean);
          if (!cleanMembers.length) {
            return send(res, 400, { error: 'At least one team member is required' });
          }
          if (cleanMembers.join(', ') !== prevMembers.join(', ')) {
            changes.push(`Team Members: ${prevMembers.join(', ')} → ${cleanMembers.join(', ')}`);
          }
          ticket.members = cleanMembers;
        }
        if (Array.isArray(body.memberEmails)) {
          const cleanEmails = body.memberEmails.map((em) => String(em || '').trim().toLowerCase());
          for (const em of cleanEmails.filter(Boolean)) {
            const domainErr = validateEmailDomain(em);
            if (domainErr) return send(res, 400, { error: `${em}: ${domainErr}` });
          }
          if (cleanEmails.join(', ') !== prevMemberEmails.join(', ')) {
            changes.push('Team Member Emails updated');
          }
          ticket.memberEmails = cleanEmails;
        }
        const editedMemberIndices = [];
        const maxMemberLen = Math.max(
          Array.isArray(prevMembers) ? prevMembers.length : 0,
          Array.isArray(ticket.members) ? ticket.members.length : 0,
          Array.isArray(prevMemberEmails) ? prevMemberEmails.length : 0,
          Array.isArray(ticket.memberEmails) ? ticket.memberEmails.length : 0
        );
        for (let i = 0; i < maxMemberLen; i++) {
          const oldN = String(prevMembers[i] || '').trim();
          const newN = String((ticket.members || [])[i] || '').trim();
          const oldE = String(prevMemberEmails[i] || '').trim().toLowerCase();
          const newE = String((ticket.memberEmails || [])[i] || '').trim().toLowerCase();
          if (oldN !== newN || oldE !== newE) {
            editedMemberIndices.push(i);
          }
        }
        if (editedMemberIndices.length > 0 && ticket.certificateEmailSentAt) {
          if (!Array.isArray(ticket.pendingCertMemberIndices)) ticket.pendingCertMemberIndices = [];
          for (const idx of editedMemberIndices) {
            if (!ticket.pendingCertMemberIndices.includes(idx)) ticket.pendingCertMemberIndices.push(idx);
          }
          delete ticket.certificateEmailSentAt;
          delete ticket.certSendingInProgress;
        }

        // Propagate team changes across payments, submissions, and linked participant user
        if (Array.isArray(db.payments)) {
          for (const pay of db.payments) {
            if (pay.ticketId === ticket.id) {
              pay.teamName = ticket.teamName;
              pay.userName = ticket.userName;
              pay.userEmail = ticket.userEmail;
              persistToSupabase('payments', 'upsert', pay);
              updatedPayments.push(pay);
            }
          }
        }
        if (Array.isArray(db.submissions)) {
          for (const sub of db.submissions) {
            const sameEvent = sub.eventId === ticket.eventId;
            const sameTeam =
              (ticket.userId && sub.userId === ticket.userId) ||
              (sub.teamName && sub.teamName.toLowerCase() === String(prevTeamName || '').toLowerCase());
            if (sameEvent && sameTeam) {
              sub.teamName = ticket.teamName;
              sub.userName = ticket.userName;
              persistToSupabase('submissions', 'upsert', sub);
              updatedSubmissions.push(sub);
            }
          }
        }
        const linkedUser = db.users.find((u) => u.id === ticket.userId && u.role === 'participant');
        if (linkedUser) {
          let userChanged = false;
          if (ticket.userName && linkedUser.name !== ticket.userName) {
            linkedUser.name = ticket.userName;
            userChanged = true;
          }
          if (
            ticket.userEmail &&
            linkedUser.email.toLowerCase() !== ticket.userEmail.toLowerCase() &&
            !db.users.some((other) => other.id !== linkedUser.id && other.email.toLowerCase() === ticket.userEmail.toLowerCase())
          ) {
            linkedUser.email = ticket.userEmail;
            userChanged = true;
          }
          if (userChanged) {
            persistToSupabase('users', 'upsert', linkedUser);
            updatedUser = sanitizeUser(linkedUser);
          }
        }
      }

      saveDb(db);
      persistToSupabase('tickets', 'upsert', ticket);
      const ev = db.events.find((e) => e.id === ticket.eventId);
      forwardToGoogleSheets(ev, buildTicketSheetPayload(ticket, db));
      if (changes.length > 0) {
        void sendTeamUpdatedEmail(ev, ticket, changes, previousEmails);
      }
      if (ticket.status === 'confirmed' && prevStatus !== 'confirmed' && ev) {
        dispatchPassEmailIfNeeded(ev, ticket, db);
      }
      return send(res, 200, {
        ok: true,
        ticket,
        updatedPayments,
        updatedSubmissions,
        updatedUser,
      });
    }

    if (req.method === 'DELETE' && p.match(/^\/api\/tickets\/[^/]+$/)) {
      if (!isSuperAdmin) return send(res, 403, { error: 'Superadmin access required to delete teams' });
      if (isRateLimited(`passkey:${authUser.id}`, 10, 60_000)) {
        return send(res, 429, { error: 'Too many passkey attempts. Please wait a minute.' });
      }
      const { password } = await readJson(req);
      const validPass = Boolean(password && verifyPassword(String(password), BULK_MAIL_PASSWORD_HASH));
      if (!validPass) {
        return send(res, 403, { error: 'Invalid superadmin password / action passkey. Team deletion blocked.' });
      }
      const id = p.split('/').pop();
      const ticket = db.tickets.find((t) => t.id === id);
      if (!ticket) return send(res, 404, { error: 'Ticket not found' });
      const evForSheet = db.events.find((e) => e.id === ticket.eventId);

      db.tickets = db.tickets.filter((t) => t.id !== id);
      const removedPayments = Array.isArray(db.payments)
        ? db.payments.filter((pay) => pay.ticketId === id)
        : [];
      if (Array.isArray(db.payments)) {
        db.payments = db.payments.filter((pay) => pay.ticketId !== id);
        for (const pay of removedPayments) {
          persistToSupabase('payments', 'delete', null, pay.id);
        }
      }
      if (evForSheet) {
        forwardToGoogleSheets(evForSheet, {
          type: 'delete_ticket',
          ticketId: ticket.id,
          code: ticket.code || '',
          teamCode: ticket.code || '',
          teamName: ticket.teamName || '',
          paymentId: removedPayments[0]?.id || '',
        });
      }
      saveDb(db);
      persistToSupabase('tickets', 'delete', null, id);
      return send(res, 200, { ok: true });
    }

    const resolveTicketAndParticipant = (rawCode) => {
      const cleanCode = String(rawCode || '').trim();
      let baseCode = cleanCode;
      let participantCode = null;
      let participantName = null;
      let participantEmail = null;
      let memberIndex = null;

      if (cleanCode.startsWith('{')) {
        try {
          const parsed = JSON.parse(cleanCode);
          if (parsed.code || parsed.teamId) baseCode = String(parsed.code || parsed.teamId).trim();
          if (parsed.participantCode) participantCode = String(parsed.participantCode).trim().toUpperCase();
          if (parsed.name) participantName = String(parsed.name).trim();
          if (parsed.email) participantEmail = String(parsed.email).trim().toLowerCase();
        } catch {}
      }

      const suffixMatch = (participantCode || baseCode).match(/^([A-Z0-9-]+)-P(\d+)$/i);
      if (suffixMatch) {
        baseCode = suffixMatch[1].toUpperCase();
        participantCode = `${baseCode}-P${suffixMatch[2]}`;
        memberIndex = Math.max(0, Number(suffixMatch[2]) - 1);
      }

      const upperBase = baseCode.toUpperCase();
      const ticket = db.tickets.find(
        (t) => t.code.toUpperCase() === upperBase || t.id === baseCode || t.id === cleanCode
      );
      if (!ticket) return { ticket: null, scannedParticipant: null };

      let scannedParticipant = null;
      if (participantCode || participantName || participantEmail) {
        const members = Array.isArray(ticket.members) ? ticket.members : [];
        const memberEmails = Array.isArray(ticket.memberEmails) ? ticket.memberEmails : [];
        const idx =
          memberIndex !== null && memberIndex < members.length
            ? memberIndex
            : participantEmail
            ? memberEmails.findIndex((em) => String(em || '').trim().toLowerCase() === participantEmail)
            : -1;
        const resolvedIdx = idx >= 0 ? idx : 0;
        scannedParticipant = {
          participantCode: `${ticket.code}-P${resolvedIdx + 1}`,
          name: members[resolvedIdx] || ticket.userName,
          email: memberEmails[resolvedIdx] || ticket.userEmail,
          index: resolvedIdx,
          role: resolvedIdx === 0 ? 'Team Leader' : 'Team Member',
        };
      }
      return { ticket, scannedParticipant };
    };

    // TICKET QR VERIFY
    if (req.method === 'POST' && p === '/api/tickets/verify') {
      if (!isStaffPlus) return send(res, 403, { error: 'Staff access required for ticket verification' });
      const { code } = await readJson(req);
      const { ticket, scannedParticipant } = resolveTicketAndParticipant(code);

      if (!ticket) {
        return send(res, 404, { error: 'Invalid QR Code: Ticket not found in BIET registry.' });
      }

      const ev = db.events.find((e) => e.id === ticket.eventId);
      return send(res, 200, {
        valid: ticket.status === 'confirmed',
        ticket,
        event: ev,
        scannedParticipant,
      });
    }

    // TICKET CHECK-IN (ADMIT)
    if (req.method === 'POST' && p === '/api/tickets/check-in') {
      if (!isStaffPlus) return send(res, 403, { error: 'Staff access required to admit attendees' });
      const { code, ticketId, kitCollected, foodRedeemed, day, presentMembers } = await readJson(req);
      const checkDay = day === 2 || day === 3 ? day : 1;
      const dayKey = `day${checkDay}CheckedIn`;
      const dayAtKey = `day${checkDay}CheckedInAt`;
      const dayByKey = `day${checkDay}CheckedInBy`;
      const dayMembersKey = `day${checkDay}PresentMembers`;

      const { ticket, scannedParticipant } = resolveTicketAndParticipant(code || ticketId || '');

      if (!ticket) {
        return send(res, 404, { error: 'Ticket not found.' });
      }

      if (ticket.status !== 'confirmed') {
        return send(res, 400, {
          error: `Cannot check in: Ticket registration is ${ticket.status.toUpperCase()} (Payment not approved).`,
          ticket,
        });
      }

      const ev = db.events.find((e) => e.id === ticket.eventId);
      const currentFestDay = getEventFestDayNow(ev?.startIso);
      if (checkDay < currentFestDay) {
        return send(res, 400, {
          error: `Day ${checkDay} has ended and is blocked for scanning. Please scan for Day ${currentFestDay}.`,
          dayEnded: true,
          ticket,
        });
      }

      const existingPresent = Array.isArray(ticket[dayMembersKey]) ? ticket[dayMembersKey] : [];
      if (ticket[dayKey]) {
        const participantAlreadyIn =
          !scannedParticipant || existingPresent.includes(scannedParticipant.name);
        if (participantAlreadyIn) {
          return send(res, 409, {
            error: `ALREADY CHECKED IN FOR DAY ${checkDay} at ${new Date(ticket[dayAtKey]).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} by ${ticket[dayByKey] || 'Staff'}!`,
            alreadyCheckedIn: true,
            ticket,
          });
        }
      }

      const nowIso = new Date().toISOString();
      const teamMembers = Array.isArray(ticket.members) ? ticket.members : [];
      const incomingPresent = Array.isArray(presentMembers)
        ? presentMembers.map((m) => String(m).trim()).filter((m) => m && teamMembers.includes(m))
        : scannedParticipant
        ? [scannedParticipant.name]
        : teamMembers;
      const cleanPresent = Array.from(new Set([...existingPresent, ...incomingPresent]));
      ticket[dayKey] = true;
      ticket[dayAtKey] = ticket[dayAtKey] || nowIso;
      ticket[dayByKey] = ticket[dayByKey] || authUser.name;
      ticket[dayMembersKey] = cleanPresent;
      ticket.presentMembers = cleanPresent;
      ticket.checkedIn = true;
      ticket.checkedInAt = nowIso;
      ticket.checkedInBy = authUser.name;
      if (kitCollected !== undefined) {
        ticket.kitCollected = Boolean(kitCollected);
        ticket.kitCollectedAt = ticket.kitCollected ? new Date().toISOString() : null;
      }
      if (foodRedeemed !== undefined) {
        ticket.foodRedeemed = Boolean(foodRedeemed);
        ticket.foodRedeemedAt = ticket.foodRedeemed ? new Date().toISOString() : null;
      }
      saveDb(db);
      persistToSupabase('tickets', 'upsert', ticket);

      const attendedDays = getTicketAttendedDays(ticket);
      forwardToGoogleSheets(ev, {
        type: 'attendance',
        day: checkDay,
        daysAttended: attendedDays.length > 0 ? attendedDays.join(', ') : 'None',
        daysAttendedCount: attendedDays.length,
        code: ticket.code,
        eventTitle: ticket.eventTitle,
        teamName: ticket.teamName,
        userName: ticket.userName,
        presentMembersText: cleanPresent.join(', '),
        presentCount: `${cleanPresent.length}/${teamMembers.length}`,
        assignedRoom: ticket.assignedRoom || '',
        seatNumber: ticket.seatNumber || '',
        status: 'CHECKED IN',
        checkedInAt: nowIso,
        checkedInBy: authUser.name,
      });
      forwardToGoogleSheets(ev, buildTicketSheetPayload(ticket, db));

      return send(res, 200, {
        ok: true,
        message: `Day ${checkDay} check-in complete! Welcome ${ticket.teamName}.`,
        ticket,
        event: ev,
      });
    }

    // TICKET PERKS (KIT / FOOD REDEMPTION)
    if (req.method === 'POST' && p === '/api/tickets/perks') {
      if (!isStaffPlus) return send(res, 403, { error: 'Staff access required' });
      const { ticketId, perk, value } = await readJson(req);
      const ticket = db.tickets.find((t) => t.id === ticketId || t.code === ticketId);
      if (!ticket) return send(res, 404, { error: 'Ticket not found' });
      if (ticket.status !== 'confirmed') {
        return send(res, 409, { error: 'Perks can only be redeemed for confirmed passes' });
      }
      if (perk === 'kit') {
        ticket.kitCollected = value !== undefined ? Boolean(value) : !ticket.kitCollected;
        ticket.kitCollectedAt = ticket.kitCollected ? new Date().toISOString() : null;
      } else if (perk === 'food') {
        ticket.foodRedeemed = value !== undefined ? Boolean(value) : !ticket.foodRedeemed;
        ticket.foodRedeemedAt = ticket.foodRedeemed ? new Date().toISOString() : null;
      }
      saveDb(db);
      persistToSupabase('tickets', 'upsert', ticket);
      const ev = db.events.find((e) => e.id === ticket.eventId);
      forwardToGoogleSheets(ev, buildTicketSheetPayload(ticket, db));
      return send(res, 200, { ok: true, ticket });
    }

    // BULK PLACE / ROOM ALLOCATION (SUPERADMIN ONLY + BULK PASSWORD)
    if (req.method === 'POST' && p === '/api/tickets/bulk-place') {
      if (authUser?.role !== 'superadmin') {
        return send(res, 403, { error: 'Superadmin access required for bulk place assignment' });
      }
      if (isRateLimited(`passkey:${authUser.id}`, 10, 60_000)) {
        return send(res, 429, { error: 'Too many password attempts. Please wait a minute.' });
      }
      const body = await readJson(req);
      const password = String(body?.password || '');
      if (!password || !verifyPassword(password, BULK_MAIL_PASSWORD_HASH)) {
        return send(res, 403, { error: 'Invalid bulk password. Bulk place assignment blocked.' });
      }
      const assignedRoom = String(body?.assignedRoom || '').trim();
      if (!assignedRoom || assignedRoom.length > 100) {
        return send(res, 400, { error: 'Place / Room name is required (max 100 chars).' });
      }
      const ALLOWED_STATUSES = new Set(['all', 'confirmed', 'pending', 'waitlisted', 'cancelled']);
      const statusFilter = String(body?.statusFilter || 'confirmed').trim().toLowerCase();
      if (!ALLOWED_STATUSES.has(statusFilter)) {
        return send(res, 400, { error: 'Invalid status filter.' });
      }
      const eventId = body?.eventId ? String(body.eventId).trim() : null;
      const onlyUnassigned = Boolean(body?.onlyUnassigned);

      let updatedCount = 0;
      const updatedTickets = [];
      for (const t of db.tickets) {
        if (eventId && t.eventId !== eventId) continue;
        if (statusFilter !== 'all' && String(t.status || '').toLowerCase() !== statusFilter) continue;
        if (onlyUnassigned && String(t.assignedRoom || '').trim() !== '') continue;
        t.assignedRoom = assignedRoom;
        updatedCount++;
        updatedTickets.push(t);
      }

      if (updatedCount > 0) {
        saveDb(db);
        for (const t of updatedTickets) {
          persistToSupabase('tickets', 'upsert', t);
          const ev = db.events.find((e) => e.id === t.eventId);
          if (ev) forwardToGoogleSheets(ev, buildTicketSheetPayload(t, db));
        }
      }

      return send(res, 200, {
        ok: true,
        updatedCount,
        assignedRoom,
        statusFilter,
        tickets: db.tickets,
      });
    }

    // SUPERADMIN ATTENDANCE ALTER / REVERSAL / DELETE (BULK PASSWORD REQUIRED)
    if (req.method === 'PATCH' && p.match(/^\/api\/tickets\/[^/]+\/attendance$/)) {
      if (!isSuperAdmin) {
        return send(res, 403, { error: 'Superadmin access required to alter or reverse attendance' });
      }
      if (isRateLimited(`passkey:${authUser.id}`, 10, 60_000)) {
        return send(res, 429, { error: 'Too many password attempts. Please wait a minute.' });
      }
      const id = p.split('/')[3];
      const body = await readJson(req);
      const password = String(body?.password || '');
      if (!password || !verifyPassword(password, BULK_MAIL_PASSWORD_HASH)) {
        return send(res, 403, { error: 'Invalid bulk password. Attendance change blocked.' });
      }
      const ticket = db.tickets.find((t) => t.id === id || t.code === id);
      if (!ticket) return send(res, 404, { error: 'Ticket not found' });

      const action = String(body?.action || 'alter').trim().toLowerCase();
      if (action === 'reverse' || action === 'delete') {
        const day = body?.day ? Number(body.day) : null;
        if (day === 1) ticket.day1CheckedIn = false;
        else if (day === 2) ticket.day2CheckedIn = false;
        else if (day === 3) ticket.day3CheckedIn = false;
        else {
          ticket.day1CheckedIn = false;
          ticket.day2CheckedIn = false;
          ticket.day3CheckedIn = false;
        }
      } else {
        if (body?.day1CheckedIn !== undefined) ticket.day1CheckedIn = Boolean(body.day1CheckedIn);
        if (body?.day2CheckedIn !== undefined) ticket.day2CheckedIn = Boolean(body.day2CheckedIn);
        if (body?.day3CheckedIn !== undefined) ticket.day3CheckedIn = Boolean(body.day3CheckedIn);
      }

      ticket.checkedIn = Boolean(ticket.day1CheckedIn || ticket.day2CheckedIn || ticket.day3CheckedIn);
      if (!ticket.checkedIn) {
        ticket.checkedInAt = null;
        ticket.checkedInBy = null;
        ticket.presentMembers = [];
      }

      saveDb(db);
      persistToSupabase('tickets', 'upsert', ticket);
      const ev = db.events.find((e) => e.id === ticket.eventId);
      if (ev) forwardToGoogleSheets(ev, buildTicketSheetPayload(ticket, db));
      return send(res, 200, { ok: true, ticket });
    }

    // TICKET SEAT / ROOM ALLOCATION (SUPERVISOR / ORGANIZER)
    if (req.method === 'PATCH' && p.match(/^\/api\/tickets\/[^/]+\/seat$/)) {
      if (!isStaffPlus) return send(res, 403, { error: 'Staff access required' });
      const id = p.split('/')[3];
      const { assignedRoom, seatNumber } = await readJson(req);
      const ticket = db.tickets.find((t) => t.id === id || t.code === id);
      if (!ticket) return send(res, 404, { error: 'Ticket not found' });
      if (assignedRoom !== undefined) ticket.assignedRoom = assignedRoom;
      if (seatNumber !== undefined) ticket.seatNumber = seatNumber;
      saveDb(db);
      persistToSupabase('tickets', 'upsert', ticket);
      const ev = db.events.find((e) => e.id === ticket.eventId);
      forwardToGoogleSheets(ev, buildTicketSheetPayload(ticket, db));
      return send(res, 200, { ok: true, ticket });
    }

    // SUBMISSIONS
    if (req.method === 'POST' && p === '/api/submissions') {
      if (!authUser) return send(res, 401, { error: 'Sign in required' });
      const { eventId, roundId, content } = await readJson(req);
      const myTicket = db.tickets.find(
        (t) => t.eventId === eventId && t.userId === authUser.id
      );
      const sub = {
        id: `sub-${Date.now()}`,
        eventId,
        roundId,
        userId: authUser.id,
        userName: authUser.name,
        teamName: myTicket?.teamName ?? authUser.name,
        content,
        submittedAt: new Date().toISOString(),
      };
      db.submissions.unshift(sub);
      saveDb(db);
      persistToSupabase('submissions', 'insert', sub);
      return send(res, 201, { submission: sub });
    }

    if (req.method === 'POST' && p === '/api/submissions/grade-team') {
      if (!isJudgePlus) return send(res, 403, { error: 'Judge or Organizer access required to evaluate teams' });
      const { eventId, roundId, userId, userName, teamName, score, qualified, rubric, feedback } = await readJson(req);
      if (!eventId || !teamName) {
        return send(res, 400, { error: 'eventId and teamName are required' });
      }
      const ev = db.events.find((e) => e.id === eventId);
      const nowIso = new Date().toISOString();
      let sub = db.submissions.find(
        (s) =>
          s.eventId === eventId &&
          ((userId && s.userId === userId) || s.teamName.toLowerCase() === String(teamName).toLowerCase())
      );
      if (sub) {
        sub = {
          ...sub,
          score,
          qualified: Boolean(qualified),
          rubric: rubric || sub.rubric || {},
          feedback: feedback !== undefined ? feedback : sub.feedback || '',
          evaluatedBy: authUser.name,
          evaluatedAt: nowIso,
        };
        db.submissions = db.submissions.map((s) => (s.id === sub.id ? sub : s));
      } else {
        sub = {
          id: `sub-${Date.now()}`,
          eventId,
          roundId: roundId || ev?.rounds?.[0]?.id || 'r-eval',
          userId: userId || `team-${Date.now()}`,
          userName: userName || teamName,
          teamName,
          content: 'Direct Jury Evaluation',
          score,
          qualified: Boolean(qualified),
          rubric: rubric || {},
          feedback: feedback || '',
          evaluatedBy: authUser.name,
          evaluatedAt: nowIso,
          submittedAt: nowIso,
        };
        db.submissions.unshift(sub);
      }
      saveDb(db);
      persistToSupabase('submissions', 'upsert', sub);
      forwardToGoogleSheets(ev, buildJurySheetPayload(ev, sub));
      return send(res, 200, { ok: true, submission: sub });
    }

    if (req.method === 'PATCH' && p.startsWith('/api/submissions/')) {
      if (!isJudgePlus) return send(res, 403, { error: 'Judge or Organizer access required to evaluate submissions' });
      const id = p.split('/').pop();
      const { score, qualified, rubric, feedback } = await readJson(req);
      db.submissions = db.submissions.map((s) =>
        s.id === id
          ? {
              ...s,
              score: score !== undefined ? score : s.score,
              qualified: qualified !== undefined ? qualified : s.qualified,
              rubric: rubric !== undefined ? rubric : s.rubric,
              feedback: feedback !== undefined ? feedback : s.feedback,
              evaluatedBy: authUser.name,
              evaluatedAt: new Date().toISOString(),
            }
          : s
      );
      saveDb(db);
      const updatedSub = db.submissions.find((s) => s.id === id);
      if (updatedSub) {
        persistToSupabase('submissions', 'upsert', updatedSub);
        const ev = db.events.find((e) => e.id === updatedSub.eventId);
        forwardToGoogleSheets(ev, buildJurySheetPayload(ev, updatedSub));
      }
      return send(res, 200, { ok: true, submission: updatedSub });
    }

    // UPI CONFIG
    if (req.method === 'GET' && p === '/api/config/upi') {
      return send(res, 200, {
        upiId: process.env.BIET_UPI_ID || 'adityagobbur@ptaxis',
        upiName: process.env.BIET_UPI_NAME || 'INCEPTA',
      });
    }

    // PAYMENTS
    if (req.method === 'POST' && p === '/api/payments') {
      if (!authUser) return send(res, 401, { error: 'Authentication required' });
      if (isRateLimited(`payment:${authUser.id}`, 10, 60_000)) {
        return send(res, 429, { error: 'Too many payment submissions. Please wait a minute.' });
      }
      const { ticketId, utrNumber } = await readJson(req);
      if (!ticketId) {
        return send(res, 400, { error: 'Ticket ID is required' });
      }

      const ticket = db.tickets.find((t) => t.id === ticketId);
      if (!ticket) return send(res, 404, { error: 'Ticket not found' });

      const rawUtr = String(utrNumber || '').trim();
      const cleanUtr = rawUtr || `UPI Note: ${ticket.teamName} (${ticket.code})`;
      if (rawUtr && (rawUtr.length < 6 || rawUtr.length > 50)) {
        return send(res, 400, { error: 'Invalid UTR / Transaction ID (must be between 6 and 50 characters)' });
      }

      if (rawUtr) {
        const duplicateUtr = (db.payments || []).find(
          (pay) =>
            pay.utrNumber &&
            pay.utrNumber.toLowerCase() === cleanUtr.toLowerCase() &&
            (pay.status === 'pending' || pay.status === 'approved')
        );
        if (duplicateUtr) {
          return send(res, 409, { error: 'This UTR / Transaction ID has already been submitted.' });
        }
      }
      if (
        ticket.userId !== authUser.id &&
        (!ticket.userEmail || ticket.userEmail.toLowerCase() !== authUser.email.toLowerCase())
      ) {
        return send(res, 403, { error: 'You do not own this ticket' });
      }

      const ev = db.events.find((e) => e.id === ticket.eventId);
      const fee = getEventFee(ev, ticket.visitorType);
      if (fee <= 0) {
        return send(res, 400, { error: 'This ticket does not require payment' });
      }

      const existing = (db.payments || []).find(
        (pay) => pay.ticketId === ticketId && (pay.status === 'pending' || pay.status === 'approved')
      );
      if (existing) {
        if (existing.status === 'pending' && rawUtr && !rawUtr.startsWith('UPI Note:')) {
          existing.utrNumber = cleanUtr;
          saveDb(db);
          persistToSupabase('payments', 'upsert', existing);
          return send(res, 200, { payment: existing });
        }
        if (existing.status === 'pending' && (!rawUtr || rawUtr.startsWith('UPI Note:'))) {
          return send(res, 200, { payment: existing });
        }
        return send(res, 409, {
          error:
            existing.status === 'approved'
              ? 'Payment for this ticket has already been approved'
              : 'A payment verification request is already pending approval for this ticket',
        });
      }

      const payment = {
        id: makeUniqueId('pay'),
        ticketId: ticket.id,
        eventId: ticket.eventId,
        eventTitle: ticket.eventTitle,
        userId: authUser.id,
        userName: authUser.name,
        userEmail: authUser.email,
        teamName: ticket.teamName,
        amount: fee,
        utrNumber: cleanUtr,
        status: 'pending',
        submittedAt: new Date().toISOString(),
      };

      if (!db.payments) db.payments = [];
      db.payments.unshift(payment);
      saveDb(db);
      await persistToSupabaseAsync('tickets', 'upsert', ticket);
      await persistToSupabaseAsync('payments', 'insert', payment);
      forwardToGoogleSheets(ev, {
        type: 'payment',
        paymentId: payment.id,
        ticketId: payment.ticketId,
        code: ticket.code,
        eventTitle: payment.eventTitle,
        teamName: payment.teamName,
        userName: payment.userName,
        userEmail: payment.userEmail,
        amount: payment.amount,
        utrNumber: payment.utrNumber,
        status: payment.status,
        submittedAt: payment.submittedAt,
      });
      return send(res, 201, { payment });
    }

    if (req.method === 'GET' && p === '/api/payments') {
      if (!isPaymentViewer) return send(res, 403, { error: 'Payment Manager (Treasurer), Admin, or Superadmin access required' });
      backfillMissingPayments(db);
      return send(res, 200, { payments: db.payments || [] });
    }

    const isValidSuperAdminPassword = (password) => {
      const raw = String(password || '');
      if (!raw || !isSuperAdmin) return false;
      return verifyPassword(raw, BULK_MAIL_PASSWORD_HASH);
    };

    if (req.method === 'PATCH' && p.startsWith('/api/payments/')) {
      if (!isPaymentApprover) return send(res, 403, { error: 'Payment Manager (Treasurer) or Superadmin access required' });
      const id = p.split('/').pop();
      const { action, rejectionReason, password } = await readJson(req);
      const payment = (db.payments || []).find((pay) => pay.id === id);
      if (!payment) return send(res, 404, { error: 'Payment not found' });

      if (action === 'revert') {
        if (!isSuperAdmin) {
          return send(res, 403, { error: 'Superadmin approval with password required to revert payment records.' });
        }
        if (isRateLimited(`passkey:${authUser.id}`, 10, 60_000)) {
          return send(res, 429, { error: 'Too many password attempts. Please wait a minute.' });
        }
        if (!isValidSuperAdminPassword(password)) {
          return send(res, 403, { error: 'Invalid superadmin password / action passkey. Revert blocked.' });
        }
        if (payment.status === 'pending') {
          return send(res, 409, { error: 'Payment is already pending' });
        }
        payment.status = 'pending';
        delete payment.reviewedAt;
        delete payment.reviewedBy;
        delete payment.rejectionReason;

        const tkt = db.tickets.find((t) => t.id === payment.ticketId);
        if (tkt && tkt.status !== 'cancelled') {
          tkt.status = 'pending';
          delete tkt.passEmailSentAt;
          persistToSupabase('tickets', 'upsert', tkt);
        }
        saveDb(db);
        persistToSupabase('payments', 'upsert', payment);
        const ev = db.events.find((e) => e.id === payment.eventId);
        forwardToGoogleSheets(ev, {
          type: 'payment_review',
          paymentId: payment.id,
          code: tkt?.code || '',
          eventTitle: payment.eventTitle,
          teamName: payment.teamName,
          userName: payment.userName,
          userEmail: payment.userEmail,
          amount: payment.amount,
          utrNumber: payment.utrNumber,
          status: payment.status,
          reviewedBy: authUser.name,
          reviewedAt: new Date().toISOString(),
        });
        return send(res, 200, { ok: true, payment });
      }

      if (payment.status !== 'pending') {
        return send(res, 409, { error: `Payment has already been ${payment.status}` });
      }

      if (action === 'approve') {
        const tkt = db.tickets.find((t) => t.id === payment.ticketId);
        if (!tkt) return send(res, 404, { error: 'Linked ticket not found' });
        if (tkt.status === 'cancelled') {
          return send(res, 409, { error: 'Cannot approve payment for a cancelled ticket' });
        }
        payment.status = 'approved';
        payment.reviewedAt = new Date().toISOString();
        payment.reviewedBy = authUser.name;
        delete payment.rejectionReason;

        // Auto-confirm the corresponding ticket
        tkt.status = 'confirmed';
        persistToSupabase('tickets', 'upsert', tkt);
        saveDb(db);
        persistToSupabase('payments', 'upsert', payment);
        const ev = db.events.find((e) => e.id === payment.eventId);
        if (ev && tkt) {
          dispatchPassEmailIfNeeded(ev, tkt, db);
        }
        forwardToGoogleSheets(ev, {
          type: 'payment_review',
          paymentId: payment.id,
          code: tkt?.code || '',
          eventTitle: payment.eventTitle,
          teamName: payment.teamName,
          userName: payment.userName,
          userEmail: payment.userEmail,
          amount: payment.amount,
          utrNumber: payment.utrNumber,
          status: payment.status,
          reviewedBy: payment.reviewedBy,
          reviewedAt: payment.reviewedAt,
        });
        return send(res, 200, { ok: true, payment });
      }

      if (action === 'reject') {
        payment.status = 'rejected';
        payment.reviewedAt = new Date().toISOString();
        payment.reviewedBy = authUser.name;
        payment.rejectionReason = rejectionReason || 'Payment verification failed';
        saveDb(db);
        persistToSupabase('payments', 'upsert', payment);
        const ev = db.events.find((e) => e.id === payment.eventId);
        forwardToGoogleSheets(ev, {
          type: 'payment_review',
          paymentId: payment.id,
          eventTitle: payment.eventTitle,
          teamName: payment.teamName,
          userName: payment.userName,
          userEmail: payment.userEmail,
          amount: payment.amount,
          utrNumber: payment.utrNumber,
          status: payment.status,
          reviewedBy: payment.reviewedBy,
          reviewedAt: payment.reviewedAt,
          rejectionReason: payment.rejectionReason,
        });
        return send(res, 200, { ok: true, payment });
      }

      return send(res, 400, { error: 'Invalid action. Must be approve, reject, or revert' });
    }

    if (req.method === 'DELETE' && p.match(/^\/api\/payments\/[^/]+$/)) {
      if (!isSuperAdmin) {
        return send(res, 403, { error: 'Superadmin approval with password required to delete DB records.' });
      }
      if (isRateLimited(`passkey:${authUser.id}`, 10, 60_000)) {
        return send(res, 429, { error: 'Too many password attempts. Please wait a minute.' });
      }
      const { password } = await readJson(req);
      if (!isValidSuperAdminPassword(password)) {
        return send(res, 403, { error: 'Invalid superadmin password / action passkey. Deletion blocked.' });
      }
      const id = p.split('/').pop();
      const payment = (db.payments || []).find((pay) => pay.id === id);
      if (!payment) return send(res, 404, { error: 'Payment not found' });

      const tkt = db.tickets.find((t) => t.id === payment.ticketId);
      const evForSheet = db.events.find((e) => e.id === (tkt?.eventId || payment.eventId));
      if (evForSheet) {
        forwardToGoogleSheets(evForSheet, {
          type: 'delete_ticket',
          ticketId: tkt?.id || payment.ticketId || '',
          code: tkt?.code || '',
          teamCode: tkt?.code || '',
          teamName: tkt?.teamName || payment.teamName || '',
          paymentId: payment.id,
        });
      }
      const teamEmails = new Set(
        [
          payment.userEmail,
          tkt?.userEmail,
          ...(Array.isArray(tkt?.memberEmails) ? tkt.memberEmails : []),
        ]
          .map((em) => String(em || '').trim().toLowerCase())
          .filter(Boolean)
      );

      db.payments = (db.payments || []).filter((pay) => pay.id !== id && (!tkt || pay.ticketId !== tkt.id));
      persistToSupabase('payments', 'delete', null, id);

      if (tkt) {
        db.tickets = db.tickets.filter((t) => t.id !== tkt.id);
        persistToSupabase('tickets', 'delete', null, tkt.id);
      }

      const deletedUserIds = [];
      db.users = db.users.filter((u) => {
        const uEmail = String(u.email || '').trim().toLowerCase();
        if (u.role !== 'participant' || !teamEmails.has(uEmail)) return true;
        const hasOtherTicket = db.tickets.some(
          (other) =>
            other.userId === u.id ||
            (other.userEmail && other.userEmail.toLowerCase() === uEmail) ||
            (Array.isArray(other.memberEmails) &&
              other.memberEmails.some((m) => String(m || '').trim().toLowerCase() === uEmail))
        );
        if (hasOtherTicket) return true;
        deletedUserIds.push(u.id);
        persistToSupabase('users', 'delete', null, u.id);
        return false;
      });

      saveDb(db);
      return send(res, 200, { ok: true, deletedTicketId: tkt?.id || null, deletedUserIds });
    }

    // SUPERVISOR TECHNICAL SOS ALERTS -> ADMIN CONSOLE NOTIFICATIONS
    if (req.method === 'POST' && p === '/api/supervisor/sos') {
      if (!isStaffPlus) {
        return send(res, 403, { error: 'Staff access required to send Technical SOS' });
      }
      const { issue, room, eventId } = await readJson(req);
      const cleanIssue = String(issue || '').trim();
      if (!cleanIssue) {
        return send(res, 400, { error: 'Please describe the technical issue' });
      }
      const ev = db.events.find((e) => e.id === eventId);
      const alert = {
        id: `sos-${Date.now()}`,
        issue: cleanIssue.slice(0, 600),
        room: String(room || authUser.assignedRoom || 'Campus Venue').trim().slice(0, 120),
        eventId: ev?.id || eventId || '',
        eventTitle: ev?.title || 'INCEPTA',
        reportedBy: authUser.name,
        reportedEmail: authUser.email,
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      if (!Array.isArray(db.sosAlerts)) db.sosAlerts = [];
      db.sosAlerts.unshift(alert);
      if (db.sosAlerts.length > 100) db.sosAlerts = db.sosAlerts.slice(0, 100);
      saveDb(db);
      return send(res, 200, { ok: true, alert });
    }

    if (req.method === 'GET' && p === '/api/admin/sos') {
      if (!isAdminPlus) {
        return send(res, 403, { error: 'Administrator access required' });
      }
      return send(res, 200, { alerts: Array.isArray(db.sosAlerts) ? db.sosAlerts : [] });
    }

    if (req.method === 'PATCH' && p.startsWith('/api/admin/sos/')) {
      if (!isAdminPlus) {
        return send(res, 403, { error: 'Administrator access required' });
      }
      const sosId = p.split('/').pop();
      if (!Array.isArray(db.sosAlerts)) db.sosAlerts = [];
      const target = db.sosAlerts.find((a) => a.id === sosId);
      if (!target) return send(res, 404, { error: 'SOS alert not found' });
      target.status = 'resolved';
      target.resolvedBy = authUser.name;
      target.resolvedAt = new Date().toISOString();
      saveDb(db);
      return send(res, 200, { ok: true, alert: target });
    }

    // --- ROUND 2 C PROGRAMMING QUIZ ENDPOINTS ---
    const quizFlushTimers = new Map();
    const quizFlushStatus = new Map();

    const executeQuizFlush = (targetDb, ev) => {
      try {
        saveDb(targetDb);
        persistToSupabase('events', 'upsert', ev);
        quizFlushStatus.set(ev.id, {
          pending: false,
          lastFlushAt: new Date().toISOString(),
          lastFlushOk: true,
          lastFlushError: null,
        });
      } catch (err) {
        quizFlushStatus.set(ev.id, {
          pending: false,
          lastFlushAt: new Date().toISOString(),
          lastFlushOk: false,
          lastFlushError: err?.message || String(err),
        });
      }
    };

    const flushQuizEventNow = (targetDb, ev) => {
      if (!ev) return;
      const pending = quizFlushTimers.get(ev.id);
      if (pending) {
        clearTimeout(pending.timer);
        quizFlushTimers.delete(ev.id);
      }
      executeQuizFlush(targetDb, ev);
    };

    const scheduleQuizEventFlush = (targetDb, ev) => {
      if (!ev || quizFlushTimers.has(ev.id)) return;
      const prev = quizFlushStatus.get(ev.id) || {
        lastFlushAt: null,
        lastFlushOk: null,
        lastFlushError: null,
      };
      quizFlushStatus.set(ev.id, { ...prev, pending: true });
      const timer = setTimeout(() => {
        quizFlushTimers.delete(ev.id);
        executeQuizFlush(targetDb, ev);
      }, 5000);
      quizFlushTimers.set(ev.id, { timer, db: targetDb, ev });
    };
    if (req.method === 'POST' && p === '/api/volunteers/register') {
      const body = await readJson(req);
      const name = String(body.name || '').trim();
      const usn = String(body.usn || '').trim().toUpperCase();
      const email = String(body.email || '').trim().toLowerCase();
      const mobile = String(body.mobile || '').replace(/\D/g, '');
      if (name.length < 2) return send(res, 400, { error: 'Name is required.' });
      if (usn.length < 3) return send(res, 400, { error: 'USN is required.' });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return send(res, 400, { error: 'Valid email is required.' });
      if (mobile.length !== 10) return send(res, 400, { error: 'Valid 10-digit mobile number is required.' });
      const mainEv = db.events.find((e) => e.id === 'evt-hackbiet') ?? db.events[0];
      if (mainEv && !Array.isArray(mainEv.rounds)) mainEv.rounds = [];
      const hostRound = mainEv?.rounds?.[0];
      if (hostRound && !Array.isArray(hostRound.volunteerRegistrations)) hostRound.volunteerRegistrations = [];
      if (!Array.isArray(db.volunteerRegistrations)) db.volunteerRegistrations = [];
      const entry = {
        id: makeUniqueId('vr'),
        name,
        usn,
        email,
        mobile,
        className: String(body.className || '').trim(),
        section: String(body.section || '').trim(),
        department: String(body.department || '').trim(),
        createdAt: new Date().toISOString(),
      };
      if (hostRound) {
        hostRound.volunteerRegistrations.push(entry);
        persistToSupabase('events', 'upsert', mainEv);
        const sbUrl = (process.env.PRIMARY_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
        const sbKey = process.env.PRIMARY_SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.PRIMARY_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
        if (sbUrl && sbKey) {
          void fetch(`${sbUrl}/rest/v1/volunteer_certificate_intake`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              apikey: sbKey,
              Authorization: `Bearer ${sbKey}`,
              Prefer: 'return=minimal',
            },
            body: JSON.stringify({
              id: entry.id,
              name: entry.name,
              email: entry.email,
              phone: entry.mobile,
              usn: entry.usn,
              submitted_at: entry.createdAt,
            }),
          })
            .then(async (r) => {
              if (!r.ok) {
                console.warn('[supabase] volunteer_certificate_intake insert HTTP', r.status, await r.text());
              }
            })
            .catch((err) => console.warn('[supabase] volunteer_certificate_intake insert:', err.message));
        }
        forwardToGoogleSheets(mainEv, {
          type: 'volunteer_registration',
          ...entry,
        });
      } else {
        db.volunteerRegistrations.push(entry);
      }
      saveDb(db);
      return send(res, 201, { ok: true, registration: entry });
    }

    if (req.method === 'GET' && p === '/api/volunteers/registrations') {
      if (!isAdminPlus) return send(res, 403, { error: 'Admin access required' });
      const mainEv = db.events.find((e) => e.id === 'evt-hackbiet') ?? db.events[0];
      const hostRound = mainEv?.rounds?.[0];
      const combined = [
        ...(Array.isArray(hostRound?.volunteerRegistrations) ? hostRound.volunteerRegistrations : []),
        ...(Array.isArray(mainEv?.volunteerRegistrations) ? mainEv.volunteerRegistrations : []),
        ...(Array.isArray(db.volunteerRegistrations) ? db.volunteerRegistrations : []),
        ...(Array.isArray(db.volunteerCertificateIntake) ? db.volunteerCertificateIntake : []),
      ];
      const seen = new Set();
      const list = [];
      for (const v of combined) {
        const em = String(v?.email || '').trim().toLowerCase();
        if (em && seen.has(em)) continue;
        if (em) seen.add(em);
        list.push(v);
      }
      return send(res, 200, { registrations: list });
    }

    if (req.method === 'PATCH' && p.startsWith('/api/volunteers/registrations/')) {
      if (!isAdminPlus) return send(res, 403, { error: 'Admin access required' });
      const body = await readJson(req);
      const lockFail = checkAdminLockPassword(body.password);
      if (lockFail) return send(res, lockFail.status, { error: lockFail.error });
      const id = p.split('/').pop();
      const mainEv = db.events.find((e) => e.id === 'evt-hackbiet') ?? db.events[0];
      const hostRound = mainEv?.rounds?.[0];
      const list = Array.isArray(hostRound?.volunteerRegistrations)
        ? hostRound.volunteerRegistrations
        : (db.volunteerRegistrations = Array.isArray(db.volunteerRegistrations) ? db.volunteerRegistrations : []);
      const idx = list.findIndex((v) => v.id === id);
      if (idx === -1) return send(res, 404, { error: 'Volunteer registration not found' });
      const cur = list[idx];
      list[idx] = {
        ...cur,
        ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
        ...(body.usn !== undefined ? { usn: String(body.usn).trim().toUpperCase() } : {}),
        ...(body.email !== undefined ? { email: String(body.email).trim().toLowerCase() } : {}),
        ...(body.mobile !== undefined ? { mobile: String(body.mobile).replace(/\D/g, '') } : {}),
        ...(body.className !== undefined ? { className: String(body.className).trim() } : {}),
        ...(body.section !== undefined ? { section: String(body.section).trim() } : {}),
        ...(body.department !== undefined ? { department: String(body.department).trim() } : {}),
      };
      const oldVolEmail = String(cur.email || '').trim().toLowerCase();
      const newVolEmail = String(list[idx].email || '').trim().toLowerCase();
      if (cur.name !== list[idx].name || oldVolEmail !== newVolEmail) {
        for (const reqItem of (mainEv?.certificateRequests || [])) {
          if (!Array.isArray(reqItem.customRecipients)) continue;
          let touched = false;
          for (const cr of reqItem.customRecipients) {
            const crEm = String(cr?.email || '').trim().toLowerCase();
            if (crEm === oldVolEmail || crEm === newVolEmail) {
              cr.name = list[idx].name;
              cr.email = newVolEmail;
              delete cr.sentAt;
              touched = true;
            }
          }
          if (touched) {
            delete reqItem.emailsSentAt;
            delete reqItem.sendingInProgress;
          }
        }
      }
      saveDb(db);
      if (mainEv) persistToSupabase('events', 'upsert', mainEv);
      return send(res, 200, { ok: true, registration: list[idx] });
    }

    if (req.method === 'DELETE' && p.startsWith('/api/volunteers/registrations/')) {
      if (!isAdminPlus) return send(res, 403, { error: 'Admin access required' });
      const body = await readJson(req);
      const lockFail = checkAdminLockPassword(body.password);
      if (lockFail) return send(res, lockFail.status, { error: lockFail.error });
      const id = p.split('/').pop();
      const mainEv = db.events.find((e) => e.id === 'evt-hackbiet') ?? db.events[0];
      const hostRound = mainEv?.rounds?.[0];
      if (hostRound && Array.isArray(hostRound.volunteerRegistrations)) {
        const before = hostRound.volunteerRegistrations.length;
        hostRound.volunteerRegistrations = hostRound.volunteerRegistrations.filter((v) => v.id !== id);
        if (hostRound.volunteerRegistrations.length === before) {
          return send(res, 404, { error: 'Volunteer registration not found' });
        }
        saveDb(db);
        persistToSupabase('events', 'upsert', mainEv);
        return send(res, 200, { ok: true });
      }
      if (!Array.isArray(db.volunteerRegistrations)) db.volunteerRegistrations = [];
      const before = db.volunteerRegistrations.length;
      db.volunteerRegistrations = db.volunteerRegistrations.filter((v) => v.id !== id);
      if (db.volunteerRegistrations.length === before) {
        return send(res, 404, { error: 'Volunteer registration not found' });
      }
      saveDb(db);
      return send(res, 200, { ok: true });
    }

    if (req.method === 'GET' && p === '/api/verify') {
      const code = String(url.searchParams.get('code') || '').trim().toUpperCase();
      const cert = String(url.searchParams.get('cert') || '').trim();
      if (!code) return send(res, 400, { verified: false, error: 'Team code or Certificate ID is required.' });
      let ticket = db.tickets.find(
        (t) => t.code?.toUpperCase() === code || t.id?.toUpperCase() === code
      );
      let certMemberName = '';
      let matchedCertId = cert;
      const certLookup = cert || (/^\d{7,9}$/.test(code) ? code : '');
      if (!ticket && certLookup) {
        for (const t of db.tickets) {
          const recips = getTicketRecipients(t);
          for (let i = 0; i < recips.length; i++) {
            const mName = String(recips[i].name || '').trim();
            const h = crypto.createHash('sha256').update(`${t.code}:${mName}:${i + 1}`).digest();
            const numId = String((h.readUInt32BE(0) % 90000000) + 10000000);
            if (numId === certLookup) {
              ticket = t;
              certMemberName = mName;
              matchedCertId = numId;
              break;
            }
          }
          if (ticket) break;
        }
      }
      if (!ticket && certLookup) {
        const mainEv = db.events.find((e) => e.id === 'evt-hackbiet') ?? db.events[0];
        const hostRound = mainEv?.rounds?.[0];
        const volList = [
          ...(Array.isArray(db.volunteerCertificateIntake) ? db.volunteerCertificateIntake : []),
          ...(Array.isArray(hostRound?.volunteerRegistrations) ? hostRound.volunteerRegistrations : []),
          ...(Array.isArray(mainEv?.volunteerRegistrations) ? mainEv.volunteerRegistrations : []),
          ...(Array.isArray(db.volunteerRegistrations) ? db.volunteerRegistrations : []),
        ];
        for (const v of volList) {
          const vName = String(v.name || '').trim();
          const vKey = String(v.id || v.usn || v.email || '').trim();
          if (!vName || !vKey) continue;
          const h = crypto.createHash('sha256').update(`${vKey}:${vName}:1`).digest();
          const numId = String((h.readUInt32BE(0) % 90000000) + 10000000);
          const hVol = crypto.createHash('sha256').update(`VOLUNTEER:${vName}:1`).digest();
          const numIdVol = String((hVol.readUInt32BE(0) % 90000000) + 10000000);
          if (numId === certLookup || numIdVol === certLookup || vKey.toUpperCase() === code) {
            return send(res, 200, {
              verified: true,
              code: v.usn || v.id || 'VOLUNTEER',
              teamName: 'INCEPTA Volunteer',
              members: [vName],
              certId: numIdVol === certLookup ? numIdVol : numId,
              certMemberName: vName,
              certificateTitle: 'Volunteer Certificate',
              eventTitle: mainEv?.title || 'INCEPTA',
              status: 'confirmed',
            });
          }
        }
      }
      if (!ticket) {
        return send(res, 404, { verified: false, error: 'This team or certificate is not registered in our records.' });
      }
      const membersList =
        Array.isArray(ticket.members) && ticket.members.length > 0
          ? ticket.members
          : [ticket.userName].filter(Boolean);
      if (certLookup && !certMemberName) {
        const recips = getTicketRecipients(ticket);
        for (let i = 0; i < recips.length; i++) {
          const mName = String(recips[i].name || '').trim();
          const h = crypto.createHash('sha256').update(`${ticket.code}:${mName}:${i + 1}`).digest();
          const numId = String((h.readUInt32BE(0) % 90000000) + 10000000);
          if (numId === certLookup) {
            certMemberName = mName;
            matchedCertId = numId;
            break;
          }
        }
      }
      const ev = db.events.find((e) => e.id === ticket.eventId);
      const approvedReqs = (ev?.certificateRequests || []).filter(
        (r) => r.status === 'approved' && Array.isArray(r.teamCodes) && r.teamCodes.includes(ticket.code)
      );
      const certificateTitle =
        approvedReqs.length > 0 ? 'Participation Certificate' : '';
      return send(res, 200, {
        verified: true,
        code: ticket.code,
        teamName: ticket.teamName,
        members: membersList,
        certId: matchedCertId || undefined,
        certMemberName: certMemberName || undefined,
        certificateTitle: certificateTitle || undefined,
        eventTitle: ticket.eventTitle,
        status: ticket.status,
      });
    }

    if (req.method === 'GET' && p === '/api/quiz/state') {
      if (!authUser) return send(res, 401, { error: 'Please sign in to access the quiz.' });
      const eventId = url.searchParams.get('eventId') || 'evt-hackbiet';
      const roundId = url.searchParams.get('roundId') || 'r-incepta-2';
      const teamCode = String(url.searchParams.get('teamCode') || '').trim().toUpperCase();
      const { ev, round } = findQuizEventAndRound(db, eventId, roundId);
      if (!ev || !round) return send(res, 404, { error: 'Quiz round not found.' });

      const ticket = db.tickets.find(
        (t) =>
          t.eventId === ev.id &&
          t.status === 'confirmed' &&
          (!teamCode || t.code.toUpperCase() === teamCode) &&
          (t.userId === authUser.id || (t.userEmail && t.userEmail.toLowerCase() === authUser.email.toLowerCase()))
      );
      const attempt = ticket
        ? round.quizAttempts.find((a) => a.ticketId === ticket.id) || null
        : null;

      const confirmedTickets = db.tickets.filter(
        (t) => t.eventId === ev.id && t.status === 'confirmed'
      );
      const registeredTeamsCount = confirmedTickets.length;
      const startedTicketIds = new Set(round.quizAttempts.map((a) => a.ticketId));
      const notStartedTeams = confirmedTickets
        .filter((t) => !startedTicketIds.has(t.id))
        .map((t) => ({
          ticketId: t.id,
          teamCode: t.code,
          teamName: t.teamName,
          leaderName: t.leaderName,
        }));
      const dbFlushStatus = quizFlushStatus.get(ev.id) || {
        pending: quizFlushTimers.has(ev.id),
        lastFlushAt: null,
        lastFlushOk: null,
        lastFlushError: null,
      };

      return send(res, 200, {
        eventId: ev.id,
        roundId: round.id,
        roundTitle: round.title,
        roundStatus: round.status,
        durationMinutes: round.durationMinutes,
        remainingSeconds: getRoundRemainingSecNow(round),
        registeredTeamsCount,
        notStartedTeams,
        dbFlushStatus,
        startedAt: round.startedAt || null,
        totalQuestions: round.quizQuestions.length,
        teamVerified: Boolean(ticket),
        teamCode: ticket?.code || null,
        teamName: ticket?.teamName || null,
        attemptStatus: attempt?.status || 'not_started',
        violations: attempt?.violations || 0,
        terminatedByViolation: Boolean(attempt?.terminatedByViolation),
        submittedAt: attempt?.submittedAt || null,
        answers: attempt?.answers || {},
        questions:
          ticket && round.status === 'live' && attempt && attempt.status === 'in_progress'
            ? buildClientQuizQuestions(round.quizQuestions, ticket.id)
            : [],
      });
    }

    if (req.method === 'POST' && p === '/api/quiz/enter') {
      if (!authUser) return send(res, 401, { error: 'Please sign in first.' });
      const { eventId, roundId, teamCode } = await readJson(req);
      const cleanCode = String(teamCode || '').trim().toUpperCase();
      if (!cleanCode) return send(res, 400, { error: 'Enter your Team ID / Code (e.g. INC-1234).' });

      const { ev, round } = findQuizEventAndRound(db, eventId, roundId);
      if (!ev || !round) return send(res, 404, { error: 'Quiz round not found.' });

      const ticket = db.tickets.find(
        (t) => t.eventId === ev.id && t.code.toUpperCase() === cleanCode
      );
      if (!ticket) return send(res, 404, { error: `Team Code "${cleanCode}" not found for this event.` });
      if (ticket.status !== 'confirmed') {
        return send(res, 403, { error: `Team "${ticket.teamName}" pass is ${ticket.status}. Only confirmed teams can enter.` });
      }
      const isLeader =
        ticket.userId === authUser.id ||
        (ticket.userEmail && ticket.userEmail.toLowerCase() === authUser.email.toLowerCase());
      if (!isLeader) {
        return send(res, 403, { error: 'Only the registered Team Leader can open the quiz for your team.' });
      }
      if (round.quizQuestions.length === 0) {
        return send(res, 409, { error: 'Quiz questions have not been published yet. Please wait for Superadmin.' });
      }

      let attempt = round.quizAttempts.find((a) => a.ticketId === ticket.id);
      if (!attempt) {
        attempt = {
          ticketId: ticket.id,
          teamCode: ticket.code,
          teamName: ticket.teamName,
          leaderName: ticket.userName,
          userId: ticket.userId,
          status: 'in_progress',
          answers: {},
          violations: 0,
          terminatedByViolation: false,
          startedAt: new Date().toISOString(),
          submittedAt: null,
          score: null,
          correctCount: 0,
        };
        round.quizAttempts.push(attempt);
        saveDb(db);
        persistToSupabase('events', 'upsert', ev);
      }

      return send(res, 200, {
        ok: true,
        eventId: ev.id,
        roundId: round.id,
        roundTitle: round.title,
        roundStatus: round.status,
        durationMinutes: round.durationMinutes,
        remainingSeconds: getRoundRemainingSecNow(round),
        teamCode: ticket.code,
        teamName: ticket.teamName,
        attemptStatus: attempt.status,
        violations: attempt.violations,
        terminatedByViolation: Boolean(attempt.terminatedByViolation),
        submittedAt: attempt.submittedAt || null,
        answers: attempt.answers || {},
        questions:
          round.status === 'live' && attempt.status === 'in_progress'
            ? buildClientQuizQuestions(round.quizQuestions, ticket.id)
            : [],
      });
    }

    if (req.method === 'POST' && p === '/api/quiz/answer') {
      if (!authUser) return send(res, 401, { error: 'Unauthorized' });
      const { eventId, roundId, teamCode, questionId, optionIndex } = await readJson(req);
      const { ev, round } = findQuizEventAndRound(db, eventId, roundId);
      if (!ev || !round) return send(res, 404, { error: 'Quiz not found' });
      if (round.status !== 'live') return send(res, 409, { error: `Quiz is currently ${round.status}.` });

      const cleanCode = String(teamCode || '').trim().toUpperCase();
      const attempt = round.quizAttempts.find(
        (a) => a.teamCode.toUpperCase() === cleanCode && a.userId === authUser.id
      );
      if (!attempt) return send(res, 404, { error: 'Active attempt not found' });
      if (attempt.status === 'submitted') return send(res, 409, { error: 'Quiz already submitted' });

      if (typeof optionIndex === 'number' && optionIndex >= 0 && optionIndex < 4) {
        if (!attempt.answers) attempt.answers = {};
        attempt.answers[String(questionId)] = optionIndex;
        scheduleQuizEventFlush(db, ev);
      }
      return send(res, 200, { ok: true, answeredCount: Object.keys(attempt.answers || {}).length });
    }

    if (req.method === 'POST' && p === '/api/quiz/violation') {
      if (!authUser) return send(res, 401, { error: 'Unauthorized' });
      const { eventId, roundId, teamCode, reason } = await readJson(req);
      const { ev, round } = findQuizEventAndRound(db, eventId, roundId);
      if (!ev || !round) return send(res, 404, { error: 'Quiz not found' });

      const cleanCode = String(teamCode || '').trim().toUpperCase();
      const attempt = round.quizAttempts.find(
        (a) => a.teamCode.toUpperCase() === cleanCode && a.userId === authUser.id
      );
      if (!attempt) return send(res, 404, { error: 'Attempt not found' });
      if (attempt.status === 'submitted') {
        return send(res, 200, { ok: true, violations: attempt.violations, locked: true, submittedAt: attempt.submittedAt });
      }

      attempt.violations = (Number(attempt.violations) || 0) + 1;
      attempt.lastViolationReason = String(reason || 'Left fullscreen / switched tab').slice(0, 120);
      let locked = false;
      if (attempt.violations >= 2) {
        gradeAndFinalizeQuizAttempt(db, ev, round, attempt, { terminatedByViolation: true });
        locked = true;
        flushQuizEventNow(db, ev);
      } else {
        scheduleQuizEventFlush(db, ev);
      }
      return send(res, 200, {
        ok: true,
        violations: attempt.violations,
        locked,
        submittedAt: attempt.submittedAt || null,
      });
    }

    if (req.method === 'POST' && p === '/api/quiz/submit') {
      if (!authUser) return send(res, 401, { error: 'Unauthorized' });
      const { eventId, roundId, teamCode, answers } = await readJson(req);
      const { ev, round } = findQuizEventAndRound(db, eventId, roundId);
      if (!ev || !round) return send(res, 404, { error: 'Quiz not found' });

      const cleanCode = String(teamCode || '').trim().toUpperCase();
      const attempt = round.quizAttempts.find(
        (a) => a.teamCode.toUpperCase() === cleanCode && a.userId === authUser.id
      );
      if (!attempt) return send(res, 404, { error: 'Attempt not found' });

      if (attempt.status !== 'submitted') {
        if (answers && typeof answers === 'object') {
          attempt.answers = { ...(attempt.answers || {}), ...answers };
        }
        gradeAndFinalizeQuizAttempt(db, ev, round, attempt, { terminatedByViolation: false });
        flushQuizEventNow(db, ev);
      }

      const timeTakenSeconds =
        attempt.startedAt && attempt.submittedAt
          ? Math.max(0, Math.floor((Date.parse(attempt.submittedAt) - Date.parse(attempt.startedAt)) / 1000))
          : 0;
      return send(res, 200, {
        ok: true,
        submittedAt: attempt.submittedAt,
        timeTakenSeconds,
      });
    }

    if (req.method === 'GET' && p === '/api/quiz/admin') {
      if (!isOrganizerPlus) return send(res, 403, { error: 'Organizer or Superadmin access required' });
      const eventId = url.searchParams.get('eventId') || 'evt-hackbiet';
      const roundId = url.searchParams.get('roundId') || 'r-incepta-2';
      const { ev, round } = findQuizEventAndRound(db, eventId, roundId);
      if (!ev || !round) return send(res, 404, { error: 'Quiz round not found' });

      const confirmedTickets = db.tickets.filter(
        (t) => t.eventId === ev.id && t.status === 'confirmed'
      );
      const registeredTeamsCount = confirmedTickets.length;
      const startedTicketIds = new Set(round.quizAttempts.map((a) => a.ticketId));
      const notStartedTeams = confirmedTickets
        .filter((t) => !startedTicketIds.has(t.id))
        .map((t) => ({
          ticketId: t.id,
          teamCode: t.code,
          teamName: t.teamName,
          leaderName: t.leaderName,
        }));
      const dbFlushStatus = quizFlushStatus.get(ev.id) || {
        pending: quizFlushTimers.has(ev.id),
        lastFlushAt: null,
        lastFlushOk: null,
        lastFlushError: null,
      };

      return send(res, 200, {
        eventId: ev.id,
        roundId: round.id,
        roundTitle: round.title,
        roundStatus: round.status,
        durationMinutes: round.durationMinutes,
        remainingSeconds: getRoundRemainingSecNow(round),
        registeredTeamsCount,
        notStartedTeams,
        dbFlushStatus,
        questions: isSuperAdmin
          ? round.quizQuestions
          : round.quizQuestions.map(({ correctIndex: _, ...q }) => q),
        attempts: round.quizAttempts.map((a) => ({
          ticketId: a.ticketId,
          teamCode: a.teamCode,
          teamName: a.teamName,
          leaderName: a.leaderName,
          status: a.status,
          violations: a.violations || 0,
          terminatedByViolation: Boolean(a.terminatedByViolation),
          answeredCount: Object.keys(a.answers || {}).length,
          totalQuestions: round.quizQuestions.length,
          score: a.score ?? null,
          startedAt: a.startedAt,
          submittedAt: a.submittedAt || null,
        })),
      });
    }

    if (req.method === 'PUT' && p === '/api/quiz/admin/questions') {
      const body = await readJson(req);
      const lockFail = checkAdminLockPassword(body.password);
      if (lockFail) return send(res, lockFail.status, { error: lockFail.error });

      const { ev, round } = findQuizEventAndRound(db, body.eventId, body.roundId);
      if (!ev || !round) return send(res, 404, { error: 'Quiz round not found' });
      if (!Array.isArray(body.questions)) {
        return send(res, 400, { error: 'questions array is required' });
      }
      const cleanQuestions = [];
      for (let i = 0; i < body.questions.length; i++) {
        const q = body.questions[i];
        const prompt = String(q?.prompt || '').trim();
        const opts = Array.isArray(q?.options) ? q.options.map((o) => String(o || '').trim()) : [];
        const correctIdx = Number(q?.correctIndex);
        if (!prompt || opts.length !== 4 || opts.some((o) => !o) || ![0, 1, 2, 3].includes(correctIdx)) {
          return send(res, 400, {
            error: `Question ${i + 1} must have a prompt, 4 non-empty options, and correctIndex (0-3).`,
          });
        }
        cleanQuestions.push({
          id: String(q?.id || '').trim() || makeUniqueId('q'),
          prompt,
          codeSnippet: String(q?.codeSnippet || '').trim(),
          options: opts,
          correctIndex: correctIdx,
          points: Math.max(1, Number(q?.points) || 1),
        });
      }
      round.quizQuestions = cleanQuestions;
      saveDb(db);
      persistToSupabase('events', 'upsert', ev);
      return send(res, 200, { ok: true, count: cleanQuestions.length, questions: cleanQuestions });
    }

    if (req.method === 'POST' && p === '/api/quiz/admin/reset-attempt') {
      const body = await readJson(req);
      const lockFail = checkAdminLockPassword(body.password);
      if (lockFail) return send(res, lockFail.status, { error: lockFail.error });

      const { ev, round } = findQuizEventAndRound(db, body.eventId, body.roundId);
      if (!ev || !round) return send(res, 404, { error: 'Quiz round not found' });

      const targetTicketId = String(body.ticketId || '').trim();
      const targetAttempt = round.quizAttempts.find((a) => a.ticketId === targetTicketId);
      if (!targetAttempt) return send(res, 404, { error: 'Quiz attempt not found' });

      round.quizAttempts = round.quizAttempts.filter((a) => a.ticketId !== targetTicketId);
      if (Array.isArray(db.submissions)) {
        const removed = db.submissions.filter(
          (s) =>
            s.eventId === ev.id &&
            s.roundId === round.id &&
            ((targetAttempt.userId && s.userId === targetAttempt.userId) ||
              s.teamName.toLowerCase() === targetAttempt.teamName.toLowerCase())
        );
        db.submissions = db.submissions.filter((s) => !removed.includes(s));
        for (const sub of removed) {
          persistToSupabase('submissions', 'delete', null, sub.id);
        }
      }
      flushQuizEventNow(db, ev);
      return send(res, 200, { ok: true });
    }

    // BULK PASS & E-CERTIFICATE MAILING + SUPERADMIN HARD RESET
    if (req.method === 'POST' && p === '/api/admin/hard-reset') {
      if (authUser?.role !== 'superadmin') {
        return send(res, 403, { error: 'Superadmin access required for hard database reset' });
      }
      const { password, includeStaff = false } = await readJson(req);
      if (!password || !verifyPassword(String(password), BULK_MAIL_PASSWORD_HASH)) {
        return send(res, 403, { error: 'Invalid bulk-mail / action password. Hard reset blocked.' });
      }

      const wipeStaff = Boolean(includeStaff);
      const prevPayments = db.payments.length;
      const prevSubmissions = db.submissions.length;
      const prevTickets = db.tickets.length;
      const prevUsers = db.users.length;

      db.payments = [];
      db.submissions = [];
      db.tickets = [];
      db.sosAlerts = [];
      db.users = wipeStaff
        ? db.users.filter((u) => u.role === 'superadmin')
        : db.users.filter(
            (u) =>
              u.role === 'superadmin' ||
              (Boolean(u.appointedBy) && u.role !== 'participant')
          );

      const cleared = {
        payments: prevPayments,
        submissions: prevSubmissions,
        tickets: prevTickets,
        users: prevUsers - db.users.length,
      };

      saveDb(db);
      const supa = await clearDemoDataInSupabase({ includeStaff: wipeStaff });
      const failedTargets = (supa.results || []).filter((r) => !r.ok);
      if (failedTargets.length > 0) {
        return send(res, 500, {
          error: `Local DB cleared, but Supabase reset failed on: ${failedTargets
            .map((t) => `${t.name} (${t.error})`)
            .join(', ')}`,
          cleared,
          supabase: supa,
        });
      }

      return send(res, 200, { ok: true, cleared, supabase: supa });
    }

    if (req.method === 'POST' && p.match(/^\/api\/events\/[^/]+\/send-passes$/)) {
      if (!isPaymentApprover) {
        return send(res, 403, { error: 'Payment Manager (Treasurer) or Superadmin access required' });
      }
      const { password } = await readJson(req);
      if (!password || !verifyPassword(String(password), BULK_MAIL_PASSWORD_HASH)) {
        return send(res, 403, { error: 'Invalid bulk-mail password. Bulk mailing blocked.' });
      }
      if (!isMailerConfigured) {
        return send(res, 503, { error: 'SMTP_PASS is not configured on the server yet' });
      }
      const eventId = p.split('/')[3];
      const ev = db.events.find((e) => e.id === eventId);
      if (!ev) return send(res, 404, { error: 'Event not found' });
      const pendingPassTickets = db.tickets.filter(
        (t) => t.eventId === eventId && t.status === 'confirmed' && !t.passEmailSentAt
      );
      let emailsSent = 0;
      for (const t of pendingPassTickets) {
        const resMail = await sendIndividualPassesForTicket(ev, t);
        if ((resMail.sent || 0) > 0) {
          t.passEmailSentAt = new Date().toISOString();
          persistToSupabase('tickets', 'upsert', t);
        }
        emailsSent += resMail.sent || 0;
      }
      if (emailsSent > 0) saveDb(db);
      return send(res, 200, { ok: true, ticketsCount: pendingPassTickets.length, emailsSent });
    }

    if (req.method === 'POST' && p.match(/^\/api\/events\/[^/]+\/send-certificates$/)) {
      if (!isOrganizerPlus) {
        return send(res, 403, { error: 'Organizer or Admin access required' });
      }
      const { password } = await readJson(req);
      if (!password || !verifyPassword(String(password), BULK_MAIL_PASSWORD_HASH)) {
        return send(res, 403, { error: 'Invalid bulk-mail password. Bulk mailing blocked.' });
      }
      if (!isMailerConfigured) {
        return send(res, 503, { error: 'SMTP_PASS is not configured on the server yet' });
      }
      const eventId = p.split('/')[3];
      const ev = db.events.find((e) => e.id === eventId);
      if (!ev) return send(res, 404, { error: 'Event not found' });
      const approvedRequests = (ev.certificateRequests || []).filter((r) => r.status === 'approved');
      const approvedTeamCodes = new Set(
        approvedRequests.flatMap((r) => (Array.isArray(r.teamCodes) ? r.teamCodes : []))
      );
      const targets = db.tickets.filter(
        (t) =>
          t.eventId === eventId &&
          t.status === 'confirmed' &&
          !t.certificateEmailSentAt &&
          !t.certSendingInProgress &&
          approvedTeamCodes.has(t.code)
      );
      const delay = (ms) => new Promise((r) => setTimeout(r, ms));
      const pendingCustom = approvedRequests.filter(
        (r) => !r.emailsSentAt && !r.sendingInProgress && Array.isArray(r.customRecipients) && r.customRecipients.length > 0
      );
      if (targets.length === 0 && pendingCustom.length === 0) {
        return send(res, 200, { ok: true, ticketsCount: 0, emailsSent: 0 });
      }
      for (const t of targets) {
        t.certSendingInProgress = true;
      }
      for (const reqItem of pendingCustom) {
        reqItem.sendingInProgress = true;
      }
      void (async () => {
        for (const t of targets) {
          try {
            const resMail = await sendCertificatesForTicket(ev, t);
            if (Array.isArray(resMail?.issuedCerts)) {
              if (!Array.isArray(db.issuedCertificates)) db.issuedCertificates = [];
              for (const c of resMail.issuedCerts) {
                if (!db.issuedCertificates.some((x) => x.certId === c.certId)) db.issuedCertificates.push(c);
              }
            }
            if ((resMail.sent || 0) > 0) {
              t.certificateEmailSentAt = new Date().toISOString();
              delete t.pendingCertMemberIndices;
              persistToSupabase('tickets', 'upsert', t);
              saveDb(db);
            }
          } catch (err) {
            console.warn('[send-certificates] ticket error:', err?.message || err);
          }
          await delay(60_000);
        }
        const sentVolunteerEmails = new Set(
          (ev.certificateRequests || [])
            .filter((r) => Array.isArray(r.customRecipients))
            .flatMap((r) =>
              r.customRecipients
                .filter((cr) => r.emailsSentAt || cr?.sentAt)
                .map((cr) => String(cr?.email || '').trim().toLowerCase())
            )
            .filter(Boolean)
        );
        for (const reqItem of pendingCustom) {
          const matchedTpl = (ev.certificateTemplates || []).find((t) => t.id === reqItem.templateId && t.status === 'approved') || null;
          let batchSent = 0;
          for (const cr of reqItem.customRecipients) {
            if (!cr?.email || !cr?.name || cr.sentAt) continue;
            const crEmail = String(cr.email).trim().toLowerCase();
            if (sentVolunteerEmails.has(crEmail)) continue;
            try {
              const syntheticTicket = {
                id: reqItem.id,
                code: 'VOLUNTEER',
                teamName: cr.role === 'organizer' ? 'INCEPTA Organizer' : 'INCEPTA Volunteer',
                eventId,
                eventTitle: ev.title,
                userName: cr.name,
                userEmail: cr.email,
                members: [cr.name],
                memberEmails: [cr.email],
              };
              const resMail = await sendCertificatesForTicket(ev, syntheticTicket, matchedTpl);
              if (Array.isArray(resMail?.issuedCerts)) {
                if (!Array.isArray(db.issuedCertificates)) db.issuedCertificates = [];
                for (const c of resMail.issuedCerts) {
                  if (!db.issuedCertificates.some((x) => x.certId === c.certId)) db.issuedCertificates.push(c);
                }
              }
              if ((resMail.sent || 0) > 0) {
                cr.sentAt = new Date().toISOString();
                sentVolunteerEmails.add(crEmail);
                batchSent += resMail.sent || 0;
                persistToSupabase('events', 'upsert', ev);
                saveDb(db);
              }
            } catch (err) {
              console.warn('[send-certificates] custom recipient error:', err?.message || err);
            }
            await delay(60_000);
          }
          if (batchSent > 0) {
            reqItem.emailsSentAt = new Date().toISOString();
            persistToSupabase('events', 'upsert', ev);
            saveDb(db);
          }
        }
      })();
      return send(res, 200, {
        ok: true,
        queued: true,
        ticketsCount: targets.length,
        emailsSent: 0,
        message: `Queued ${targets.length} team(s) and ${pendingCustom.length} volunteer batch(es) in background (~1 per minute).`,
      });
    }

    if (req.method === 'POST' && p.match(/^\/api\/events\/[^/]+\/certificates\/test-mail$/)) {
      if (!isSuperAdmin) {
        return send(res, 403, { error: 'Superadmin access required' });
      }
      const { password } = await readJson(req);
      if (!password || !verifyPassword(String(password), BULK_MAIL_PASSWORD_HASH)) {
        return send(res, 403, { error: 'Invalid bulk-mail password. Test mail blocked.' });
      }
      if (!isMailerConfigured) {
        return send(res, 503, { error: 'SMTP_PASS is not configured on the server yet' });
      }
      const eventId = p.split('/')[3];
      const ev = db.events.find((e) => e.id === eventId);
      if (!ev) return send(res, 404, { error: 'Event not found' });
      const targetTicket = db.tickets.find(
        (t) =>
          t.eventId === eventId &&
          String(t.teamName || '').trim().toLowerCase() === 'team organizers'
      );
      if (!targetTicket) {
        return send(res, 404, { error: 'Team "Team Organizers" not found for this event.' });
      }
      const approvedTemplates = (ev.certificateTemplates || []).filter((t) => t.status === 'approved');
      const members = Array.isArray(targetTicket.members) && targetTicket.members.length > 0
        ? targetTicket.members
        : [targetTicket.userName].filter(Boolean);
      void (async () => {
        try {
          if (approvedTemplates.length > 0) {
            for (const tpl of approvedTemplates) {
              const resMail = await sendCertificatesForTicket(ev, targetTicket, tpl);
              if (Array.isArray(resMail?.issuedCerts)) {
                if (!Array.isArray(db.issuedCertificates)) db.issuedCertificates = [];
                for (const c of resMail.issuedCerts) {
                  if (!db.issuedCertificates.some((x) => x.certId === c.certId)) db.issuedCertificates.push(c);
                }
              }
            }
          } else {
            const resMail = await sendCertificatesForTicket(ev, targetTicket);
            if (Array.isArray(resMail?.issuedCerts)) {
              if (!Array.isArray(db.issuedCertificates)) db.issuedCertificates = [];
              for (const c of resMail.issuedCerts) {
                if (!db.issuedCertificates.some((x) => x.certId === c.certId)) db.issuedCertificates.push(c);
              }
            }
          }
          saveDb(db);
        } catch (err) {
          console.warn('[test-mail] error:', err?.message || err);
        }
      })();
      return send(res, 200, {
        ok: true,
        teamName: targetTicket.teamName,
        members,
        emailsSent: members.length * Math.max(1, approvedTemplates.length),
      });
    }

    // CERTIFICATE TEMPLATES & ISSUANCE APPROVAL WORKFLOW
    if (req.method === 'POST' && p.match(/^\/api\/events\/[^/]+\/certificates\/templates$/)) {
      if (!isCertificateIssuerPlus) {
        return send(res, 403, { error: 'Certificate Issuer or Superadmin access required' });
      }
      const eventId = p.split('/')[3];
      const ev = db.events.find((e) => e.id === eventId);
      if (!ev) return send(res, 404, { error: 'Event not found' });

      const body = await readJson(req);
      const name = String(body?.name || '').trim();
      const category = String(body?.category || 'participation').trim();
      const description = String(body?.description || '').trim();
      const templateUrl = String(body?.templateUrl || '').trim();
      if (!name || name.length > 100) {
        return send(res, 400, { error: 'Template name is required (max 100 chars).' });
      }
      if (!templateUrl || templateUrl.length > 700_000) {
        return send(res, 400, { error: 'Template file/URL is required (max 500KB).' });
      }
      if (!Array.isArray(ev.certificateTemplates)) ev.certificateTemplates = [];
      const tpl = {
        id: `tpl-${Date.now()}`,
        name,
        category,
        description,
        templateUrl,
        uploadedBy: authUser.name,
        uploadedByEmail: authUser.email,
        uploadedAt: new Date().toISOString(),
        status: 'pending_approval',
      };
      ev.certificateTemplates.unshift(tpl);
      saveDb(db);
      persistToSupabase('events', 'upsert', ev);
      return send(res, 201, { ok: true, template: tpl, event: ev });
    }

    if (req.method === 'POST' && p.match(/^\/api\/events\/[^/]+\/certificates\/requests$/)) {
      if (!isCertificateIssuerPlus) {
        return send(res, 403, { error: 'Certificate Issuer or Superadmin access required' });
      }
      const eventId = p.split('/')[3];
      const ev = db.events.find((e) => e.id === eventId);
      if (!ev) return send(res, 404, { error: 'Event not found' });

      const body = await readJson(req);
      const templateId = String(body?.templateId || '').trim();
      const tpl = (ev.certificateTemplates || []).find((t) => t.id === templateId);
      if (!tpl) {
        return send(res, 400, { error: 'Valid certificate template is required.' });
      }
      const teamCodes = Array.isArray(body?.teamCodes)
        ? body.teamCodes.map((c) => String(c || '').trim()).filter(Boolean)
        : [];
      const rawCustom = Array.isArray(body?.customRecipients) ? body.customRecipients : [];
      const customRecipients = rawCustom
        .map((c) => ({
          name: String(c?.name || '').trim().slice(0, 120),
          email: String(c?.email || '').trim().toLowerCase(),
          role: String(c?.role || 'volunteer').trim().slice(0, 40),
        }))
        .filter((c) => c.name && EMAIL_FORMAT_RE.test(c.email));

      if (teamCodes.length === 0 && customRecipients.length === 0) {
        return send(res, 400, { error: 'Select at least one team or add an Organizer/Volunteer recipient.' });
      }
      const note = String(body?.note || '').trim().slice(0, 300);
      const rawUpdates = Array.isArray(body?.recipientUpdates) ? body.recipientUpdates : [];
      const recipientUpdates = rawUpdates
        .map((u) => ({
          ticketId: String(u?.ticketId || '').trim(),
          teamCode: String(u?.teamCode || '').trim(),
          memberIndex: Number(u?.memberIndex ?? 0),
          newName: String(u?.newName || '').trim().slice(0, 120),
          newEmail: String(u?.newEmail || '').trim().toLowerCase(),
        }))
        .filter((u) => (u.ticketId || u.teamCode) && (u.newName || (u.newEmail && EMAIL_FORMAT_RE.test(u.newEmail))));

      if (!Array.isArray(ev.certificateRequests)) ev.certificateRequests = [];
      const reqItem = {
        id: `certreq-${Date.now()}`,
        templateId: tpl.id,
        templateName: tpl.name,
        category: tpl.category,
        teamCodes,
        customRecipients,
        recipientUpdates,
        note,
        requestedBy: authUser.name,
        requestedByEmail: authUser.email,
        requestedAt: new Date().toISOString(),
        status: 'pending_approval',
      };
      ev.certificateRequests.unshift(reqItem);
      saveDb(db);
      persistToSupabase('events', 'upsert', ev);
      return send(res, 201, { ok: true, request: reqItem, event: ev });
    }

    if (req.method === 'PATCH' && p.match(/^\/api\/events\/[^/]+\/certificates\/requests\/[^/]+$/)) {
      if (!isCertificateIssuerPlus) {
        return send(res, 403, { error: 'Certificate Issuer or Superadmin access required' });
      }
      const parts = p.split('/');
      const eventId = parts[3];
      const reqId = parts[6];
      const ev = db.events.find((e) => e.id === eventId);
      if (!ev) return send(res, 404, { error: 'Event not found' });
      const reqItem = (ev.certificateRequests || []).find((r) => r.id === reqId);
      if (!reqItem) return send(res, 404, { error: 'Certificate request not found' });

      const body = await readJson(req);
      if (isSuperAdmin) {
        const password = String(body?.password || '');
        if (!password || !verifyPassword(password, BULK_MAIL_PASSWORD_HASH)) {
          return send(res, 403, { error: 'Invalid bulk password. Edit blocked.' });
        }
      } else if (reqItem.status !== 'pending_approval') {
        return send(res, 403, { error: 'Only pending requests can be edited by Certificate Issuer.' });
      }

      if (Array.isArray(body?.customRecipients)) {
        reqItem.customRecipients = body.customRecipients
          .map((c) => ({
            name: String(c?.name || '').trim().slice(0, 120),
            email: String(c?.email || '').trim().toLowerCase(),
            role: String(c?.role || 'volunteer').trim().slice(0, 40),
          }))
          .filter((c) => c.name && EMAIL_FORMAT_RE.test(c.email));
      }
      if (body?.note !== undefined) {
        reqItem.note = String(body.note || '').trim().slice(0, 300);
      }
      saveDb(db);
      persistToSupabase('events', 'upsert', ev);
      return send(res, 200, { ok: true, request: reqItem, event: ev });
    }

    if (req.method === 'PATCH' && p.match(/^\/api\/events\/[^/]+\/certificates\/approve$/)) {
      if (!isSuperAdmin) {
        return send(res, 403, { error: 'Superadmin access required to approve or reject certificates' });
      }
      if (isRateLimited(`passkey:${authUser.id}`, 10, 60_000)) {
        return send(res, 429, { error: 'Too many password attempts. Please wait a minute.' });
      }
      const body = await readJson(req);
      const password = String(body?.password || '');
      if (!password || !verifyPassword(password, BULK_MAIL_PASSWORD_HASH)) {
        return send(res, 403, { error: 'Invalid bulk password. Certificate approval blocked.' });
      }
      const eventId = p.split('/')[3];
      const ev = db.events.find((e) => e.id === eventId);
      if (!ev) return send(res, 404, { error: 'Event not found' });

      const targetType = String(body?.targetType || '').trim(); // 'template' | 'request'
      const targetId = String(body?.targetId || '').trim();
      const action = String(body?.action || '').trim(); // 'approve' | 'reject'
      const reason = String(body?.reason || '').trim().slice(0, 300);
      if (!['template', 'request'].includes(targetType) || !['approve', 'reject'].includes(action)) {
        return send(res, 400, { error: 'Invalid targetType or action.' });
      }
      const list = targetType === 'template' ? (ev.certificateTemplates || []) : (ev.certificateRequests || []);
      const item = list.find((x) => x.id === targetId);
      if (!item) return send(res, 404, { error: 'Certificate item not found.' });

      item.status = action === 'approve' ? 'approved' : 'rejected';
      item.reviewedBy = authUser.name;
      item.reviewedAt = new Date().toISOString();
      if (action === 'reject' && reason) item.rejectionReason = reason;

      if (targetType === 'request' && action === 'approve' && Array.isArray(item.recipientUpdates)) {
        for (const upd of item.recipientUpdates) {
          const tkt = db.tickets.find(
            (t) => (upd.ticketId && t.id === upd.ticketId) || (upd.teamCode && t.code === upd.teamCode)
          );
          if (!tkt) continue;
          const idx = Math.max(0, Number(upd.memberIndex || 0));
          if (upd.newName) {
            if (idx === 0) tkt.userName = upd.newName;
            if (!Array.isArray(tkt.members)) tkt.members = [];
            tkt.members[idx] = upd.newName;
          }
          if (upd.newEmail && EMAIL_FORMAT_RE.test(upd.newEmail)) {
            if (idx === 0) tkt.userEmail = upd.newEmail;
            if (!Array.isArray(tkt.memberEmails)) tkt.memberEmails = [];
            tkt.memberEmails[idx] = upd.newEmail;
          }
          if (!Array.isArray(tkt.pendingCertMemberIndices)) tkt.pendingCertMemberIndices = [];
          if (!tkt.pendingCertMemberIndices.includes(idx)) tkt.pendingCertMemberIndices.push(idx);
          delete tkt.certificateEmailSentAt;
          delete tkt.certSendingInProgress;
          persistToSupabase('tickets', 'upsert', tkt);
        }
      }

      saveDb(db);
      persistToSupabase('events', 'upsert', ev);
      return send(res, 200, { ok: true, item, event: ev });
    }

    if (req.method === 'POST' && p.match(/^\/api\/events\/[^/]+\/certificates\/delete$/)) {
      if (!isSuperAdmin) {
        return send(res, 403, { error: 'Superadmin access required' });
      }
      const eventId = p.split('/')[3];
      const body = await readJson(req);
      const password = String(body?.password || '');
      if (!password || !verifyPassword(password, BULK_MAIL_PASSWORD_HASH)) {
        return send(res, 403, { error: 'Invalid bulk password. Deletion blocked.' });
      }
      const ev = db.events.find((e) => e.id === eventId);
      if (!ev) return send(res, 404, { error: 'Event not found' });

      const targetType = String(body?.targetType || '').trim();
      const targetId = String(body?.targetId || '').trim();
      if (!['template', 'request'].includes(targetType) || !targetId) {
        return send(res, 400, { error: 'Invalid targetType or targetId.' });
      }
      const list = targetType === 'template' ? (ev.certificateTemplates || []) : (ev.certificateRequests || []);
      const idx = list.findIndex((x) => x.id === targetId);
      if (idx === -1) return send(res, 404, { error: 'Certificate item not found.' });

      list.splice(idx, 1);
      saveDb(db);
      persistToSupabase('events', 'upsert', ev);
      return send(res, 200, { ok: true, event: ev });
    }

    if (req.method === 'POST' && p.match(/^\/api\/events\/[^/]+\/broadcast-mail$/)) {
      if (authUser?.role !== 'superadmin') {
        return send(res, 403, { error: 'Superadmin access required for broadcast mailing' });
      }
      if (isRateLimited(`passkey:${authUser.id}`, 10, 60_000)) {
        return send(res, 429, { error: 'Too many passkey attempts. Please wait a minute.' });
      }
      const body = await readJson(req);
      const password = String(body?.password || '');
      if (!password || !verifyPassword(password, BULK_MAIL_PASSWORD_HASH)) {
        return send(res, 403, { error: 'Invalid bulk-mail password. Broadcast mail blocked.' });
      }
      if (!isMailerConfigured) {
        return send(res, 503, { error: 'SMTP_PASS or EMAIL_WEBHOOK_URL is not configured on the server yet' });
      }
      const ALLOWED_STATUSES = new Set(['all', 'confirmed', 'pending', 'waitlisted', 'cancelled']);
      const statusFilter = String(body?.statusFilter || 'all').trim().toLowerCase();
      if (!ALLOWED_STATUSES.has(statusFilter)) {
        return send(res, 400, { error: 'Invalid status filter. Must be all, confirmed, pending, waitlisted, or cancelled.' });
      }
      const subject = String(body?.subject || '').trim();
      const message = String(body?.message || '').trim();
      if (subject.length < 2 || subject.length > 160) {
        return send(res, 400, { error: 'Subject must be between 2 and 160 characters.' });
      }
      if (message.length < 2 || message.length > 5000) {
        return send(res, 400, { error: 'Message must be between 2 and 5000 characters.' });
      }
      const eventId = p.split('/')[3];
      const ev = db.events.find((e) => e.id === eventId);
      if (!ev) return send(res, 404, { error: 'Event not found' });

      const matchingTickets = db.tickets.filter(
        (t) => t.eventId === eventId && (statusFilter === 'all' || String(t.status || '').toLowerCase() === statusFilter)
      );
      const emailSet = new Set();
      if (statusFilter === 'volunteers') {
        const hostRound = ev?.rounds?.[0];
        const volSources = [
          ...(Array.isArray(hostRound?.volunteerRegistrations) ? hostRound.volunteerRegistrations : []),
          ...(Array.isArray(ev?.volunteerRegistrations) ? ev.volunteerRegistrations : []),
          ...(Array.isArray(db.volunteerRegistrations) ? db.volunteerRegistrations : []),
          ...(Array.isArray(db.volunteerCertificateIntake) ? db.volunteerCertificateIntake : []),
        ];
        for (const v of volSources) {
          const clean = String(v?.email || '').trim().toLowerCase();
          if (clean && EMAIL_FORMAT_RE.test(clean)) {
            emailSet.add(clean);
          }
        }
      } else {
        for (const t of matchingTickets) {
          const candidates = [
            t.userEmail,
            ...(Array.isArray(t.memberEmails) ? t.memberEmails : []),
          ];
          for (const em of candidates) {
            const clean = String(em || '').trim().toLowerCase();
            if (clean && EMAIL_FORMAT_RE.test(clean)) {
              emailSet.add(clean);
            }
          }
        }
      }
      const allRecipients = Array.from(emailSet);
      if (!ev.broadcastHistory || typeof ev.broadcastHistory !== 'object') {
        ev.broadcastHistory = {};
      }
      const subjectKey = subject.toLowerCase();
      const prevEntry = ev.broadcastHistory[subjectKey];
      const alreadySentSet = new Set(
        Array.isArray(prevEntry?.sentEmails)
          ? prevEntry.sentEmails.map((e) => String(e).trim().toLowerCase())
          : []
      );
      const rawExcludes = Array.isArray(body?.excludeEmails)
        ? body.excludeEmails
        : String(body?.excludeEmails || '').split(/[\s,;]+/);
      for (const ex of rawExcludes) {
        const cleanEx = String(ex || '').trim().toLowerCase();
        if (cleanEx && EMAIL_FORMAT_RE.test(cleanEx)) {
          alreadySentSet.add(cleanEx);
        }
      }
      const skipAlreadySent = body?.onlyUnsent !== false;
      const recipients = skipAlreadySent
        ? allRecipients.filter((em) => !alreadySentSet.has(em))
        : allRecipients;

      if (recipients.length === 0) {
        return send(res, 200, {
          ok: true,
          statusFilter,
          teamsCount: matchingTickets.length,
          recipientsCount: 0,
          alreadySentCount: alreadySentSet.size,
          emailsSent: 0,
        });
      }

      void sendBroadcastEmail({
        recipients,
        subject,
        message,
        eventTitle: ev.title,
        onBatchSent: async (batchEmails) => {
          for (const em of batchEmails) {
            alreadySentSet.add(String(em).trim().toLowerCase());
          }
          ev.broadcastHistory[subjectKey] = {
            subject,
            sentEmails: Array.from(alreadySentSet),
            lastSentAt: new Date().toISOString(),
          };
          saveDb(db);
          persistToSupabase('events', 'upsert', ev);
        },
      })
        .then((resMail) => {
          console.log(
            `[mailer] Broadcast complete (${statusFilter}): ${resMail?.sent ?? 0}/${recipients.length} sent`
          );
        })
        .catch((err) => {
          console.error('[mailer] Broadcast background error:', err?.message || err);
        });

      return send(res, 202, {
        ok: true,
        queued: true,
        statusFilter,
        teamsCount: matchingTickets.length,
        recipientsCount: recipients.length,
        skippedAlreadySent: allRecipients.length - recipients.length,
        emailsSent: recipients.length,
      });
    }

    if (req.method === 'POST' && p.match(/^\/api\/events\/[^/]+\/sync-sheets$/)) {
      if (!isOrganizerPlus) {
        return send(res, 403, { error: 'Organizer or Admin access required' });
      }
      const eventId = p.split('/')[3];
      const ev = db.events.find((e) => e.id === eventId);
      if (!ev) return send(res, 404, { error: 'Event not found' });

      try {
        const result = await syncEventToGoogleSheets(ev, db);
        return send(res, 200, result);
      } catch (err) {
        const status = err.message.includes('not configured') ? 400 : 502;
        return send(res, status, {
          error: `Google Sheets error: ${err.message}`,
        });
      }
    }

    return send(res, 404, { error: 'Not found' });
  } catch (err) {
    return send(res, 400, { error: err.message || 'Bad request' });
  }
});

(async () => {
  const db = loadDb();
  if (isSupabaseConfigured) {
    try {
      await syncFromSupabase(db);
      if (
        (!db.events || db.events.length === 0) &&
        (!db.tickets || db.tickets.length === 0) &&
        (!db.payments || db.payments.length === 0)
      ) {
        db.events = createSeedDb().events;
        for (const ev of db.events) {
          persistToSupabase('events', 'upsert', ev);
        }
        console.log('[seed] Restored default events to brand-new Supabase.');
      }
      backfillMissingPayments(db);
      saveDb(db);
    } catch (e) {
      console.warn('[supabase] Initial sync failed, continuing with local store:', e.message);
    }
  }

  const bootEmail = String(process.env.BOOTSTRAP_ADMIN_EMAIL || '').trim().toLowerCase();
  const bootHash = String(process.env.BOOTSTRAP_ADMIN_PASSWORD_HASH || '').trim();
  const bootName = String(process.env.BOOTSTRAP_ADMIN_NAME || 'Superadmin').trim();
  const isValidBootHash = /^[0-9a-f]{32}:[0-9a-f]{128}$/i.test(bootHash);
  if (bootEmail && bootHash && !isValidBootHash) {
    console.warn(
      `[auth] Ignoring malformed/truncated BOOTSTRAP_ADMIN_PASSWORD_HASH (len=${bootHash.length}, expected 161)`
    );
  }
  if (bootEmail) {
    let adminUser = db.users.find((u) => u.email.toLowerCase() === bootEmail);
    if (!adminUser && isValidBootHash) {
      adminUser = {
        id: 'u-super-bootstrap',
        name: bootName,
        email: bootEmail,
        college: 'Vyoma / BIET',
        role: 'superadmin',
        passwordHash: bootHash,
        authProvider: 'email',
        createdAt: new Date().toISOString(),
      };
      db.users.push(adminUser);
      saveDb(db);
      persistToSupabase('users', 'upsert', adminUser);
      console.log(`[auth] Bootstrap superadmin created: ${bootEmail}`);
    } else if (adminUser) {
      let changed = false;
      if (adminUser.role !== 'superadmin') {
        adminUser.role = 'superadmin';
        changed = true;
      }
      if (isValidBootHash && adminUser.passwordHash !== bootHash) {
        adminUser.name = bootName;
        adminUser.passwordHash = bootHash;
        changed = true;
      }
      if (changed) {
        saveDb(db);
        persistToSupabase('users', 'upsert', adminUser);
      }
      console.log(`[auth] Bootstrap superadmin ready: ${bootEmail}`);
    }
  }

  server.listen(PORT, () => {
    console.log(`INCEPTA API running on http://localhost:${PORT}`);
    const mainEv = db.events.find((e) => e.id === 'evt-hackbiet') ?? db.events[0];
    if (
      mainEv &&
      (mainEv.googleSheetsWebhook ||
        process.env.GOOGLE_SHEETS_WEBHOOK_URL ||
        DEFAULT_GOOGLE_SHEETS_WEBHOOK_URL)
    ) {
      const runStartupSheetsSync = (attempt = 1) => {
        syncEventToGoogleSheets(mainEv, db)
          .then((resSync) =>
            console.log(
              `[sheets] Startup auto-sync complete: ${resSync.users} users, ${resSync.tickets} tickets, ${resSync.payments} payments`
            )
          )
          .catch((err) => {
            console.warn(`[sheets] Startup auto-sync attempt ${attempt} skipped:`, err.message);
            if (attempt < 2) {
              setTimeout(() => runStartupSheetsSync(attempt + 1), 10_000);
            }
          });
      };
      setTimeout(() => runStartupSheetsSync(1), 3000);
    }
  });

  const handleGracefulShutdown = (signal) => {
    console.log(`[server] ${signal} received, flushing pending quiz writes...`);
    saveDb(db);
    for (const ev of db.events || []) {
      persistToSupabase('events', 'upsert', ev);
    }
    setTimeout(() => process.exit(0), 300);
  };
  process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
})();
