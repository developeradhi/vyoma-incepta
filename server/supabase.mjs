import { createClient } from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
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

function normalizeSupabaseUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  return rawUrl.trim().replace(/\/rest\/v1\/?.*$/i, '').replace(/\/+$/, '');
}

const SUPABASE_URL = normalizeSupabaseUrl(process.env.SUPABASE_URL);
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_KEY ||
  (process.env.NODE_ENV !== 'production' ? process.env.SUPABASE_ANON_KEY : undefined);

const SUPABASE_BACKUP_URL = normalizeSupabaseUrl(process.env.SUPABASE_BACKUP_URL);
const SUPABASE_BACKUP_KEY =
  process.env.SUPABASE_BACKUP_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_BACKUP_KEY;

export const supabase =
  SUPABASE_URL && SUPABASE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: false },
      })
    : null;

export const backupSupabase =
  SUPABASE_BACKUP_URL && SUPABASE_BACKUP_KEY
    ? createClient(SUPABASE_BACKUP_URL, SUPABASE_BACKUP_KEY, {
        auth: { persistSession: false },
      })
    : null;

export const isSupabaseConfigured = Boolean(supabase || backupSupabase);

const SUPABASE_TARGETS = [
  supabase ? { name: 'primary', client: supabase } : null,
  backupSupabase ? { name: 'backup', client: backupSupabase } : null,
].filter(Boolean);

if (supabase) {
  console.log('[supabase] Connected to Primary Supabase at', SUPABASE_URL);
}
if (backupSupabase) {
  console.log('[supabase] Connected to Backup Supabase at', SUPABASE_BACKUP_URL);
}
if (!isSupabaseConfigured) {
  console.log('[supabase] SUPABASE_URL not configured. Operating in high-speed local memory & JSON storage mode.');
}

async function fetchAllFromClient(client) {
  const [uRes, eRes, tRes, pRes, sRes, fRes, vRes] = await Promise.all([
    client.from('users').select('*'),
    client.from('events').select('*'),
    client.from('tickets').select('*'),
    client.from('payments').select('*'),
    client.from('submissions').select('*'),
    client.from('feedbacks').select('*'),
    client.from('volunteer_certificate_intake').select('*'),
  ]);
  const firstError = [uRes, eRes, tRes, pRes, sRes].find((r) => r.error)?.error;
  return { uRes, eRes, tRes, pRes, sRes, fRes, vRes, firstError };
}

function applyDbSnapshot(localDb, { uRes, eRes, tRes, pRes, sRes, fRes, vRes }) {
  if (vRes && !vRes.error && Array.isArray(vRes.data)) {
    const supaVols = vRes.data.map((v) => ({
      id: v.id,
      name: v.name || '',
      email: v.email || '',
      mobile: v.phone || '',
      usn: v.usn || '',
      className: v.class || '',
      section: v.section || '',
      department: v.department || '',
      submittedAt: v.created_at || '',
    }));
    const supaVolIds = new Set(supaVols.map((v) => v.id));
    const preservedVols = (localDb.volunteerCertificateIntake || []).filter((v) => !supaVolIds.has(v.id));
    localDb.volunteerCertificateIntake = [...supaVols, ...preservedVols];
  }
  if (fRes && !fRes.error && Array.isArray(fRes.data)) {
    const supaFeedbacks = fRes.data.map((f) => ({
      id: f.id,
      teamCode: f.team_code,
      teamName: f.team_name || '',
      sections: f.sections || {},
      submittedAt: f.submitted_at,
    }));
    const supaFbIds = new Set(supaFeedbacks.map((f) => f.id));
    const preservedFb = (localDb.feedbacks || []).filter((f) => !supaFbIds.has(f.id));
    localDb.feedbacks = [...supaFeedbacks, ...preservedFb];
  }
  if (!uRes.error && uRes.data?.length) {
    const supaUsers = uRes.data.map(mapUserFromDb);
    const supaIds = new Set(supaUsers.map((u) => u.id));
    const preservedLocal = (localDb.users || []).filter((u) => !supaIds.has(u.id));
    localDb.users = [...supaUsers, ...preservedLocal];
  }
  if (!eRes.error && eRes.data?.length) {
    localDb.events = eRes.data.map(mapEventFromDb);
  }
  if (!tRes.error && Array.isArray(tRes.data)) {
    const supaTickets = tRes.data.map(mapTicketFromDb);
    const supaTicketIds = new Set(supaTickets.map((t) => t.id));
    const preservedTickets = (localDb.tickets || []).filter((t) => !supaTicketIds.has(t.id));
    localDb.tickets = [...supaTickets, ...preservedTickets];
  }
  if (!pRes.error && Array.isArray(pRes.data)) {
    const supaPayments = pRes.data.map(mapPaymentFromDb);
    const supaPayIds = new Set(supaPayments.map((p) => p.id));
    const preservedPayments = (localDb.payments || []).filter((p) => !supaPayIds.has(p.id));
    localDb.payments = [...supaPayments, ...preservedPayments];
  }
  if (!sRes.error && Array.isArray(sRes.data)) {
    localDb.submissions = sRes.data.map(mapSubFromDb);
  }
}

async function mirrorAllToClient(client, label, localDb) {
  const tables = [
    ['events', localDb.events || []],
    ['users', localDb.users || []],
    ['tickets', localDb.tickets || []],
    ['payments', localDb.payments || []],
    ['submissions', localDb.submissions || []],
    ['volunteer_certificate_intake', localDb.volunteerCertificateIntake || []],
    ['feedbacks', localDb.feedbacks || []],
  ];
  await Promise.allSettled(
    tables.map(async ([table, rows]) => {
      if (!rows.length) return;
      const mapped = rows.map((r) => mapRecordToDb(table, r));
      const { error } = await client.from(table).upsert(mapped);
      if (error) {
        console.warn(`[supabase:${label}] mirror ${table} error:`, error.message);
      }
    })
  );
}

/**
 * Hydrates local memory from Primary Supabase (with Backup failover & startup mirroring)
 */
export async function syncFromSupabase(localDb) {
  if (!isSupabaseConfigured) return localDb;
  try {
    let hydratedFrom = null;

    if (supabase) {
      const primary = await fetchAllFromClient(supabase);
      if (!primary.firstError) {
        applyDbSnapshot(localDb, primary);
        hydratedFrom = 'primary';

        // Auto-seed initial events & users ONLY if Primary is completely brand new and empty
        const isBrandNewDb =
          primary.eRes.data?.length === 0 &&
          primary.uRes.data?.length === 0 &&
          primary.tRes.data?.length === 0 &&
          primary.pRes.data?.length === 0;
        if (isBrandNewDb && localDb.events?.length > 0) {
          console.log('[supabase:primary] Database is completely empty. Seeding initial event data...');
          await mirrorAllToClient(supabase, 'primary', localDb);
          console.log('[supabase:primary] Initial seed uploaded successfully.');
        }
      } else {
        console.warn('[supabase:primary] Sync error, attempting backup failover:', primary.firstError.message);
      }
    }

    if (!hydratedFrom && backupSupabase) {
      const backup = await fetchAllFromClient(backupSupabase);
      if (!backup.firstError) {
        applyDbSnapshot(localDb, backup);
        hydratedFrom = 'backup';
        console.log('[supabase:backup] Failover hydration succeeded.');

        const isBackupBrandNew =
          backup.eRes.data?.length === 0 &&
          backup.uRes.data?.length === 0 &&
          backup.tRes.data?.length === 0 &&
          backup.pRes.data?.length === 0;
        if (isBackupBrandNew && localDb.events?.length > 0) {
          await mirrorAllToClient(backupSupabase, 'backup', localDb);
        }
      } else {
        console.warn('[supabase:backup] Backup sync error:', backup.firstError.message);
      }
    }

    // Startup mirroring so Primary and Backup stay in sync
    if (hydratedFrom === 'primary' && backupSupabase) {
      void mirrorAllToClient(backupSupabase, 'backup', localDb);
    } else if (hydratedFrom === 'backup' && supabase) {
      void mirrorAllToClient(supabase, 'primary', localDb);
    }

    if (hydratedFrom) {
      console.log(`[supabase] In-memory database synchronized from ${hydratedFrom}.`);
    }
  } catch (err) {
    console.warn('[supabase] Sync error, falling back to local snapshot:', err.message);
  }
  return localDb;
}

async function writeRecordToClient(client, label, table, action, record, id) {
  if (action === 'upsert' || action === 'insert') {
    const dbRow = mapRecordToDb(table, record);
    let { error } = await client.from(table).upsert(dbRow);
    if (error && error.message && error.message.includes('schema cache') && table === 'submissions') {
      const baseRow = {
        id: record.id,
        event_id: record.eventId,
        round_id: record.roundId,
        user_id: record.userId,
        user_name: record.userName,
        team_name: record.teamName,
        content: record.content,
        score: record.score ?? null,
        qualified: Boolean(record.qualified),
        submitted_at: record.submittedAt,
      };
      const fallbackRes = await client.from(table).upsert(baseRow);
      if (!fallbackRes.error) error = null;
    }
    if (error && table === 'payments' && (error.code === '23503' || String(error.message || '').includes('payments_ticket_id_fkey'))) {
      await new Promise((r) => setTimeout(r, 600));
      const retry = await client.from(table).upsert(dbRow);
      error = retry.error;
    }
    if (error) console.error(`[supabase:${label}] ${table} upsert error:`, error.message);
  } else if (action === 'delete') {
    const { error } = await client.from(table).delete().eq('id', id);
    if (error) console.error(`[supabase:${label}] ${table} delete error:`, error.message);
  }
}

/**
 * Awaited write-through to Primary & Backup Supabase (for ordered parent->child writes like tickets->payments)
 */
export async function persistToSupabaseAsync(table, action, record, id) {
  if (SUPABASE_TARGETS.length === 0) return;
  try {
    await Promise.allSettled(
      SUPABASE_TARGETS.map(({ name, client }) =>
        writeRecordToClient(client, name, table, action, record, id)
      )
    );
  } catch (err) {
    console.error('[supabase] background write failed:', err);
  }
}

/**
 * Async non-blocking write-through to Primary & Backup Supabase via Promise.allSettled
 */
export function persistToSupabase(table, action, record, id) {
  if (SUPABASE_TARGETS.length === 0) return;
  queueMicrotask(() => {
    void persistToSupabaseAsync(table, action, record, id);
  });
}

/**
 * Clear all demo/runtime rows (payments, submissions, tickets, and participant/student users,
 * or all non-superadmin users when includeStaff=true) across BOTH Primary and Backup Supabase.
 * Events and superadmin accounts are always preserved.
 */
export async function clearDemoDataInSupabase({ includeStaff = false } = {}) {
  if (SUPABASE_TARGETS.length === 0) {
    return { configured: false, results: [] };
  }

  const results = await Promise.allSettled(
    SUPABASE_TARGETS.map(async ({ name, client }) => {
      const errors = [];
      // Delete in FK-safe order: payments -> submissions -> tickets -> users
      for (const table of ['payments', 'submissions', 'tickets']) {
        const { error } = await client.from(table).delete().neq('id', '');
        if (error) {
          errors.push(`${table}: ${error.message}`);
        }
      }

      if (includeStaff) {
        const { error: usersError } = await client
          .from('users')
          .delete()
          .neq('role', 'superadmin');
        if (usersError) {
          errors.push(`users: ${usersError.message}`);
        }
      } else {
        // Delete participant/student users AND any self-assigned non-superadmin users (no appointed_by)
        const { error: partErr } = await client
          .from('users')
          .delete()
          .in('role', ['participant']);
        if (partErr) errors.push(`users(participants): ${partErr.message}`);

        const { error: nullAppErr } = await client
          .from('users')
          .delete()
          .is('appointed_by', null)
          .neq('role', 'superadmin');
        if (nullAppErr) errors.push(`users(self-null): ${nullAppErr.message}`);

        const { error: emptyAppErr } = await client
          .from('users')
          .delete()
          .eq('appointed_by', '')
          .neq('role', 'superadmin');
        if (emptyAppErr) errors.push(`users(self-empty): ${emptyAppErr.message}`);
      }

      if (errors.length > 0) {
        console.error(`[supabase:${name}] hard reset errors:`, errors);
        throw new Error(errors.join('; '));
      }
      return { name, ok: true };
    })
  );

  return {
    configured: true,
    results: results.map((r, idx) => ({
      name: SUPABASE_TARGETS[idx]?.name || `target-${idx}`,
      ok: r.status === 'fulfilled',
      error: r.status === 'rejected' ? r.reason?.message || String(r.reason) : null,
    })),
  };
}

function mapRecordToDb(table, r) {
  if (table === 'users') {
    return {
      id: r.id,
      name: r.name,
      email: r.email,
      college: r.college,
      role: r.role,
      password_hash: r.passwordHash,
      auth_provider: r.authProvider,
      assigned_event_id: r.assignedEventId,
      assigned_room: r.assignedRoom,
      appointed_by: r.appointedBy,
      last_login_at: r.lastLoginAt || null,
      created_at: r.createdAt || new Date().toISOString(),
    };
  }
  if (table === 'tickets') {
    return {
      id: r.id,
      code: r.code,
      event_id: r.eventId,
      event_title: r.eventTitle,
      user_id: r.userId,
      user_name: r.userName,
      user_email: r.userEmail,
      leader_phone: r.leaderPhone || null,
      visitor_type: r.visitorType,
      team_name: r.teamName,
      members: r.members || [],
      member_emails: r.memberEmails || [],
      status: r.status,
      booked_at: r.bookedAt,
      checked_in: Boolean(r.checkedIn),
      checked_in_at: r.checkedInAt || null,
      checked_in_by: r.checkedInBy || null,
      day_check_ins: {
        day1: Boolean(r.day1CheckedIn),
        day1At: r.day1CheckedInAt || null,
        day1Present: r.day1PresentMembers || [],
        day2: Boolean(r.day2CheckedIn),
        day2At: r.day2CheckedInAt || null,
        day2Present: r.day2PresentMembers || [],
        day3: Boolean(r.day3CheckedIn),
        day3At: r.day3CheckedInAt || null,
        day3Present: r.day3PresentMembers || [],
        passEmailSentAt: r.passEmailSentAt || null,
        certificateEmailSentAt: r.certificateEmailSentAt || null,
      },
      present_members: r.presentMembers || [],
      kit_collected: Boolean(r.kitCollected),
      kit_collected_at: r.kitCollectedAt || null,
      food_redeemed: Boolean(r.foodRedeemed),
      food_redeemed_at: r.foodRedeemedAt || null,
      assigned_room: r.assignedRoom || null,
      seat_number: r.seatNumber || null,
    };
  }
  if (table === 'volunteer_certificate_intake') {
    return {
      id: r.id,
      name: r.name || '',
      email: r.email || '',
      phone: r.mobile || r.phone || '',
      usn: r.usn || '',
      class: r.className || r.class || '',
      section: r.section || '',
      department: r.department || '',
    };
  }
  if (table === 'feedbacks') {
    return {
      id: r.id,
      team_code: r.teamCode,
      team_name: r.teamName || '',
      sections: r.sections || {},
      submitted_at: r.submittedAt || new Date().toISOString(),
    };
  }
  if (table === 'events') {
    return {
      id: r.id,
      title: r.title,
      tagline: r.tagline || '',
      description: r.description || '',
      about_heading: r.aboutHeading || '',
      category: r.category,
      date: r.date,
      time: r.time,
      deadline: r.deadline,
      start_iso: r.startIso,
      prize: r.prize || '',
      venue_id: r.venueId,
      venue_name: r.venueName,
      team_min: r.teamMin,
      team_max: r.teamMax,
      capacity: r.capacity,
      student_fee: r.studentFee,
      outsider_fee: r.outsiderFee,
      status: r.status,
      accent_color: r.accentColor,
      leaderboard_published: Boolean(r.leaderboardPublished),
      provides_kit: Boolean(r.providesKit),
      provides_meal: Boolean(r.providesMeal),
      meal_type: r.mealType || null,
      certificate_enabled: r.certificateEnabled !== false,
      google_sheets_webhook: r.googleSheetsWebhook || null,
      rounds: r.rounds || [],
      announcements: r.announcements || [],
      faqs: r.faqs || [],
      prizes_tracks: r.prizesTracks || [],
      organizers_list: r.organizersList || [],
      certificate_templates: r.certificateTemplates || [],
      certificate_requests: r.certificateRequests || [],
    };
  }
  if (table === 'payments') {
    return {
      id: r.id,
      ticket_id: r.ticketId,
      event_id: r.eventId,
      event_title: r.eventTitle,
      user_id: r.userId,
      user_name: r.userName,
      user_email: r.userEmail,
      team_name: r.teamName,
      amount: r.amount,
      utr_number: r.utrNumber,
      status: r.status,
      submitted_at: r.submittedAt,
      reviewed_at: r.reviewedAt || null,
      reviewed_by: r.reviewedBy || null,
      rejection_reason: r.rejectionReason || null,
    };
  }
  if (table === 'submissions') {
    return {
      id: r.id,
      event_id: r.eventId,
      round_id: r.roundId,
      user_id: r.userId,
      user_name: r.userName,
      team_name: r.teamName,
      content: r.content,
      score: r.score ?? null,
      qualified: Boolean(r.qualified),
      rubric: r.rubric || {},
      feedback: r.feedback || '',
      evaluated_by: r.evaluatedBy || null,
      evaluated_at: r.evaluatedAt || null,
      submitted_at: r.submittedAt,
    };
  }
  return r;
}

function mapUserFromDb(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    college: u.college,
    role: u.role,
    passwordHash: u.password_hash,
    authProvider: u.auth_provider,
    assignedEventId: u.assigned_event_id,
    assignedRoom: u.assigned_room,
    appointedBy: u.appointed_by,
    lastLoginAt: u.last_login_at,
    createdAt: u.created_at,
  };
}

function mapTicketFromDb(t) {
  const dc = t.day_check_ins || {};
  return {
    id: t.id,
    code: t.code,
    eventId: t.event_id,
    eventTitle: t.event_title,
    userId: t.user_id,
    userName: t.user_name,
    userEmail: t.user_email,
    leaderPhone: t.leader_phone || '',
    visitorType: t.visitor_type,
    teamName: t.team_name,
    members: Array.isArray(t.members) ? t.members : [],
    memberEmails: Array.isArray(t.member_emails) ? t.member_emails : [],
    status: t.status,
    bookedAt: t.booked_at,
    checkedIn: Boolean(t.checked_in),
    checkedInAt: t.checked_in_at,
    checkedInBy: t.checked_in_by,
    day1CheckedIn: Boolean(dc.day1),
    day1CheckedInAt: dc.day1At || null,
    day1PresentMembers: Array.isArray(dc.day1Present) ? dc.day1Present : [],
    day2CheckedIn: Boolean(dc.day2),
    day2CheckedInAt: dc.day2At || null,
    day2PresentMembers: Array.isArray(dc.day2Present) ? dc.day2Present : [],
    day3CheckedIn: Boolean(dc.day3),
    day3CheckedInAt: dc.day3At || null,
    day3PresentMembers: Array.isArray(dc.day3Present) ? dc.day3Present : [],
    presentMembers: Array.isArray(t.present_members) ? t.present_members : [],
    kitCollected: Boolean(t.kit_collected),
    kitCollectedAt: t.kit_collected_at,
    foodRedeemed: Boolean(t.food_redeemed),
    foodRedeemedAt: t.food_redeemed_at,
    assignedRoom: t.assigned_room,
    seatNumber: t.seat_number,
    passEmailSentAt: dc.passEmailSentAt || null,
    certificateEmailSentAt: dc.certificateEmailSentAt || null,
  };
}

function mapPaymentFromDb(p) {
  return {
    id: p.id,
    ticketId: p.ticket_id,
    eventId: p.event_id,
    eventTitle: p.event_title,
    userId: p.user_id,
    userName: p.user_name,
    userEmail: p.user_email,
    teamName: p.team_name,
    amount: Number(p.amount),
    utrNumber: p.utr_number,
    status: p.status,
    submittedAt: p.submitted_at,
    reviewedAt: p.reviewed_at,
    reviewedBy: p.reviewed_by,
    rejectionReason: p.rejection_reason,
  };
}

function mapEventFromDb(e) {
  return {
    id: e.id,
    title: e.title,
    tagline: e.tagline,
    description: e.description,
    aboutHeading: e.about_heading || '',
    category: e.category,
    date: e.date,
    time: e.time,
    deadline: e.deadline,
    startIso: e.start_iso,
    prize: e.prize,
    venueId: e.venue_id,
    venueName: e.venue_name,
    teamMin: e.team_min,
    teamMax: e.team_max,
    capacity: e.capacity,
    studentFee: Number(e.student_fee),
    outsiderFee: Number(e.outsider_fee),
    status: e.status,
    accentColor: e.accent_color,
    leaderboardPublished: Boolean(e.leaderboard_published),
    providesKit: Boolean(e.provides_kit),
    providesMeal: Boolean(e.provides_meal),
    mealType: e.meal_type || undefined,
    certificateEnabled: e.certificate_enabled !== false,
    googleSheetsWebhook: e.google_sheets_webhook || undefined,
    rounds: Array.isArray(e.rounds) ? e.rounds : [],
    announcements: Array.isArray(e.announcements) ? e.announcements : [],
    faqs: Array.isArray(e.faqs) ? e.faqs : [],
    prizesTracks: Array.isArray(e.prizes_tracks) ? e.prizes_tracks : [],
    organizersList: Array.isArray(e.organizers_list) ? e.organizers_list : [],
    certificateTemplates: Array.isArray(e.certificate_templates) ? e.certificate_templates : [],
    certificateRequests: Array.isArray(e.certificate_requests) ? e.certificate_requests : [],
  };
}

function mapSubFromDb(s) {
  return {
    id: s.id,
    eventId: s.event_id,
    roundId: s.round_id,
    userId: s.user_id,
    userName: s.user_name,
    teamName: s.team_name,
    content: s.content,
    score: s.score !== null && s.score !== undefined ? Number(s.score) : undefined,
    qualified: Boolean(s.qualified),
    rubric: s.rubric || {},
    feedback: s.feedback || '',
    evaluatedBy: s.evaluated_by,
    evaluatedAt: s.evaluated_at,
    submittedAt: s.submitted_at,
  };
}
