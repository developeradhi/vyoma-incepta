import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UserPlus,
  Trash2,
  Shield,
  CreditCard,
  CheckCircle,
  XCircle,
  Clock,
  Copy,
  Check,
  AlertCircle,
  RefreshCw,
  Download,
  Radio,
  Mail,
  MapPin,
  Award,
  Lock,
  Pencil,
  Plus,
  Save,
  X,
} from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import type { Ticket, UserRole } from '../types';
import { LandingContentEditor } from '../components/LandingContentEditor';
import { QuizControlPanel } from '../components/QuizControlPanel';
import { exportToCsv } from '../utils/exportCsv';

function formatDmyDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const datePart = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
    .format(d)
    .replace(/\//g, '-');
  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
  return `${datePart}, ${timePart}`;
}

export function AdminPage() {
  const {
    currentUser,
    adminUnlocked,
    lockAdmin,
    users,
    payments,
    tickets,
    events,
    fetchUsers,
    fetchPayments,
    refreshBootstrap,
    approvePayment,
    rejectPayment,
    revertPayment,
    deletePaymentRequest,
    addUser,
    removeUser,
    updateUserRole,
    updateEvent,
    addAnnouncement,
    toggleLeaderboard,
    sendPassesEmail,
    sendCertificatesEmail,
    sendBroadcastEmail,
    bulkAssignPlace,
    syncAllToSheets,
    updateTeamTicket,
    deleteTeamTicket,
    notify,
  } = useCampus();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('organizer');

  const [activeTab, setActiveTab] = useState<'payments' | 'users' | 'self_volunteers' | 'participants' | 'teams' | 'attendance' | 'quiz' | 'certificates' | 'content' | 'broadcast' | 'feedbacks'>('payments');
  const [feedbackList, setFeedbackList] = useState<Array<{ id: string; teamCode: string; teamName: string; sections: Record<string, { rating?: number; comments?: string; certId?: string }>; submittedAt: string }>>([]);
  const [feedbackFilter, setFeedbackFilter] = useState<'all' | 'students' | 'volunteers'>('all');
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [selfVolunteers, setSelfVolunteers] = useState<Array<{ id: string; name: string; usn: string; email: string; mobile: string; className?: string; section?: string; department?: string; createdAt: string }>>([]);
  const [volActionModal, setVolActionModal] = useState<{
    mode: 'edit' | 'delete';
    row: { id: string; name: string; usn: string; email: string; mobile: string };
    name: string;
    usn: string;
    mobile: string;
    password: string;
  } | null>(null);

  useEffect(() => {
    if (activeTab !== 'self_volunteers') return;
    const token = sessionStorage.getItem('biet_auth_token') || localStorage.getItem('biet_auth_token') || '';
    fetch('/api/volunteers/registrations', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.registrations)) setSelfVolunteers(data.registrations);
      })
      .catch(() => {});
  }, [activeTab]);
  const [attDay, setAttDay] = useState<'all' | 'day1' | 'day2' | 'day3'>('day1');
  const [attStatus, setAttStatus] = useState<'all' | 'present' | 'absent'>('all');
  const [attSearch, setAttSearch] = useState('');
  const [attSort, setAttSort] = useState<'team' | 'name' | 'status'>('team');
  const [certReviewModal, setCertReviewModal] = useState<{
    targetType: 'template' | 'request';
    targetId: string;
    action: 'approve' | 'reject';
    label: string;
  } | null>(null);
  const [certReviewPassword, setCertReviewPassword] = useState('');
  const [certReviewReason, setCertReviewReason] = useState('');
  const [certReviewBusy, setCertReviewBusy] = useState(false);
  const [certDeleteModal, setCertDeleteModal] = useState<{
    targetType: 'template' | 'request';
    targetId: string;
    label: string;
  } | null>(null);
  const [certDeletePassword, setCertDeletePassword] = useState('');
  const [certDeleteError, setCertDeleteError] = useState('');
  const [certDeleteBusy, setCertDeleteBusy] = useState(false);
  const [saTplName, setSaTplName] = useState('');
  const [saTplCategory, setSaTplCategory] = useState('participation');
  const [saTplUrl, setSaTplUrl] = useState('');
  const [saTplUploading, setSaTplUploading] = useState(false);
  const [volunteerDataOpen, setVolunteerDataOpen] = useState(false);
  const [volunteerDataPassword, setVolunteerDataPassword] = useState('');
  const [volunteerDataError, setVolunteerDataError] = useState('');
  const [volunteerDataLoading, setVolunteerDataLoading] = useState(false);
  const [volunteerDataEntries, setVolunteerDataEntries] = useState<Array<{
    id: string;
    name: string;
    email: string;
    phone: string;
    usn?: string;
    department?: string;
    role: string;
    submittedAt: string;
  }> | null>(null);

  const handleLoadVolunteerData = async (e: React.FormEvent) => {
    e.preventDefault();
    setVolunteerDataError('');
    setVolunteerDataLoading(true);
    try {
      const token = sessionStorage.getItem('biet_auth_token') || localStorage.getItem('biet_auth_token');
      const res = await fetch('/api/volunteer-certificate-intake/list', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({ bulkPassword: volunteerDataPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setVolunteerDataError(data.error || 'Invalid Superadmin bulk password');
        return;
      }
      setVolunteerDataEntries(Array.isArray(data.entries) ? data.entries : []);
    } catch {
      setVolunteerDataError('Network error while loading volunteer data');
    } finally {
      setVolunteerDataLoading(false);
    }
  };

  const [attendanceDownloadOpen, setAttendanceDownloadOpen] = useState(false);
  const [attendanceDownloadDay, setAttendanceDownloadDay] = useState<'all' | '1' | '2' | '3'>('all');
  const [attendanceDownloadPassword, setAttendanceDownloadPassword] = useState('');
  const [attendanceDownloadError, setAttendanceDownloadError] = useState('');
  const [attendanceDownloadLoading, setAttendanceDownloadLoading] = useState(false);

  const handleAttendanceCsvDownload = async (e: React.FormEvent) => {
    e.preventDefault();
    setAttendanceDownloadError('');
    setAttendanceDownloadLoading(true);
    try {
      const token = sessionStorage.getItem('biet_auth_token') || localStorage.getItem('biet_auth_token');
      const res = await fetch('/api/admin/verify-bulk-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({ bulkPassword: attendanceDownloadPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAttendanceDownloadError(data.error || 'Invalid Superadmin bulk password');
        return;
      }

      const day = attendanceDownloadDay;
      const headers = [
        'Pass Code',
        'Event Title',
        'Team Name',
        'Member Slot',
        'Participant Name',
        'Participant Email',
        'Status',
        'Assigned Room',
        'Seat Number',
        ...(day === 'all'
          ? ['Day 1 Check-In', 'Day 2 Check-In', 'Day 3 Check-In', 'Days Attended']
          : [`Day ${day} Check-In`]),
        'Checked In At',
      ];

      const filtered = tickets.filter((t) => {
        if (day === '1') return Boolean(t.day1CheckedIn || t.checkedIn);
        if (day === '2') return Boolean(t.day2CheckedIn);
        if (day === '3') return Boolean(t.day3CheckedIn);
        return true;
      });

      const rows: string[][] = [];
      filtered.forEach((t) => {
        const d1 = t.day1CheckedIn || t.checkedIn ? 'YES' : 'NO';
        const d2 = t.day2CheckedIn ? 'YES' : 'NO';
        const d3 = t.day3CheckedIn ? 'YES' : 'NO';
        const daysCount = [d1 === 'YES', d2 === 'YES', d3 === 'YES'].filter(Boolean).length;

        const memberNames = Array.isArray(t.members)
          ? t.members.map((m) => String(m || '').trim()).filter(Boolean)
          : String(t.members || t.userName || '')
              .split(',')
              .map((m) => m.trim())
              .filter(Boolean);
        if (memberNames.length === 0 && t.userName) memberNames.push(t.userName);

        const memberEmails = Array.isArray(t.memberEmails)
          ? t.memberEmails.map((m) => String(m || '').trim())
          : String(t.memberEmails || t.userEmail || '')
              .split(',')
              .map((m) => m.trim());

        memberNames.forEach((memberName, idx) => {
          rows.push([
            t.code,
            t.eventTitle,
            t.teamName,
            `P${idx + 1}`,
            memberName,
            memberEmails[idx] || (idx === 0 ? t.userEmail : ''),
            t.status,
            t.assignedRoom || '',
            t.seatNumber || '',
            ...(day === 'all'
              ? [d1, d2, d3, String(daysCount)]
              : [day === '1' ? d1 : day === '2' ? d2 : d3]),
            t.checkedInAt ? formatDmyDateTime(t.checkedInAt) : '',
          ]);
        });
      });

      const fileName = day === 'all' ? 'BIET_Attendance_All_Days' : `BIET_Attendance_Day_${day}`;
      exportToCsv(fileName, headers, rows);
      setAttendanceDownloadOpen(false);
      setAttendanceDownloadPassword('');
    } catch {
      setAttendanceDownloadError('Network error while verifying bulk password');
    } finally {
      setAttendanceDownloadLoading(false);
    }
  };

  const [attendanceModal, setAttendanceModal] = useState<{
    ticket: Ticket;
    d1: boolean;
    d2: boolean;
    d3: boolean;
    password: string;
    busy: boolean;
    error: string;
  } | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [teamSearch, setTeamSearch] = useState('');
  const [teamSort, setTeamSort] = useState<'newest' | 'name' | 'status' | 'code'>('newest');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSyncingSheets, setIsSyncingSheets] = useState(false);

  // Payment management states
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [copiedUtr, setCopiedUtr] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isProcessing, setIsProcessing] = useState<string | null>(null);
  const [deletePaymentTarget, setDeletePaymentTarget] = useState<{ id: string; teamName: string } | null>(null);
  const [revertPaymentTarget, setRevertPaymentTarget] = useState<{ id: string; teamName: string } | null>(null);
  const [paymentActionPassword, setPaymentActionPassword] = useState('');
  const [paymentActionError, setPaymentActionError] = useState('');

  // Campus Emergency Broadcast Dispatcher state
  const [broadcastTarget, setBroadcastTarget] = useState<'all' | string>('all');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastSent, setBroadcastSent] = useState(false);

  // Password gate modal for bulk email dispatch
  const [mailAuthAction, setMailAuthAction] = useState<'passes' | 'certificates' | 'broadcast' | 'bulk_place' | null>(null);
  const [mailAuthPassword, setMailAuthPassword] = useState('');
  const [mailAuthError, setMailAuthError] = useState('');
  const [mailAuthSuccess, setMailAuthSuccess] = useState('');
  const [mailSending, setMailSending] = useState(false);
  const [broadcastMailStatus, setBroadcastMailStatus] = useState<'all' | 'confirmed' | 'pending' | 'waitlisted' | 'cancelled' | 'volunteers'>('all');
  const [broadcastMailSubject, setBroadcastMailSubject] = useState('');
  const [broadcastMailBody, setBroadcastMailBody] = useState('');
  const [broadcastExcludeEmails, setBroadcastExcludeEmails] = useState('');
  const [bulkPlaceName, setBulkPlaceName] = useState('');
  const [bulkPlaceOnlyUnassigned, setBulkPlaceOnlyUnassigned] = useState(false);

  // Hard Reset Database modal (Superadmin only)
  const [hardResetOpen, setHardResetOpen] = useState(false);
  const [hardResetPassword, setHardResetPassword] = useState('');
  const [hardResetIncludeStaff, setHardResetIncludeStaff] = useState(false);
  const [hardResetBusy, setHardResetBusy] = useState(false);
  const [hardResetError, setHardResetError] = useState('');
  const [hardResetSuccess, setHardResetSuccess] = useState('');

  // Supervisor Technical SOS Alerts
  const [sosAlerts, setSosAlerts] = useState<
    Array<{
      id: string;
      issue: string;
      room: string;
      eventId: string;
      eventTitle: string;
      reportedBy: string;
      reportedEmail: string;
      status: 'open' | 'resolved';
      createdAt: string;
      resolvedBy?: string;
      resolvedAt?: string;
    }>
  >([]);

  const fetchSosAlerts = async () => {
    try {
      const token =
        sessionStorage.getItem('biet_auth_token') ||
        localStorage.getItem('biet_auth_token') ||
        '';
      const resp = await fetch('/api/admin/sos', {
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) return;
      const data = await resp.json().catch(() => ({}));
      if (Array.isArray(data.alerts)) {
        setSosAlerts(data.alerts);
      }
    } catch {
      // ignore transient network errors
    }
  };

  const isAdminPlus =
    currentUser && ['admin', 'superadmin'].includes(currentUser.role);
  const isSuperAdmin = currentUser?.role === 'superadmin';

  const [editingTeam, setEditingTeam] = useState<{
    id: string;
    code: string;
    teamName: string;
    userName: string;
    userEmail: string;
    leaderPhone: string;
    assignedRoom: string;
    status: Ticket['status'];
    members: { name: string; email: string }[];
  } | null>(null);
  const [savingTeam, setSavingTeam] = useState(false);
  const [savedTeamBanner, setSavedTeamBanner] = useState<string | null>(null);

  // Passkey confirmation modal for deleting users or teams
  const [deleteAuthTarget, setDeleteAuthTarget] = useState<{
    kind: 'user' | 'team';
    id: string;
    label: string;
  } | null>(null);
  const [deletePasskey, setDeletePasskey] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    if (isAdminPlus && adminUnlocked) {
      fetchUsers();
      fetchPayments();
      fetchSosAlerts();

      // Real-time auto-refresh: sync pending payments and SOS alerts periodically
      const timer = setInterval(() => {
        if (!document.hidden) {
          fetchPayments();
          fetchSosAlerts();
        }
      }, 8000);
      return () => clearInterval(timer);
    }
  }, [isAdminPlus, adminUnlocked]);

  const pendingPayments = useMemo(
    () => payments.filter((p) => p.status === 'pending'),
    [payments]
  );
  const filteredPayments = useMemo(
    () => (paymentFilter === 'all' ? payments : payments.filter((p) => p.status === paymentFilter)),
    [payments, paymentFilter]
  );
  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    const sorted = users
      .slice()
      .sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name));
    if (!q) return sorted;
    return sorted.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const assignedRoleUsers = useMemo(
    () => filteredUsers.filter((u) => u.role !== 'participant'),
    [filteredUsers]
  );

  const selfRegisteredUsers = useMemo(
    () => filteredUsers.filter((u) => u.role === 'participant'),
    [filteredUsers]
  );

  const renderUserRow = (u: (typeof users)[number], isSelfRegistered = false) => {
    const canModify =
      u.id !== currentUser?.id &&
      (u.role !== 'superadmin' || currentUser?.role === 'superadmin');
    const canRemove =
      u.id !== currentUser?.id &&
      (!['admin', 'superadmin'].includes(u.role) || currentUser?.role === 'superadmin');

    return (
      <div
        key={u.id}
        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs hover:bg-[#07070A]/60"
      >
        <div className="flex items-center flex-wrap gap-2">
          <span className="font-semibold text-[#F4E9E4]">{u.name}</span>
          <span className="font-mono text-[11px] text-[#B89AA2]">{u.email}</span>
          {isSelfRegistered && u.college && (
            <span className="rounded-full border border-[#2A2229] bg-[#07070A] px-2 py-0.5 text-[10px] text-[#C8B2B9]">
              {u.college}
            </span>
          )}
          {u.assignedRoom && (
            <span className="rounded-full border border-[#E8C4B0]/30 bg-[#07070A] px-2 py-0.5 font-mono text-[10px] text-[#F2D9A6]">
              Room: {u.assignedRoom}
            </span>
          )}
          {u.appointedBy && (
            <span className="text-[10px] text-[#B89AA2] italic">
              by {u.appointedBy}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {canModify ? (
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] uppercase font-bold text-[#B89AA2]">Role:</span>
              <select
                value={u.role}
                onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                className="rounded border border-[#2A2229] bg-[#07070A] px-2.5 py-1 text-xs capitalize font-medium text-[#F4E9E4] focus:outline-none focus:border-[#E8C4B0]"
              >
                {allowedRoles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <span className="rounded-full border border-[#2A2229] bg-[#07070A] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#E8C4B0]">
              {u.role}
            </span>
          )}
          {canRemove && (
            <button
              type="button"
              onClick={() => {
                setDeleteAuthTarget({
                  kind: 'user',
                  id: u.id,
                  label: `${u.name} (${u.email})`,
                });
                setDeletePasskey('');
                setDeleteError('');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#C98B9B] hover:underline ml-2"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
          )}
        </div>
      </div>
    );
  };

  if (!isAdminPlus) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-10 text-[#F4E9E4]">
          <h1 className="font-serif text-2xl font-bold text-[#F4E9E4]">
            Admin Access Required
          </h1>
          <p className="mt-1.5 text-sm text-[#B89AA2]">
            Sign in as Superadmin or an authorized Admin to manage site content, roles, and payments.
          </p>
          <Link
            to="/login"
            className="mt-5 inline-block rounded-full bg-[#E8C4B0] px-6 py-2.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6]"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const allowedRoles: UserRole[] = [
    ...(isSuperAdmin ? (['superadmin'] as UserRole[]) : []),
    'admin',
    'organizer',
    'treasurer',
    'certificate_issuer',
    'judge',
    'supervisor',
    'volunteer',
    'participant',
  ];

  const [userFormMsg, setUserFormMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormMsg(null);
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    if (!cleanName || !cleanEmail) return;
    const ok = await addUser({
      name: cleanName,
      email: cleanEmail,
      password,
      college: 'BIET',
      role,
    });
    if (ok) {
      setName('');
      setEmail('');
      setPassword('');
      setUserFormMsg({ type: 'success', text: `User ${cleanName} (${role}) created successfully.` });
    } else {
      setUserFormMsg({ type: 'error', text: 'Failed to create user (email may already exist or server rejected the role).' });
    }
  };

  const handleCopyUtr = (utr: string) => {
    navigator.clipboard.writeText(utr);
    setCopiedUtr(utr);
    setTimeout(() => setCopiedUtr(null), 2000);
  };

  const handleApprove = async (id: string) => {
    setIsProcessing(id);
    await approvePayment(id);
    setIsProcessing(null);
  };

  const handleConfirmReject = async (id: string) => {
    setIsProcessing(id);
    await rejectPayment(id, rejectionReason.trim() || 'Payment could not be verified in bank statement');
    setRejectingId(null);
    setRejectionReason('');
    setIsProcessing(null);
  };

  const downloadPaymentsCsv = () => {
    const headers = [
      'Payment ID',
      'Ticket ID',
      'Event',
      'Team Name',
      'User Name',
      'Email',
      'Amount (INR)',
      'UTR Number',
      'Status',
      'Submitted At',
      'Reviewed By',
    ];
    const rows = payments.map((p) => [
      p.id,
      p.ticketId,
      p.eventTitle,
      p.teamName,
      p.userName,
      p.userEmail,
      p.amount,
      p.utrNumber,
      p.status,
      p.submittedAt,
      p.reviewedBy || '',
    ]);
    exportToCsv('BIET_Payments_Audit', headers, rows);
  };

  const downloadAllTicketsCsv = () => {
    const headers = [
      'Pass Code',
      'Event Title',
      'Team Name',
      'Primary Contact',
      'Email',
      'Status',
      'Day 1 Check-In',
      'Day 2 Check-In',
      'Day 3 Check-In',
      'Checked In At',
      'Assigned Room',
      'Seat Number',
      'Booked At',
    ];
    const rows = tickets.map((t) => [
      t.code,
      t.eventTitle,
      t.teamName,
      t.userName,
      t.userEmail,
      t.status,
      t.day1CheckedIn || t.checkedIn ? 'YES' : 'NO',
      t.day2CheckedIn ? 'YES' : 'NO',
      t.day3CheckedIn ? 'YES' : 'NO',
      t.checkedInAt ? formatDmyDateTime(t.checkedInAt) : '',
      t.assignedRoom || '',
      t.seatNumber || '',
      formatDmyDateTime(t.bookedAt),
    ]);
    exportToCsv('BIET_All_Fest_Passes', headers, rows);
  };

  const mainEvent = events.find((e) => e.id === 'evt-hackbiet') ?? events[0];

  const openSosCount = sosAlerts.filter((a) => a.status === 'open').length;

  const qTeam = teamSearch.trim().toLowerCase();
  const filteredTeams = (
    qTeam
      ? tickets.filter(
          (t) =>
            t.teamName.toLowerCase().includes(qTeam) ||
            t.code.toLowerCase().includes(qTeam) ||
            t.userName.toLowerCase().includes(qTeam) ||
            (t.userEmail || '').toLowerCase().includes(qTeam) ||
            (t.leaderPhone || '').toLowerCase().includes(qTeam) ||
            (t.members || []).some((m) => m.toLowerCase().includes(qTeam))
        )
      : [...tickets]
  ).sort((a, b) => {
    if (teamSort === 'name') return a.teamName.localeCompare(b.teamName);
    if (teamSort === 'status') return a.status.localeCompare(b.status) || a.teamName.localeCompare(b.teamName);
    if (teamSort === 'code') return a.code.localeCompare(b.code);
    return 0;
  });

  const certTemplates = ((mainEvent as unknown as { certificateTemplates?: Array<{ id: string; name: string; category: string; templateUrl: string; uploadedBy: string; uploadedAt: string; status: string; rejectionReason?: string }> })?.certificateTemplates ?? []);
  const certRequests = ((mainEvent as unknown as { certificateRequests?: Array<{ id: string; templateName: string; category: string; teamCodes: string[]; customRecipients?: Array<{ name: string; email: string; role: string }>; recipientUpdates?: Array<{ teamCode: string; memberIndex: number; newName?: string; newEmail?: string }>; note?: string; requestedBy: string; requestedAt: string; status: string; rejectionReason?: string }> })?.certificateRequests ?? []);
  const pendingCertCount =
    certTemplates.filter((t) => t.status === 'pending_approval').length +
    certRequests.filter((r) => r.status === 'pending_approval').length;

  const adminTabs: { id: typeof activeTab; label: string; badge?: number }[] = [
    { id: 'payments', label: 'UPI Payments', badge: pendingPayments.length || undefined },
    { id: 'users', label: 'Assigned Roles', badge: assignedRoleUsers.length || undefined },
    { id: 'self_volunteers', label: 'Self-Registered Volunteers', badge: selfVolunteers.length || undefined },
    { id: 'participants', label: 'Signed-Up Accounts', badge: selfRegisteredUsers.length || undefined },
    { id: 'teams', label: 'Registered Teams', badge: tickets.length || undefined },
    { id: 'attendance', label: 'Attendance' },
    { id: 'quiz', label: 'Round 2 C Quiz' },
    { id: 'certificates', label: 'Certificates', badge: pendingCertCount || undefined },
    { id: 'content', label: 'Landing Editor' },
    { id: 'broadcast', label: 'Notifications & Broadcast', badge: openSosCount || undefined },
    { id: 'feedbacks', label: 'Feedbacks' },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2A2229] pb-6">
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#E8C4B0]">
            <Shield className="h-3.5 w-3.5" /> {currentUser.role} Console
          </span>
          <h1 className="mt-1 font-serif text-3xl font-bold text-[#F4E9E4] sm:text-4xl">
            Admin Operations &amp; Content Control
          </h1>
          <p className="mt-1 text-sm text-[#B89AA2]">
            Full access for Superadmin &amp; authorized Admins/Organizers to edit Hero, About, Prizes &amp; Tracks, FAQs, payments, and roles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {mainEvent && (
            <>
              <button
                type="button"
                onClick={() => toggleLeaderboard(mainEvent.id)}
                className={`inline-flex items-center gap-1.5 rounded border px-3 py-2 text-xs font-bold transition-colors shadow-xs ${
                  mainEvent.leaderboardPublished
                    ? 'border-[#15803D] bg-[#15803D] text-white hover:bg-[#166534]'
                    : 'border-[#F2D9A6] bg-[#F2D9A6] text-[#07070A] hover:bg-[#E8C4B0]'
                }`}
              >
                <Radio className="h-3.5 w-3.5" />
                {mainEvent.leaderboardPublished ? 'Results Live (Click to Hide)' : 'Publish Results Now'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMailAuthAction('passes');
                  setMailAuthPassword('');
                  setMailAuthError('');
                  setMailAuthSuccess('');
                }}
                className="inline-flex items-center gap-1.5 rounded border border-[#E8C4B0]/50 bg-[#101015] px-3 py-2 text-xs font-semibold text-[#F2D9A6] hover:border-[#E8C4B0] transition-colors"
              >
                <Mail className="h-3.5 w-3.5" /> Email 3-Day Passes
              </button>
              <button
                type="button"
                onClick={() => {
                  setMailAuthAction('certificates');
                  setMailAuthPassword('');
                  setMailAuthError('');
                  setMailAuthSuccess('');
                }}
                className="inline-flex items-center gap-1.5 rounded border border-[#E8C4B0]/50 bg-[#101015] px-3 py-2 text-xs font-semibold text-[#E8C4B0] hover:border-[#F2D9A6] transition-colors"
              >
                <Award className="h-3.5 w-3.5" /> Email E-Certificates
              </button>
              {currentUser?.role === 'superadmin' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setMailAuthAction('broadcast');
                      setBroadcastMailStatus('all');
                      setMailAuthPassword('');
                      setMailAuthError('');
                      setMailAuthSuccess('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded border border-sky-500/40 bg-[#101015] px-3 py-2 text-xs font-semibold text-sky-300 hover:border-sky-400 transition-colors"
                  >
                    <Mail className="h-3.5 w-3.5" /> Broadcast Mail
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMailAuthAction('bulk_place');
                      setBroadcastMailStatus('confirmed');
                      setBulkPlaceName('');
                      setBulkPlaceOnlyUnassigned(false);
                      setMailAuthPassword('');
                      setMailAuthError('');
                      setMailAuthSuccess('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-[#101015] px-3 py-2 text-xs font-semibold text-emerald-300 hover:border-emerald-400 transition-colors"
                  >
                    <MapPin className="h-3.5 w-3.5" /> Bulk Place
                  </button>
                </>
              )}
              <button
                type="button"
                disabled={isSyncingSheets}
                onClick={async () => {
                  if (isSyncingSheets) return;
                  setIsSyncingSheets(true);
                  try {
                    await Promise.all([
                      syncAllToSheets(mainEvent.id),
                      new Promise((r) => setTimeout(r, 350)),
                    ]);
                  } finally {
                    setIsSyncingSheets(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded border border-emerald-500/40 bg-[#101015] px-3 py-2 text-xs font-semibold text-emerald-300 hover:border-emerald-400 transition-colors disabled:opacity-70"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncingSheets ? 'animate-spin' : ''}`} />{' '}
                {isSyncingSheets ? 'Syncing...' : 'Sync All to Sheets'}
              </button>
            </>
          )}
          <button
            onClick={downloadAllTicketsCsv}
            className="inline-flex items-center gap-1.5 rounded border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0] transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-emerald-400" /> Export Attendees CSV
          </button>
          {isSuperAdmin && (
            <button
              onClick={() => {
                setAttendanceDownloadError('');
                setAttendanceDownloadPassword('');
                setAttendanceDownloadOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0] transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-sky-400" /> Attendance CSV
            </button>
          )}
          <button
            onClick={downloadPaymentsCsv}
            className="inline-flex items-center gap-1.5 rounded border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0] transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-[#E8C4B0]" /> Export Audit CSV
          </button>
          <button
            type="button"
            disabled={isRefreshing}
            onClick={async () => {
              if (isRefreshing) return;
              setIsRefreshing(true);
              try {
                await Promise.all([
                  fetchPayments(),
                  fetchUsers(),
                  refreshBootstrap(),
                  new Promise((r) => setTimeout(r, 350)),
                ]);
              } finally {
                setIsRefreshing(false);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0] transition-colors disabled:opacity-70"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#F2D9A6] ${isRefreshing ? 'animate-spin' : ''}`} />{' '}
            {isRefreshing ? 'Refreshing...' : 'Refresh Data'}
          </button>
          <Link
            to="/organizer"
            className="rounded border border-[#E8C4B0]/50 bg-[#101015] px-4 py-2 text-xs font-semibold text-[#F4E9E4] hover:bg-[#E8C4B0] hover:text-[#07070A] transition-colors"
          >
            Open Organizer Desk →
          </Link>
          {currentUser?.role === 'superadmin' && (
            <button
              type="button"
              onClick={() => {
                setHardResetOpen(true);
                setHardResetPassword('');
                setHardResetIncludeStaff(false);
                setHardResetError('');
                setHardResetSuccess('');
              }}
              className="inline-flex items-center gap-1.5 rounded border border-red-500/40 bg-red-950/30 px-3 py-2 text-xs font-semibold text-red-300 hover:border-red-400 hover:bg-red-900/40 hover:text-red-200 transition-colors"
              title="Wipe all runtime data from Primary & Backup Supabase and local DB"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hard Reset DB
            </button>
          )}
          <button
            type="button"
            onClick={lockAdmin}
            className="inline-flex items-center gap-1.5 rounded border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs font-semibold text-[#B89AA2] hover:border-[#E8C4B0] hover:text-[#F4E9E4] transition-colors"
          >
            <Lock className="h-3.5 w-3.5" /> Lock
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div
        role="tablist"
        aria-label="Admin console sections"
        className="flex flex-wrap items-center gap-2 border-b border-[#2A2229] pb-3"
      >
        {adminTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-[transform,background-color,border-color,color] duration-150 ease-out active:scale-[0.98] ${
                isActive
                  ? 'border-[#E8C4B0] bg-[#E8C4B0] text-[#07070A]'
                  : 'border-[#2A2229] bg-[#101015] text-[#B89AA2] hover:border-[#E8C4B0]/40 hover:text-[#F4E9E4]'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                    isActive
                      ? 'bg-[#07070A]/15 text-[#07070A]'
                      : 'bg-[#07070A] text-[#E8C4B0]'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* SECTION 0: FULL LANDING CONTENT EDITOR */}
      {activeTab === 'content' && mainEvent && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-2xl font-bold text-[#F4E9E4]">
              INCEPTA Landing Content Editor
            </h2>
            <span className="font-mono text-[11px] text-[#F2D9A6]">
              Full Access: Superadmin &amp; Authorized Admins / Organizers
            </span>
          </div>
          <LandingContentEditor event={mainEvent} onSave={updateEvent} notify={notify} />
        </section>
      )}

      {/* SECTION 1: PAYMENT APPROVAL DESK */}
      {activeTab === 'payments' && (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-[#E8C4B0]" />
              <h2 className="font-serif text-2xl font-bold text-[#F4E9E4]">
                UPI Payment Verifications
              </h2>
              {pendingPayments.length > 0 && (
                <span className="ml-2 rounded-full bg-[#C98B9B] px-2.5 py-0.5 text-xs font-bold text-[#07070A]">
                  {pendingPayments.length} Pending
                </span>
              )}
            </div>
            <p className="text-xs text-[#B89AA2] mt-0.5">
              Review submitted UTR/reference numbers against the BIET college account. Approving confirms the participant's pass and enables their entry QR.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center rounded-xl border border-[#2A2229] bg-[#101015] p-1 text-xs">
            {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
              <button
                key={status}
                onClick={() => setPaymentFilter(status)}
                className={`rounded-lg px-3 py-1 font-semibold uppercase tracking-wider capitalize transition-colors duration-150 ease-out active:scale-[0.98] ${
                  paymentFilter === status
                    ? 'bg-[#E8C4B0] text-[#07070A] shadow-xs'
                    : 'text-[#D0BCC2] hover:text-[#F4E9E4]'
                }`}
              >
                {status} {status === 'pending' && pendingPayments.length > 0 && `(${pendingPayments.length})`}
              </button>
            ))}
          </div>
        </div>

        {/* Payments List */}
        {filteredPayments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#2A2229] bg-[#101015] p-12 text-center text-sm text-[#D0BCC2]">
            <Clock className="mx-auto h-8 w-8 text-[#E8C4B0] mb-2" />
            No {paymentFilter !== 'all' ? paymentFilter : ''} payment submissions found.
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[#2A2229] bg-[#101015] shadow-sm">
            <div className="divide-y divide-[#2A2229]">
              {filteredPayments.map((p) => {
                const isPending = p.status === 'pending';
                const isApproved = p.status === 'approved';
                const isRejected = p.status === 'rejected';

                return (
                  <div
                    key={p.id}
                    className="p-5 transition-colors hover:bg-[#07070A]/40 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    {/* Left: Details */}
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                            isPending
                              ? 'bg-amber-950/80 text-amber-300 border border-amber-700/60'
                              : isApproved
                              ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/60'
                              : 'bg-rose-950/80 text-rose-300 border border-rose-700/60'
                          }`}
                        >
                          {p.status}
                        </span>
                        <span className="font-serif text-base font-bold text-[#F4E9E4]">
                          {p.eventTitle}
                        </span>
                        <span className="font-mono text-xs text-[#D0BCC2]">
                          &bull; Team: <strong className="text-[#F2D9A6]">{p.teamName}</strong>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#D0BCC2]">
                        <span>
                          Payer: <strong className="text-[#F4E9E4]">{p.userName}</strong> ({p.userEmail})
                        </span>
                        <span>&bull;</span>
                        <span>
                          Submitted: {formatDmyDateTime(p.submittedAt)}
                        </span>
                        {p.reviewedBy && (
                          <>
                            <span>&bull;</span>
                            <span className="italic">
                              Reviewed by {p.reviewedBy}
                            </span>
                          </>
                        )}
                      </div>

                      {/* UTR Copy Bar & Amount */}
                      <div className="pt-1 flex flex-wrap items-center gap-3">
                        <div className="inline-flex items-center gap-2 rounded border border-[#2A2229] bg-[#07070A] px-2.5 py-1 font-mono text-xs">
                          <span className="text-[#D0BCC2]">UTR / Ref:</span>
                          <span className="font-bold text-[#E8C4B0]">{p.utrNumber}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyUtr(p.utrNumber)}
                            className="text-[#D0BCC2] hover:text-[#F4E9E4]"
                            title="Copy UTR to verify in bank"
                          >
                            {copiedUtr === p.utrNumber ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>

                        <span className="rounded bg-[#E8C4B0] px-2 py-0.5 font-mono text-xs font-bold text-[#07070A]">
                          ₹{p.amount}
                        </span>

                        {isRejected && p.rejectionReason && (
                          <span className="text-xs text-red-600 font-medium">
                            Reason: {p.rejectionReason}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-2 md:self-center shrink-0">
                      {isPending ? (
                        <>
                          <button
                            type="button"
                            disabled={isProcessing === p.id}
                            onClick={() => handleApprove(p.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-emerald-800 disabled:opacity-50 transition-colors"
                          >
                            <CheckCircle className="h-3.5 w-3.5" />
                            Approve
                          </button>

                          <button
                            type="button"
                            disabled={isProcessing === p.id}
                            onClick={() => {
                              setRejectingId(p.id);
                              setRejectionReason('');
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-red-700 hover:bg-red-100 disabled:opacity-50 transition-colors"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>

                          {currentUser?.role === 'superadmin' && (
                            <button
                              type="button"
                              disabled={isProcessing === p.id}
                              onClick={() => {
                                setPaymentActionPassword('');
                                setPaymentActionError('');
                                setDeletePaymentTarget({
                                  id: p.id,
                                  teamName: p.teamName || p.userName || p.userEmail || p.id,
                                });
                              }}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs font-bold uppercase tracking-wider text-red-200 hover:bg-red-900/50 disabled:opacity-50 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          )}
                        </>
                      ) : (
                        <div className="flex flex-col items-end gap-1.5">
                          {isApproved ? (
                            <div className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle className="h-4 w-4" /> Pass Confirmed
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                              <XCircle className="h-4 w-4" /> Rejected
                            </div>
                          )}
                          {currentUser?.role === 'superadmin' && (
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={isProcessing === p.id}
                                onClick={() => {
                                  setPaymentActionPassword('');
                                  setPaymentActionError('');
                                  setRevertPaymentTarget({
                                    id: p.id,
                                    teamName: p.teamName || p.userName || p.userEmail || p.id,
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-950/30 px-2.5 py-1 font-mono text-[10px] font-semibold text-amber-200 hover:bg-amber-900/40 disabled:opacity-50"
                              >
                                <RefreshCw className="h-3 w-3" />
                                Revert to Pending
                              </button>
                              <button
                                type="button"
                                disabled={isProcessing === p.id}
                                onClick={() => {
                                  setPaymentActionPassword('');
                                  setPaymentActionError('');
                                  setDeletePaymentTarget({
                                    id: p.id,
                                    teamName: p.teamName || p.userName || p.userEmail || p.id,
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-md border border-red-500/40 bg-red-950/30 px-2.5 py-1 font-mono text-[10px] font-semibold text-red-200 hover:bg-red-900/40 disabled:opacity-50"
                              >
                                <Trash2 className="h-3 w-3" />
                                Delete Request
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Reject Reason Modal Dialog */}
        {rejectingId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs animate-fade-in">
            <div className="w-full max-w-md rounded-2xl border-2 border-[#141413] bg-white p-6 shadow-2xl">
              <div className="flex items-center gap-2 text-red-700 font-serif text-xl font-bold">
                <AlertCircle className="h-5 w-5" /> Reject Payment Verification
              </div>
              <p className="mt-1 text-xs text-[#6B6861]">
                Specify the reason why this payment cannot be approved. The participant will see this explanation so they can resubmit.
              </p>

              <div className="mt-4">
                <label className="block font-mono text-xs font-bold uppercase text-[#141413]">
                  Rejection Reason
                </label>
                <input
                  type="text"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. UTR not found in bank statement, incorrect amount"
                  className="mt-1.5 w-full rounded-lg border-2 border-[#141413] px-3.5 py-2 text-xs focus:outline-none focus:border-[#D94E28]"
                />
              </div>

              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setRejectingId(null)}
                  className="w-1/2 rounded-lg border border-[#E4E0D8] py-2 text-xs font-semibold text-[#141413] hover:bg-[#FAF8F5]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isProcessing === rejectingId}
                  onClick={() => handleConfirmReject(rejectingId)}
                  className="w-1/2 rounded-lg bg-red-600 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-red-700 disabled:opacity-50"
                >
                  Confirm Reject
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Payment & Team Modal Dialog */}
        {deletePaymentTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-red-500/40 bg-[#101015] p-6 text-[#F4E9E4] shadow-2xl">
              <div className="flex items-center gap-2 font-serif text-xl font-bold text-red-400">
                <Trash2 className="h-5 w-5" /> Delete Request &amp; Team?
              </div>
              <p className="mt-2 text-xs text-[#C4A8B0] leading-relaxed">
                This will permanently delete the payment request, the linked team ticket for{' '}
                <span className="font-semibold text-white">{deletePaymentTarget.teamName}</span>, and the team&apos;s
                self-registered participant email accounts from the database so they can register again from scratch.
              </p>
              <div className="mt-4 space-y-1.5">
                <label className="block text-[11px] font-semibold text-[#E8C4B0]">
                  Superadmin Password / Action Passkey
                </label>
                <input
                  type="password"
                  value={paymentActionPassword}
                  onChange={(e) => setPaymentActionPassword(e.target.value)}
                  placeholder="Enter admin password or passkey"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-red-400"
                />
                {paymentActionError && <p className="text-[11px] text-red-400">{paymentActionError}</p>}
              </div>
              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDeletePaymentTarget(null);
                    setPaymentActionPassword('');
                    setPaymentActionError('');
                  }}
                  className="w-1/2 rounded-lg border border-[#2A2229] bg-[#16161D] py-2 text-xs font-semibold text-[#E8C4B0] hover:bg-[#1E1E28]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isProcessing === deletePaymentTarget.id || !paymentActionPassword.trim()}
                  onClick={async () => {
                    const id = deletePaymentTarget.id;
                    setIsProcessing(id);
                    setPaymentActionError('');
                    const res = await deletePaymentRequest(id, paymentActionPassword);
                    setIsProcessing(null);
                    if (res.ok) {
                      setDeletePaymentTarget(null);
                      setPaymentActionPassword('');
                    } else {
                      setPaymentActionError(res.error || 'Invalid admin password. Deletion blocked.');
                    }
                  }}
                  className="w-1/2 rounded-lg bg-red-600 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {isProcessing === deletePaymentTarget.id ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Revert Payment Modal Dialog */}
        {revertPaymentTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-amber-500/40 bg-[#101015] p-6 text-[#F4E9E4] shadow-2xl">
              <div className="flex items-center gap-2 font-serif text-xl font-bold text-amber-300">
                <RefreshCw className="h-5 w-5" /> Revert Payment to Pending?
              </div>
              <p className="mt-2 text-xs text-[#C4A8B0] leading-relaxed">
                Enter the admin password or action passkey to revert{' '}
                <span className="font-semibold text-white">{revertPaymentTarget.teamName}</span> back to pending and
                lock their QR pass.
              </p>
              <div className="mt-4 space-y-1.5">
                <label className="block text-[11px] font-semibold text-[#E8C4B0]">
                  Superadmin Password / Action Passkey
                </label>
                <input
                  type="password"
                  value={paymentActionPassword}
                  onChange={(e) => setPaymentActionPassword(e.target.value)}
                  placeholder="Enter admin password or passkey"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-amber-400"
                />
                {paymentActionError && <p className="text-[11px] text-red-400">{paymentActionError}</p>}
              </div>
              <div className="mt-5 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setRevertPaymentTarget(null);
                    setPaymentActionPassword('');
                    setPaymentActionError('');
                  }}
                  className="w-1/2 rounded-lg border border-[#2A2229] bg-[#16161D] py-2 text-xs font-semibold text-[#E8C4B0] hover:bg-[#1E1E28]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isProcessing === revertPaymentTarget.id || !paymentActionPassword.trim()}
                  onClick={async () => {
                    const id = revertPaymentTarget.id;
                    setIsProcessing(id);
                    setPaymentActionError('');
                    const res = await revertPayment(id, paymentActionPassword);
                    setIsProcessing(null);
                    if (res.ok) {
                      setRevertPaymentTarget(null);
                      setPaymentActionPassword('');
                    } else {
                      setPaymentActionError(res.error || 'Invalid admin password. Revert blocked.');
                    }
                  }}
                  className="w-1/2 rounded-lg bg-amber-600 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {isProcessing === revertPaymentTarget.id ? 'Reverting...' : 'Confirm Revert'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
      )}

      {/* SECTION 2: USER & AUTHORITY MANAGEMENT (EMAIL LOGIN) */}
      {activeTab === 'users' && (
      <section className="space-y-4">
        <div>
          <h2 className="font-serif text-2xl font-bold text-[#F4E9E4]">
            Superadmin &amp; Authority Members
          </h2>
          <p className="text-xs text-[#B89AA2] mt-0.5">
            Create users with email &amp; password login for any role (Admin, Organizer, Supervisor, Judge, Volunteer, or Student).
          </p>
        </div>

        {/* Add User Form (Email + Password Login) */}
        <form
          onSubmit={handleAdd}
          className="grid gap-3 rounded-2xl border border-[#2A2229] bg-[#101015] p-6 text-[#F4E9E4] sm:grid-cols-5 shadow-xs"
        >
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full Name"
            className="rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] placeholder:text-[#B89AA2] focus:outline-none focus:border-[#E8C4B0]"
          />
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address (for login)"
            className="rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] placeholder:text-[#B89AA2] focus:outline-none focus:border-[#E8C4B0]"
          />
          <input
            required
            type="password"
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 chars)"
            className="rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] placeholder:text-[#B89AA2] focus:outline-none focus:border-[#E8C4B0]"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs capitalize text-[#F4E9E4] focus:outline-none focus:border-[#E8C4B0]"
          >
            {allowedRoles.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#E8C4B0] px-4 py-2 text-xs font-bold uppercase text-[#07070A] hover:bg-[#F2D9A6] transition-colors"
          >
            <UserPlus className="h-3.5 w-3.5" /> Create User
          </button>
        </form>
        {userFormMsg && (
          <p className={`text-xs font-medium ${userFormMsg.type === 'success' ? 'text-emerald-400' : 'text-rose-400'}`}>
            {userFormMsg.text}
          </p>
        )}

        {/* Search Bar for Assigned Roles */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#B89AA2]">
            Showing <span className="font-mono font-semibold text-[#E8C4B0]">{assignedRoleUsers.length}</span> admin-assigned role accounts
          </div>
          <input
            type="search"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="Filter assigned roles by name, email, or role..."
            className="w-full max-w-xs rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4] placeholder:text-[#8A6B73] outline-none focus:border-[#E8C4B0]"
          />
        </div>

        {/* Assigned Roles & Authority Table */}
        <div className="overflow-hidden rounded-2xl border border-[#2A2229] bg-[#101015] text-[#F4E9E4] shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2A2229] bg-[#07070A] px-5 py-3">
            <span className="font-mono text-xs font-semibold uppercase text-[#E8C4B0]">
              Admin &amp; Superadmin Assigned Roles ({assignedRoleUsers.length})
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-[#B89AA2]">
                Superadmin, Admin, Organizer, Treasurer, Judge, Supervisor &amp; Volunteer
              </span>
              <button
                type="button"
                onClick={() => {
                  const headers = ['Name', 'Email', 'Role', 'College', 'Assigned Event', 'Assigned Room'];
                  const esc = (v: unknown) => {
                    const s = String(v ?? '');
                    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
                  };
                  const rows = assignedRoleUsers.map((u) =>
                    [u.name, u.email, u.role, u.college || '', u.assignedEventId || '', u.assignedRoom || '']
                      .map(esc)
                      .join(',')
                  );
                  const csv = [headers.join(','), ...rows].join('\n');
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `volunteers-and-staff-${new Date().toISOString().slice(0, 10)}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-300 hover:bg-emerald-900/40"
              >
                Download CSV
              </button>
            </div>
          </div>
          <div className="divide-y divide-[#2A2229]">
            {assignedRoleUsers.length === 0 ? (
              <div className="px-5 py-6 text-center text-xs text-[#B89AA2]">
                No assigned role accounts match your filter.
              </div>
            ) : (
              assignedRoleUsers.map((u) => renderUserRow(u, false))
            )}
          </div>
        </div>
      </section>
      )}

      {/* SECTION 2B: SEPARATE SIGNED-UP PARTICIPANT ACCOUNTS & TEAM REGISTRATIONS */}
      {activeTab === 'self_volunteers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2A2229] bg-[#101015] p-4">
            <div>
              <div className="font-mono text-xs font-bold uppercase text-[#E8C4B0]">
                Self-Registered Volunteers ({selfVolunteers.length})
              </div>
              <p className="mt-0.5 text-[11px] text-[#B89AA2]">
                Public registration link: <code className="text-[#E8C4B0]">/volunteer-register</code>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  const token = sessionStorage.getItem('biet_auth_token') || localStorage.getItem('biet_auth_token') || '';
                  const res = await fetch('/api/volunteers/registrations', {
                    headers: token ? { Authorization: `Bearer ${token}` } : {},
                  });
                  if (res.ok) {
                    const data = await res.json();
                    setSelfVolunteers(Array.isArray(data.registrations) ? data.registrations : []);
                  }
                }}
                className="rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-1.5 font-mono text-[11px] font-semibold text-[#E8C4B0] hover:border-[#E8C4B0]"
              >
                Refresh
              </button>
              <button
                type="button"
                onClick={() => {
                  const headers = ['Name', 'USN', 'Email', 'Mobile', 'Class', 'Section', 'Department', 'Submitted At'];
                  const esc = (v: unknown) => {
                    const s = String(v ?? '');
                    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
                  };
                  const rows = selfVolunteers.map((v) =>
                    [v.name, v.usn, v.email, v.mobile, v.className || '', v.section || '', v.department || '', v.createdAt || '']
                      .map(esc)
                      .join(',')
                  );
                  const csv = [headers.join(','), ...rows].join('\n');
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `self-registered-volunteers-${new Date().toISOString().slice(0, 10)}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-3 py-1.5 font-mono text-[11px] font-semibold text-emerald-300 hover:bg-emerald-900/40"
              >
                Download CSV
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#2A2229] bg-[#0B0A0F]">
            <table className="w-full text-left font-mono text-xs text-[#F4E9E4]">
              <thead className="border-b border-[#2A2229] bg-[#101015] text-[10px] uppercase text-[#B89AA2]">
                <tr>
                  <th className="px-4 py-2.5">Name</th>
                  <th className="px-4 py-2.5">USN</th>
                  <th className="px-4 py-2.5">Email</th>
                  <th className="px-4 py-2.5">Mobile</th>
                  <th className="px-4 py-2.5">Class / Sec / Dept</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A2229]/60">
                {selfVolunteers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-[#B89AA2]">
                      No self-registered volunteers yet (share /volunteer-register).
                    </td>
                  </tr>
                ) : (
                  selfVolunteers.map((v) => (
                    <tr key={v.id} className="hover:bg-[#101015]/60">
                      <td className="px-4 py-2.5 font-sans font-semibold text-[#F4E9E4]">{v.name}</td>
                      <td className="px-4 py-2.5 text-[#E8C4B0]">{v.usn}</td>
                      <td className="px-4 py-2.5 text-[#B89AA2]">{v.email}</td>
                      <td className="px-4 py-2.5 text-[#F4E9E4]">{v.mobile}</td>
                      <td className="px-4 py-2.5 text-[#B89AA2]">
                        {[v.className, v.section, v.department].filter(Boolean).join(' • ') || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() =>
                            setVolActionModal({
                              mode: 'edit',
                              row: v,
                              name: v.name,
                              usn: v.usn,
                              mobile: v.mobile,
                              password: '',
                            })
                          }
                          className="rounded border border-[#2A2229] bg-[#101015] px-2 py-1 text-[10px] font-semibold text-[#E8C4B0] hover:border-[#E8C4B0]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setVolActionModal({
                              mode: 'delete',
                              row: v,
                              name: v.name,
                              usn: v.usn,
                              mobile: v.mobile,
                              password: '',
                            })
                          }
                          className="rounded border border-rose-500/40 bg-rose-950/30 px-2 py-1 text-[10px] font-semibold text-rose-300 hover:bg-rose-900/40"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {volActionModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setVolActionModal(null);
          }}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!volActionModal.password.trim()) return;
              const token = sessionStorage.getItem('biet_auth_token') || localStorage.getItem('biet_auth_token') || '';
              if (volActionModal.mode === 'edit') {
                const res = await fetch(`/api/volunteers/registrations/${volActionModal.row.id}`, {
                  method: 'PATCH',
                  headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                  },
                  body: JSON.stringify({
                    name: volActionModal.name,
                    usn: volActionModal.usn,
                    mobile: volActionModal.mobile,
                    password: volActionModal.password.trim(),
                  }),
                });
                if (res.ok) {
                  const data = await res.json();
                  setSelfVolunteers((prev) =>
                    prev.map((row) => (row.id === volActionModal.row.id ? data.registration : row))
                  );
                  setVolActionModal(null);
                }
              } else {
                const res = await fetch(`/api/volunteers/registrations/${volActionModal.row.id}`, {
                  method: 'DELETE',
                  headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                  },
                  body: JSON.stringify({ password: volActionModal.password.trim() }),
                });
                if (res.ok) {
                  setSelfVolunteers((prev) => prev.filter((row) => row.id !== volActionModal.row.id));
                  setVolActionModal(null);
                }
              }
            }}
            className="w-full max-w-md rounded-2xl border border-[#2A2229] bg-[#101015] p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-serif text-lg font-bold text-[#F4E9E4]">
              {volActionModal.mode === 'edit' ? 'Edit Volunteer' : `Delete "${volActionModal.row.name}"`}
            </h3>
            {volActionModal.mode === 'edit' && (
              <div className="space-y-2.5">
                <input
                  value={volActionModal.name}
                  onChange={(e) => setVolActionModal({ ...volActionModal, name: e.target.value })}
                  placeholder="Name"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
                <input
                  value={volActionModal.usn}
                  onChange={(e) => setVolActionModal({ ...volActionModal, usn: e.target.value.toUpperCase() })}
                  placeholder="USN"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 font-mono text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
                <input
                  value={volActionModal.mobile}
                  onChange={(e) => setVolActionModal({ ...volActionModal, mobile: e.target.value.replace(/\D/g, '') })}
                  placeholder="Mobile"
                  maxLength={10}
                  className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 font-mono text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-[#B89AA2]">
                Superadmin / DB Reset Password
              </label>
              <input
                type="password"
                autoFocus
                required
                value={volActionModal.password}
                onChange={(e) => setVolActionModal({ ...volActionModal, password: e.target.value })}
                placeholder="Enter Superadmin / DB Reset password"
                className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVolActionModal(null)}
                className="rounded-lg border border-[#2A2229] bg-[#07070A] px-4 py-2 text-xs font-semibold text-[#B89AA2] hover:text-[#F4E9E4]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`rounded-lg px-4 py-2 text-xs font-bold ${
                  volActionModal.mode === 'delete'
                    ? 'bg-rose-600 text-white hover:bg-rose-500'
                    : 'bg-[#E8C4B0] text-[#07070A] hover:opacity-90'
                }`}
              >
                {volActionModal.mode === 'edit' ? 'Save Changes' : 'Confirm Delete'}
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === 'participants' && (
      <section className="space-y-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#F4E9E4]">
                Signed-Up Participant Accounts ({selfRegisteredUsers.length})
              </h2>
              <p className="text-xs text-[#B89AA2] mt-0.5">
                Participants &amp; students who signed up directly (separate from admin-assigned roles).
              </p>
            </div>
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Filter signed-up participants by name or email..."
              className="w-full max-w-xs rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4] placeholder:text-[#8A6B73] outline-none focus:border-[#E8C4B0]"
            />
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#2A2229] bg-[#101015] text-[#F4E9E4] shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2A2229] bg-[#07070A] px-5 py-3">
              <span className="font-mono text-xs font-semibold uppercase text-[#F2D9A6]">
                Signed-Up Accounts ({selfRegisteredUsers.length})
              </span>
              <span className="text-[11px] text-[#B89AA2]">
                Self-registered participants &amp; students
              </span>
            </div>
            <div className="divide-y divide-[#2A2229]">
              {selfRegisteredUsers.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-[#B89AA2]">
                  No signed-up participant accounts match your filter.
                </div>
              ) : (
                selfRegisteredUsers.map((u) => renderUserRow(u, true))
              )}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* SECTION 2C: REGISTERED TEAMS & PASSES (SEPARATE TAB WITH SEARCH & SORT) */}
      {activeTab === 'teams' && (
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#F4E9E4]">
              Registered Teams &amp; Passes ({filteredTeams.length}{filteredTeams.length !== tickets.length ? ` / ${tickets.length}` : ''})
            </h2>
            <p className="text-xs text-[#B89AA2] mt-0.5">
              Search, sort, edit, or delete registered teams, mobile numbers, member emails, and 3-day check-in status.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {currentUser?.role === 'superadmin' && (
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8C4B0] px-3 py-1.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6]"
              >
                <Plus className="h-3.5 w-3.5" /> Add New Team
              </Link>
            )}
            <input
              type="search"
              value={teamSearch}
              onChange={(e) => setTeamSearch(e.target.value)}
              placeholder="Filter teams by name, code, leader, mobile..."
              className="w-64 rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs text-[#F4E9E4] placeholder:text-[#8A6B73] outline-none focus:border-[#E8C4B0]"
            />
            <select
              value={teamSort}
              onChange={(e) => setTeamSort(e.target.value as 'newest' | 'name' | 'status' | 'code')}
              className="rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs font-semibold text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
            >
              <option value="newest">Sort: Newest</option>
              <option value="name">Sort: Team Name (A–Z)</option>
              <option value="status">Sort: Status</option>
              <option value="code">Sort: Pass Code</option>
            </select>
          </div>
        </div>

        {savedTeamBanner && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-300 transition-all duration-300 animate-fade-in">
            <CheckCircle className="h-4 w-4 shrink-0" />
            <span>{savedTeamBanner}</span>
          </div>
        )}

        {isSuperAdmin && editingTeam && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingTeam(true);
              const cleanMembers = editingTeam.members.filter((m) => m.name.trim());
              const ok = await updateTeamTicket(editingTeam.id, {
                teamName: editingTeam.teamName.trim(),
                userName: editingTeam.userName.trim(),
                userEmail: editingTeam.userEmail.trim(),
                leaderPhone: editingTeam.leaderPhone.trim(),
                assignedRoom: editingTeam.assignedRoom.trim(),
                status: editingTeam.status,
                members: cleanMembers.map((m) => m.name.trim()),
                memberEmails: cleanMembers.map((m) => m.email.trim().toLowerCase()),
              });
              setSavingTeam(false);
              if (ok) {
                const updatedName = editingTeam.teamName.trim();
                setEditingTeam(null);
                setSavedTeamBanner(`Saved team "${updatedName}" (${editingTeam.code}) to database.`);
                setTimeout(() => setSavedTeamBanner(null), 4000);
              }
            }}
            className="rounded-2xl border border-[#E8C4B0]/40 bg-[#101015] p-5 text-[#F4E9E4] space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#2A2229] pb-3">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#E8C4B0]">
                  Superadmin Team Editor &bull; {editingTeam.code}
                </span>
                <h3 className="font-serif text-lg font-bold text-[#F4E9E4]">
                  Edit {editingTeam.teamName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingTeam(null)}
                className="rounded-full border border-[#2A2229] p-1.5 text-[#B89AA2] hover:text-[#F4E9E4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-[11px] font-semibold text-[#E8C4B0]">Team Name</label>
                <input
                  required
                  value={editingTeam.teamName}
                  onChange={(e) => setEditingTeam({ ...editingTeam, teamName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#E8C4B0]">Leader Name</label>
                <input
                  required
                  value={editingTeam.userName}
                  onChange={(e) => setEditingTeam({ ...editingTeam, userName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#E8C4B0]">Leader Email</label>
                <input
                  type="email"
                  required
                  value={editingTeam.userEmail}
                  onChange={(e) => setEditingTeam({ ...editingTeam, userEmail: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 font-mono text-xs text-[#F4E9E4]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#E8C4B0]">Leader Mobile</label>
                <input
                  value={editingTeam.leaderPhone}
                  onChange={(e) => setEditingTeam({ ...editingTeam, leaderPhone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 font-mono text-xs text-[#F4E9E4]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#E8C4B0]">Assigned Room</label>
                <input
                  value={editingTeam.assignedRoom}
                  onChange={(e) => setEditingTeam({ ...editingTeam, assignedRoom: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4]"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#E8C4B0]">Status</label>
                <select
                  value={editingTeam.status}
                  onChange={(e) =>
                    setEditingTeam({ ...editingTeam, status: e.target.value as Ticket['status'] })
                  }
                  className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4]"
                >
                  <option value="confirmed">Confirmed</option>
                  <option value="pending">Pending</option>
                  <option value="waitlisted">Waitlisted</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#F2D9A6]">
                  Team Members ({editingTeam.members.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setEditingTeam({
                      ...editingTeam,
                      members: [...editingTeam.members, { name: '', email: '' }],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-[#2A2229] px-3 py-1 font-mono text-[10px] text-[#E8C4B0] hover:border-[#E8C4B0]"
                >
                  <Plus className="h-3 w-3" /> Add Member
                </button>
              </div>
              {editingTeam.members.map((m, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-12 items-center">
                  <span className="font-mono text-[10px] font-bold text-[#F2D9A6] sm:col-span-1">
                    P{idx + 1}
                  </span>
                  <input
                    value={m.name}
                    onChange={(e) =>
                      setEditingTeam({
                        ...editingTeam,
                        members: editingTeam.members.map((row, i) =>
                          i === idx ? { ...row, name: e.target.value } : row
                        ),
                      })
                    }
                    placeholder="Member name"
                    className="rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-1.5 text-xs text-[#F4E9E4] sm:col-span-5"
                  />
                  <input
                    type="email"
                    value={m.email}
                    onChange={(e) =>
                      setEditingTeam({
                        ...editingTeam,
                        members: editingTeam.members.map((row, i) =>
                          i === idx ? { ...row, email: e.target.value } : row
                        ),
                      })
                    }
                    placeholder="Member email"
                    className="rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-1.5 font-mono text-xs text-[#B89AA2] sm:col-span-5"
                  />
                  <button
                    type="button"
                    disabled={editingTeam.members.length <= 1}
                    onClick={() =>
                      setEditingTeam({
                        ...editingTeam,
                        members: editingTeam.members.filter((_, i) => i !== idx),
                      })
                    }
                    className="justify-self-end text-[#C98B9B] hover:text-rose-400 disabled:opacity-30 sm:col-span-1"
                    aria-label={`Remove member ${idx + 1}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#2A2229]">
              <button
                type="button"
                onClick={() => setEditingTeam(null)}
                className="rounded-full border border-[#2A2229] px-4 py-1.5 text-xs font-semibold text-[#B89AA2] hover:text-[#F4E9E4]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingTeam}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#E8C4B0] px-5 py-1.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" /> {savingTeam ? 'Saving...' : 'Save Team'}
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto rounded-2xl border border-[#2A2229] bg-[#101015] text-[#F4E9E4]">
          {filteredTeams.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#B89AA2]">
              {tickets.length === 0 ? 'No participant team registrations yet.' : 'No teams match your filter.'}
            </p>
          ) : (
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-[#2A2229] bg-[#07070A] text-[10px] uppercase text-[#E8C4B0]">
                <tr>
                  <th className="px-4 py-3">Pass Code</th>
                  <th className="px-4 py-3">Team Name</th>
                  <th className="px-4 py-3">Leader &amp; Mobile</th>
                  <th className="px-4 py-3">Members</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3">3-Day Check-In</th>
                  {isSuperAdmin && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2A2229]">
                {filteredTeams.map((t) => (
                  <tr key={t.id} className="hover:bg-[#07070A]/50">
                    <td className="px-4 py-3 font-bold text-[#F2D9A6]">{t.code}</td>
                    <td className="px-4 py-3">
                      <div className="font-sans font-semibold text-[#F4E9E4]">{t.teamName}</div>
                      <div className="text-[10px] text-[#B89AA2]">
                        Registered: {formatDmyDateTime(t.bookedAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-[#F4E9E4]">{t.userName}</div>
                      <div className="text-[10px] text-[#B89AA2]">
                        {t.leaderPhone || '—'} &bull; {t.userEmail}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[#B89AA2]">
                      {t.members.join(', ')}
                    </td>
                    <td className="px-4 py-3 text-[#E8C4B0]">{t.assignedRoom || 'Unassigned'}</td>
                    <td className="px-4 py-3 text-[10px]">
                      D1: {t.day1CheckedIn || t.checkedIn ? 'YES' : 'NO'} &bull; D2:{' '}
                      {t.day2CheckedIn ? 'YES' : 'NO'} &bull; D3: {t.day3CheckedIn ? 'YES' : 'NO'}
                    </td>
                    {isSuperAdmin && (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingTeam({
                                id: t.id,
                                code: t.code,
                                teamName: t.teamName,
                                userName: t.userName,
                                userEmail: t.userEmail || '',
                                leaderPhone: t.leaderPhone || '',
                                assignedRoom: t.assignedRoom || '',
                                status: t.status,
                                members: (t.members || []).map((name, i) => ({
                                  name,
                                  email: t.memberEmails?.[i] || (i === 0 ? t.userEmail || '' : ''),
                                })),
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-[#2A2229] bg-[#07070A] px-2.5 py-1 text-[10px] font-semibold text-[#E8C4B0] hover:border-[#E8C4B0]"
                          >
                            <Pencil className="h-3 w-3" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setAttendanceModal({
                                ticket: t,
                                d1: Boolean(t.day1CheckedIn),
                                d2: Boolean(t.day2CheckedIn),
                                d3: Boolean(t.day3CheckedIn),
                                password: '',
                                busy: false,
                                error: '',
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-950/20 px-2.5 py-1 text-[10px] font-semibold text-amber-300 hover:bg-amber-950/40"
                          >
                            Attendance
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteAuthTarget({
                                kind: 'team',
                                id: t.id,
                                label: `${t.teamName} (${t.code})`,
                              });
                              setDeletePasskey('');
                              setDeleteError('');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-950/20 px-2.5 py-1 text-[10px] font-semibold text-rose-300 hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
      )}

      {/* SECTION 2D: SUPERADMIN ROUND 2 C QUIZ CONTROL PANEL */}
      {activeTab === 'attendance' && (() => {
        const rows = tickets
          .flatMap((t) => {
            const members = Array.isArray(t.members) && t.members.length > 0 ? t.members : [t.userName || 'Leader'];
            const emails = Array.isArray(t.memberEmails) ? t.memberEmails : [];
            const d1 = Boolean(t.day1CheckedIn || t.checkedIn);
            const d2 = Boolean(t.day2CheckedIn);
            const d3 = Boolean(t.day3CheckedIn);
            return members.map((m, idx) => ({
              key: `${t.id}-${idx}`,
              memberLabel: `P${idx + 1}`,
              memberName: m,
              memberEmail: emails[idx] || (idx === 0 ? t.userEmail : '') || '—',
              teamCode: t.code,
              teamName: t.teamName,
              assignedRoom: t.assignedRoom || 'Unassigned',
              d1,
              d2,
              d3,
            }));
          });

        const isPresentForSelectedDay = (r: (typeof rows)[number]) =>
          attDay === 'day1' ? r.d1 : attDay === 'day2' ? r.d2 : attDay === 'day3' ? r.d3 : (r.d1 || r.d2 || r.d3);

        const q = attSearch.trim().toLowerCase();
        const filtered = rows
          .filter((r) => {
            if (q && !`${r.memberName} ${r.memberEmail} ${r.teamName} ${r.teamCode} ${r.assignedRoom}`.toLowerCase().includes(q)) {
              return false;
            }
            const present = isPresentForSelectedDay(r);
            if (attStatus === 'present' && !present) return false;
            if (attStatus === 'absent' && present) return false;
            return true;
          })
          .sort((a, b) => {
            if (attSort === 'name') return a.memberName.localeCompare(b.memberName);
            if (attSort === 'status') return Number(isPresentForSelectedDay(b)) - Number(isPresentForSelectedDay(a));
            return a.teamCode.localeCompare(b.teamCode);
          });

        const presentCount = rows.filter(isPresentForSelectedDay).length;

        return (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2A2229] bg-[#101015] p-4">
              <div className="flex flex-wrap items-center gap-2">
                {(['day1', 'day2', 'day3', 'all'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setAttDay(d)}
                    className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold uppercase transition ${
                      attDay === d
                        ? 'bg-[#E8C4B0] text-[#07070A]'
                        : 'border border-[#2A2229] bg-[#07070A] text-[#B89AA2] hover:text-[#F4E9E4]'
                    }`}
                  >
                    {d === 'all' ? 'All Days' : d.replace('day', 'Day ')}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                <span className="rounded-lg border border-[#2A2229] bg-[#07070A] px-2.5 py-1 text-[#F4E9E4]">
                  Total: {rows.length}
                </span>
                <span className="rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-2.5 py-1 text-emerald-300">
                  Present: {presentCount}
                </span>
                <span className="rounded-lg border border-rose-500/30 bg-rose-950/30 px-2.5 py-1 text-rose-300">
                  Absent: {rows.length - presentCount}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={attSearch}
                onChange={(e) => setAttSearch(e.target.value)}
                placeholder="Search participant, email, team, code, room..."
                className="flex-1 min-w-[220px] rounded-lg border border-[#2A2229] bg-[#0B0A0F] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
              />
              <select
                value={attStatus}
                onChange={(e) => setAttStatus(e.target.value as typeof attStatus)}
                className="rounded-lg border border-[#2A2229] bg-[#0B0A0F] px-3 py-2 font-mono text-xs text-[#F4E9E4]"
              >
                <option value="all">All Status</option>
                <option value="present">Present Only</option>
                <option value="absent">Absent Only</option>
              </select>
              <select
                value={attSort}
                onChange={(e) => setAttSort(e.target.value as typeof attSort)}
                className="rounded-lg border border-[#2A2229] bg-[#0B0A0F] px-3 py-2 font-mono text-xs text-[#F4E9E4]"
              >
                <option value="team">Sort: Team Code</option>
                <option value="name">Sort: Participant Name</option>
                <option value="status">Sort: Present First</option>
              </select>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#2A2229] bg-[#0B0A0F]">
              <table className="w-full text-left font-mono text-xs text-[#F4E9E4]">
                <thead className="border-b border-[#2A2229] bg-[#101015] text-[10px] uppercase text-[#B89AA2]">
                  <tr>
                    <th className="px-4 py-2.5">Participant</th>
                    <th className="px-4 py-2.5">Team</th>
                    <th className="px-4 py-2.5">Place</th>
                    <th className="px-4 py-2.5">Day 1</th>
                    <th className="px-4 py-2.5">Day 2</th>
                    <th className="px-4 py-2.5">Day 3</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A2229]/60">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#B89AA2]">
                        No participants match your filter.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((r) => (
                      <tr key={r.key} className="hover:bg-[#101015]/60">
                        <td className="px-4 py-2.5">
                          <div className="font-sans font-semibold text-[#F4E9E4]">
                            <span className="mr-1.5 rounded bg-[#1A161C] px-1.5 py-0.5 font-mono text-[10px] text-[#E8C4B0]">
                              {r.memberLabel}
                            </span>
                            {r.memberName}
                          </div>
                          <div className="text-[10px] text-[#B89AA2]">{r.memberEmail}</div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold text-[#E8C4B0]">{r.teamCode}</div>
                          <div className="text-[10px] text-[#B89AA2]">{r.teamName}</div>
                        </td>
                        <td className="px-4 py-2.5 text-[#B89AA2]">{r.assignedRoom}</td>
                        <td className="px-4 py-2.5">
                          <span className={r.d1 ? 'text-emerald-400 font-bold' : 'text-[#6B6861]'}>
                            {r.d1 ? 'YES' : 'NO'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={r.d2 ? 'text-emerald-400 font-bold' : 'text-[#6B6861]'}>
                            {r.d2 ? 'YES' : 'NO'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={r.d3 ? 'text-emerald-400 font-bold' : 'text-[#6B6861]'}>
                            {r.d3 ? 'YES' : 'NO'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {activeTab === 'quiz' && mainEvent && (
        <section className="space-y-4">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#F4E9E4]">
              Round 2 C Programming Quiz Control
            </h2>
            <p className="text-xs text-[#B89AA2] mt-0.5">
              Manage C MCQ questions, bulk-import JSON, monitor live team progress &amp; strikes, and reset attempts.
            </p>
          </div>
          <QuizControlPanel
            eventId={mainEvent.id}
            isSuperAdmin={Boolean(isSuperAdmin)}
            isReadOnlyAdmin={currentUser.role === 'admin'}
          />
        </section>
      )}

      {/* SECTION: CERTIFICATES APPROVAL (SUPERADMIN + MANDATORY BULK PASSWORD) */}
      {activeTab === 'certificates' && (
        <section className="space-y-6 rounded-2xl border border-[#2A2229] bg-[#101015] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2A2229] pb-4">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#F4E9E4]">
                Certificate Templates &amp; Issuance Approvals
              </h2>
              <p className="mt-1 text-xs text-[#B89AA2]">
                Review templates and issuance batches submitted by Certificate Issuers. Superadmin + Bulk Password is required for every approval or rejection.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setMailAuthAction('certificates');
                setMailAuthPassword('');
                setMailAuthError('');
                setMailAuthSuccess('');
              }}
              className="inline-flex items-center gap-1.5 rounded border border-[#E8C4B0]/50 bg-[#07070A] px-3 py-2 text-xs font-semibold text-[#E8C4B0] hover:border-[#F2D9A6]"
            >
              <Award className="h-3.5 w-3.5" /> Email Approved E-Certificates
            </button>
          </div>

          {currentUser?.role === 'superadmin' && mainEvent && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!saTplName.trim() || !saTplUrl.trim()) return;
                setSaTplUploading(true);
                try {
                  const token =
                    sessionStorage.getItem('biet_auth_token') ||
                    localStorage.getItem('biet_auth_token');
                  const res = await fetch(`/api/events/${mainEvent.id}/certificates/templates`, {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    },
                    body: JSON.stringify({
                      name: saTplName.trim(),
                      category: saTplCategory,
                      templateUrl: saTplUrl.trim(),
                    }),
                  });
                  const data = await res.json().catch(() => ({}));
                  if (!res.ok) {
                    alert(data.error || 'Failed to upload template');
                  } else {
                    setSaTplName('');
                    setSaTplUrl('');
                    void refreshBootstrap();
                  }
                } finally {
                  setSaTplUploading(false);
                }
              }}
              className="rounded-xl border border-[#2A2229] bg-[#07070A] p-4 space-y-3"
            >
              <div className="font-mono text-xs uppercase tracking-wider text-[#E8C4B0]">
                Upload Certificate Template (Superadmin)
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  required
                  value={saTplName}
                  onChange={(e) => setSaTplName(e.target.value)}
                  placeholder="Template Name"
                  className="rounded-xl border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
                <select
                  value={saTplCategory}
                  onChange={(e) => setSaTplCategory(e.target.value)}
                  className="rounded-xl border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                >
                  <option value="participation">Participation</option>
                  <option value="winner_1">Winner — 1st Prize</option>
                  <option value="winner_2">Winner — 2nd Prize</option>
                  <option value="winner_3">Winner — 3rd Prize</option>
                  <option value="volunteer">Volunteer</option>
                  <option value="organizer">Organizer</option>
                  <option value="special">Special Mention</option>
                </select>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 450 * 1024) {
                      alert('Template file must be under 450 KB (or paste an HTTPS URL).');
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') setSaTplUrl(reader.result);
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="text-xs text-[#B89AA2]"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  required
                  value={saTplUrl}
                  onChange={(e) => setSaTplUrl(e.target.value)}
                  placeholder="Or paste template HTTPS URL..."
                  className="flex-1 rounded-xl border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
                <button
                  type="submit"
                  disabled={saTplUploading || !saTplName.trim() || !saTplUrl.trim()}
                  className="rounded-xl bg-[#E8C4B0] px-4 py-2 text-xs font-bold text-[#07070A] disabled:opacity-50"
                >
                  {saTplUploading ? 'Uploading...' : 'Upload Template'}
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <h3 className="font-mono text-xs uppercase tracking-wider text-[#E8C4B0]">
                Uploaded Templates ({certTemplates.length})
              </h3>
              {certTemplates.length === 0 && (
                <p className="rounded-xl border border-[#2A2229] bg-[#07070A] p-4 text-xs text-[#B89AA2]">
                  No certificate templates uploaded yet.
                </p>
              )}
              {certTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-xl border border-[#2A2229] bg-[#07070A] p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#F4E9E4]">{tpl.name}</div>
                      <div className="font-mono text-[11px] text-[#B89AA2]">
                        {tpl.category} • by {tpl.uploadedBy}
                      </div>
                    </div>
                    <span className="rounded-full border border-[#2A2229] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#E8C4B0]">
                      {tpl.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {tpl.templateUrl && (
                      <a
                        href={tpl.templateUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded border border-[#2A2229] px-2.5 py-1 font-mono text-[11px] text-[#E8C4B0] hover:border-[#E8C4B0]"
                      >
                        Preview Template
                      </a>
                    )}
                    {currentUser?.role === 'superadmin' && tpl.status === 'pending_approval' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setCertReviewPassword('');
                            setCertReviewReason('');
                            setCertReviewModal({
                              targetType: 'template',
                              targetId: tpl.id,
                              action: 'approve',
                              label: tpl.name,
                            });
                          }}
                          className="rounded bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCertReviewPassword('');
                            setCertReviewReason('');
                            setCertReviewModal({
                              targetType: 'template',
                              targetId: tpl.id,
                              action: 'reject',
                              label: tpl.name,
                            });
                          }}
                          className="rounded border border-rose-500/40 px-3 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {currentUser?.role === 'superadmin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setCertDeletePassword('');
                          setCertDeleteError('');
                          setCertDeleteModal({
                            targetType: 'template',
                            targetId: tpl.id,
                            label: tpl.name,
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded border border-rose-500/40 px-2.5 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <h3 className="font-mono text-xs uppercase tracking-wider text-[#E8C4B0]">
                Issuance Batches ({certRequests.length})
              </h3>
              {certRequests.length === 0 && (
                <p className="rounded-xl border border-[#2A2229] bg-[#07070A] p-4 text-xs text-[#B89AA2]">
                  No certificate issuance batches submitted yet.
                </p>
              )}
              {certRequests.map((reqItem) => (
                <div
                  key={reqItem.id}
                  className="rounded-xl border border-[#2A2229] bg-[#07070A] p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#F4E9E4]">{reqItem.templateName}</div>
                      <div className="font-mono text-[11px] text-[#B89AA2]">
                        {reqItem.teamCodes.length} team(s) • {reqItem.category} • by {reqItem.requestedBy}
                      </div>
                      {reqItem.note && (
                        <div className="mt-1 text-xs text-[#D0BCC2]">Note: {reqItem.note}</div>
                      )}
                    </div>
                    <span className="rounded-full border border-[#2A2229] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#E8C4B0]">
                      {reqItem.status.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-[#B89AA2]">
                    {reqItem.teamCodes.length > 0
                      ? `Teams: ${reqItem.teamCodes.join(', ')}`
                      : `Organizer / Volunteer Recipients: ${(reqItem.customRecipients || []).length}`}
                  </div>
                  {Array.isArray(reqItem.customRecipients) && reqItem.customRecipients.length > 0 && (
                    <div className="rounded border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 font-mono text-[10px] text-sky-200 space-y-0.5">
                      {reqItem.customRecipients.map((cr, i) => (
                        <div key={i}>
                          {cr.role.toUpperCase()}: {cr.name} ({cr.email})
                        </div>
                      ))}
                    </div>
                  )}
                  {Array.isArray(reqItem.recipientUpdates) && reqItem.recipientUpdates.length > 0 && (
                    <div className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 font-mono text-[10px] text-amber-200">
                      {reqItem.recipientUpdates.map((u, i) => (
                        <div key={i}>
                          Name/Email Edit ({u.teamCode} P{u.memberIndex + 1}): {u.newName || '—'} • {u.newEmail || '—'}
                        </div>
                      ))}
                    </div>
                  )}
                  {currentUser?.role === 'superadmin' && reqItem.status === 'pending_approval' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCertReviewPassword('');
                          setCertReviewReason('');
                          setCertReviewModal({
                            targetType: 'request',
                            targetId: reqItem.id,
                            action: 'approve',
                            label: `${reqItem.templateName} (${reqItem.teamCodes.length} teams)`,
                          });
                        }}
                        className="rounded bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        Approve Batch
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCertReviewPassword('');
                          setCertReviewReason('');
                          setCertReviewModal({
                            targetType: 'request',
                            targetId: reqItem.id,
                            action: 'reject',
                            label: `${reqItem.templateName} (${reqItem.teamCodes.length} teams)`,
                          });
                        }}
                        className="rounded border border-rose-500/40 px-3 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                  {currentUser?.role === 'superadmin' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCertDeletePassword('');
                          setCertDeleteError('');
                          setCertDeleteModal({
                            targetType: 'request',
                            targetId: reqItem.id,
                            label: `${reqItem.templateName} (${reqItem.teamCodes.length} teams)`,
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded border border-rose-500/40 px-2.5 py-1 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {certDeleteModal && mainEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setCertDeleteBusy(true);
              setCertDeleteError('');
              try {
                const token =
                  sessionStorage.getItem('biet_auth_token') ||
                  localStorage.getItem('biet_auth_token');
                const res = await fetch(`/api/events/${mainEvent.id}/certificates/delete`, {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                  },
                  body: JSON.stringify({
                    targetType: certDeleteModal.targetType,
                    targetId: certDeleteModal.targetId,
                    password: certDeletePassword,
                  }),
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                  setCertDeleteError(data.error || 'Failed to delete certificate item.');
                } else {
                  setCertDeleteModal(null);
                  setCertDeletePassword('');
                  setCertDeleteError('');
                  void refreshBootstrap();
                }
              } finally {
                setCertDeleteBusy(false);
              }
            }}
            className="w-full max-w-md rounded-2xl border border-[#2A2229] bg-[#101015] p-6 space-y-4 text-[#F4E9E4]"
          >
            <div className="flex items-center gap-2 text-rose-400">
              <Trash2 className="h-5 w-5" />
              <h3 className="font-serif text-lg font-bold">
                Delete {certDeleteModal.targetType === 'template' ? 'Template' : 'Issuance Batch'}
              </h3>
            </div>
            <p className="text-xs text-[#B89AA2]">
              Permanently delete <strong className="text-[#F4E9E4]">{certDeleteModal.label}</strong>? Enter the bulk password to confirm.
            </p>
            <input
              type="password"
              required
              autoFocus
              value={certDeletePassword}
              onChange={(e) => setCertDeletePassword(e.target.value)}
              placeholder="Bulk password"
              className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-rose-400"
            />
            {certDeleteError && (
              <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {certDeleteError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setCertDeleteModal(null);
                  setCertDeletePassword('');
                  setCertDeleteError('');
                }}
                className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs text-[#B89AA2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={certDeleteBusy || !certDeletePassword}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {certDeleteBusy ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </form>
        </div>
      )}

      {certReviewModal && mainEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!certReviewPassword.trim()) return;
              setCertReviewBusy(true);
              try {
                const token =
                  sessionStorage.getItem('biet_auth_token') ||
                  localStorage.getItem('biet_auth_token');
                const res = await fetch(`/api/events/${mainEvent.id}/certificates/approve`, {
                  method: 'PATCH',
                  headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                  },
                  body: JSON.stringify({
                    targetType: certReviewModal.targetType,
                    targetId: certReviewModal.targetId,
                    action: certReviewModal.action,
                    password: certReviewPassword,
                    reason: certReviewReason.trim() || undefined,
                  }),
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                  alert(data.error || 'Certificate review failed');
                } else {
                  setCertReviewModal(null);
                  void refreshBootstrap();
                }
              } finally {
                setCertReviewBusy(false);
              }
            }}
            className="w-full max-w-md rounded-2xl border border-[#2A2229] bg-[#101015] p-6 text-[#F4E9E4] shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-2 text-[#E8C4B0]">
              <Lock className="h-4 w-4" />
              <h3 className="font-serif text-xl font-bold">
                {certReviewModal.action === 'approve' ? 'Approve' : 'Reject'} Certificate
              </h3>
            </div>
            <p className="text-xs text-[#B89AA2]">{certReviewModal.label}</p>
            {certReviewModal.action === 'reject' && (
              <input
                type="text"
                value={certReviewReason}
                onChange={(e) => setCertReviewReason(e.target.value)}
                placeholder="Rejection reason (optional)"
                className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
              />
            )}
            <input
              type="password"
              required
              autoFocus
              value={certReviewPassword}
              onChange={(e) => setCertReviewPassword(e.target.value)}
              placeholder="Enter mandatory bulk password"
              className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCertReviewModal(null)}
                className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs text-[#B89AA2]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={certReviewBusy || !certReviewPassword.trim()}
                className="rounded-lg bg-[#E8C4B0] px-4 py-2 text-xs font-bold text-[#07070A] disabled:opacity-50"
              >
                {certReviewBusy ? 'Processing...' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}

      {attendanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!attendanceModal.password.trim()) return;
              setAttendanceModal((m) => (m ? { ...m, busy: true, error: '' } : null));
              try {
                const token =
                  sessionStorage.getItem('biet_auth_token') ||
                  localStorage.getItem('biet_auth_token');
                const res = await fetch(
                  `/api/tickets/${attendanceModal.ticket.id}/attendance`,
                  {
                    method: 'PATCH',
                    headers: {
                      'Content-Type': 'application/json',
                      ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    },
                    body: JSON.stringify({
                      action: 'alter',
                      day1CheckedIn: attendanceModal.d1,
                      day2CheckedIn: attendanceModal.d2,
                      day3CheckedIn: attendanceModal.d3,
                      password: attendanceModal.password,
                    }),
                  }
                );
                const data = await res.json().catch(() => ({}));
                if (!res.ok) {
                  setAttendanceModal((m) =>
                    m ? { ...m, busy: false, error: data.error || 'Failed to update attendance' } : null
                  );
                } else {
                  setAttendanceModal(null);
                  void refreshBootstrap();
                }
              } catch {
                setAttendanceModal((m) =>
                  m ? { ...m, busy: false, error: 'Network error' } : null
                );
              }
            }}
            className="w-full max-w-md rounded-2xl border border-[#2A2229] bg-[#101015] p-6 text-[#F4E9E4] shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-2 text-[#E8C4B0]">
              <Lock className="h-4 w-4" />
              <h3 className="font-serif text-xl font-bold">
                Alter / Reverse Attendance
              </h3>
            </div>
            <p className="text-xs text-[#B89AA2]">
              {attendanceModal.ticket.teamName} ({attendanceModal.ticket.code}) — Superadmin + bulk password required.
            </p>
            <div className="flex items-center gap-4 text-xs">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={attendanceModal.d1}
                  onChange={(e) =>
                    setAttendanceModal((m) => (m ? { ...m, d1: e.target.checked } : null))
                  }
                  className="accent-[#E8C4B0]"
                />
                Day 1
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={attendanceModal.d2}
                  onChange={(e) =>
                    setAttendanceModal((m) => (m ? { ...m, d2: e.target.checked } : null))
                  }
                  className="accent-[#E8C4B0]"
                />
                Day 2
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={attendanceModal.d3}
                  onChange={(e) =>
                    setAttendanceModal((m) => (m ? { ...m, d3: e.target.checked } : null))
                  }
                  className="accent-[#E8C4B0]"
                />
                Day 3
              </label>
            </div>
            <input
              type="password"
              required
              autoFocus
              value={attendanceModal.password}
              onChange={(e) =>
                setAttendanceModal((m) => (m ? { ...m, password: e.target.value } : null))
              }
              placeholder="Enter Superadmin bulk password"
              className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
            />
            {attendanceModal.error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {attendanceModal.error}
              </div>
            )}
            <div className="flex flex-wrap justify-between gap-2">
              <button
                type="button"
                disabled={attendanceModal.busy || !attendanceModal.password.trim()}
                onClick={async () => {
                  setAttendanceModal((m) => (m ? { ...m, busy: true, error: '' } : null));
                  const token =
                    sessionStorage.getItem('biet_auth_token') ||
                    localStorage.getItem('biet_auth_token');
                  const res = await fetch(
                    `/api/tickets/${attendanceModal.ticket.id}/attendance`,
                    {
                      method: 'PATCH',
                      headers: {
                        'Content-Type': 'application/json',
                        ...(token ? { Authorization: `Bearer ${token}` } : {}),
                      },
                      body: JSON.stringify({
                        action: 'reverse',
                        password: attendanceModal.password,
                      }),
                    }
                  );
                  const data = await res.json().catch(() => ({}));
                  if (!res.ok) {
                    setAttendanceModal((m) =>
                      m ? { ...m, busy: false, error: data.error || 'Failed to reverse' } : null
                    );
                  } else {
                    setAttendanceModal(null);
                    void refreshBootstrap();
                  }
                }}
                className="rounded-lg border border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/10 disabled:opacity-50"
              >
                Reverse / Delete All
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAttendanceModal(null)}
                  className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs text-[#B89AA2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={attendanceModal.busy || !attendanceModal.password.trim()}
                  className="rounded-lg bg-[#E8C4B0] px-4 py-2 text-xs font-bold text-[#07070A] disabled:opacity-50"
                >
                  {attendanceModal.busy ? 'Saving...' : 'Save Attendance'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* SECTION 3: NOTIFICATIONS (TECHNICAL SOS) & CAMPUS EMERGENCY BROADCAST DISPATCHER */}
      {activeTab === 'broadcast' && (
      <section className="space-y-6">
        {/* Technical SOS Inbox from Room Supervisors */}
        <div className="rounded-2xl border border-rose-500/35 bg-[#101015] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono text-xs uppercase tracking-wider text-rose-300 flex items-center gap-1.5 font-bold">
                <AlertCircle className="w-3.5 h-3.5" /> Supervisor Technical SOS Alerts
              </span>
              <p className="text-xs text-[#B89AA2] mt-0.5">
                Live high-priority alerts reported from event rooms and labs.
              </p>
            </div>
            <button
              type="button"
              onClick={fetchSosAlerts}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-1.5 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0]"
            >
              <RefreshCw className="h-3 w-3" /> Refresh
            </button>
          </div>

          {sosAlerts.length === 0 ? (
            <div className="rounded-xl border border-[#2A2229] bg-[#07070A] px-4 py-5 text-center text-xs text-[#B89AA2]">
              No Technical SOS alerts reported.
            </div>
          ) : (
            <div className="space-y-2.5">
              {sosAlerts.map((alert) => {
                const isOpen = alert.status === 'open';
                return (
                  <div
                    key={alert.id}
                    className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border p-3.5 ${
                      isOpen
                        ? 'border-rose-500/45 bg-rose-950/20'
                        : 'border-[#2A2229] bg-[#07070A] opacity-70'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                            isOpen
                              ? 'bg-rose-500 text-white'
                              : 'bg-emerald-950/80 text-emerald-300 border border-emerald-700/50'
                          }`}
                        >
                          {isOpen ? 'OPEN SOS' : 'RESOLVED'}
                        </span>
                        <span className="font-mono text-xs font-bold text-[#E8C4B0]">
                          {alert.room}
                        </span>
                        <span className="text-[11px] text-[#B89AA2]">
                          &bull; {alert.eventTitle} &bull; By {alert.reportedBy}
                        </span>
                      </div>
                      <p className="text-xs text-[#F4E9E4] leading-relaxed">{alert.issue}</p>
                      <div className="font-mono text-[10px] text-[#B89AA2]">
                        Reported {formatDmyDateTime(alert.createdAt)}
                        {alert.resolvedBy ? ` • Resolved by ${alert.resolvedBy}` : ''}
                      </div>
                    </div>
                    {isOpen && (
                      <button
                        type="button"
                        onClick={async () => {
                          const token =
                            sessionStorage.getItem('biet_auth_token') ||
                            localStorage.getItem('biet_auth_token') ||
                            '';
                          const resp = await fetch(`/api/admin/sos/${encodeURIComponent(alert.id)}`, {
                            method: 'PATCH',
                            headers: token ? { Authorization: `Bearer ${token}` } : {},
                          });
                          if (resp.ok) {
                            fetchSosAlerts();
                          }
                        }}
                        className="shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 transition-colors"
                      >
                        Mark Resolved
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-[#E8C4B0] flex items-center gap-1.5 font-bold">
            <Radio className="w-3.5 h-3.5" /> Live Central Broadcast Desk
          </span>
          <h2 className="mt-1 font-serif text-2xl font-bold text-[#F4E9E4]">
            Emergency Campus Broadcast Dispatcher
          </h2>
          <p className="text-xs text-[#B89AA2] mt-0.5">
            Push urgent announcements directly to the top live marquee ticker across all attendee and staff devices.
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!broadcastTitle.trim() || !broadcastMessage.trim()) return;
            setBroadcasting(true);
            try {
              const targets = broadcastTarget === 'all' ? events : events.filter(ev => ev.id === broadcastTarget);
              for (const ev of targets) {
                await addAnnouncement(ev.id, broadcastTitle.trim(), broadcastMessage.trim());
              }
              setBroadcastTitle('');
              setBroadcastMessage('');
              setBroadcastSent(true);
              setTimeout(() => setBroadcastSent(false), 4000);
            } finally {
              setBroadcasting(false);
            }
          }}
          className="rounded-2xl border border-[#2A2229] bg-[#101015] p-6 space-y-4 shadow-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#E8C4B0]">
                Target Audience
              </label>
              <select
                value={broadcastTarget}
                onChange={(e) => setBroadcastTarget(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs font-semibold text-[#F4E9E4] focus:border-[#E8C4B0] outline-none"
              >
                <option value="all">📢 All Campus Attendees &amp; Events</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    Event: {ev.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#E8C4B0]">
                Notice Headline
              </label>
              <input
                required
                type="text"
                value={broadcastTitle}
                onChange={(e) => setBroadcastTitle(e.target.value)}
                placeholder="e.g. URGENT: Round 2 Reporting Time Updated to 2:00 PM"
                className="mt-1.5 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3.5 py-2 text-xs font-medium text-[#F4E9E4] placeholder:text-[#D0BCC2] focus:border-[#E8C4B0] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-[#E8C4B0]">
              Detailed Message / Instructions
            </label>
            <textarea
              required
              rows={2}
              value={broadcastMessage}
              onChange={(e) => setBroadcastMessage(e.target.value)}
              placeholder="e.g. Please submit your GitHub repository links via the ticket card dashboard. Helpdesk open at Lab 3."
              className="mt-1.5 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3.5 py-2 text-xs font-medium text-[#F4E9E4] placeholder:text-[#D0BCC2] focus:border-[#E8C4B0] outline-none resize-none"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <div>
              {broadcastSent && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/70 border border-emerald-700/60 px-3 py-1 rounded-full animate-fade-in">
                  <Check className="w-3.5 h-3.5" /> Broadcast live on campus marquee!
                </span>
              )}
            </div>
            <button
              type="submit"
              disabled={broadcasting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#D94E28] hover:bg-[#c2411e] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-sm transition-colors disabled:opacity-50"
            >
              <Radio className="w-4 h-4" />
              {broadcasting ? 'Broadcasting...' : 'Dispatch Live Broadcast'}
            </button>
          </div>
        </form>

        <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-6 space-y-3 shadow-xs">
          <h3 className="font-mono text-xs uppercase tracking-wider text-[#E8C4B0]">
            Active Live Announcements
          </h3>
          {events.every((ev) => !ev.announcements || ev.announcements.length === 0) ? (
            <p className="text-xs text-[#B89AA2]">No announcements posted yet.</p>
          ) : (
            <div className="space-y-2">
              {events.flatMap((ev) =>
                (ev.announcements || []).map((ann) => (
                  <div
                    key={`${ev.id}-${ann.id}`}
                    className="flex items-start justify-between gap-3 rounded-xl border border-[#2A2229] bg-[#07070A] p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#F4E9E4]">{ann.title}</div>
                      <div className="mt-0.5 text-[#B89AA2]">{ann.message}</div>
                      <div className="mt-1 font-mono text-[10px] text-[#8C7077]">
                        {ev.title} • {ann.createdAt}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const token =
                          sessionStorage.getItem('biet_auth_token') ||
                          localStorage.getItem('biet_auth_token');
                        const res = await fetch(
                          `/api/events/${ev.id}/announcements/${encodeURIComponent(ann.id)}`,
                          {
                            method: 'DELETE',
                            headers: token ? { Authorization: `Bearer ${token}` } : {},
                          }
                        );
                        if (res.ok) {
                          void refreshBootstrap();
                        }
                      }}
                      className="shrink-0 inline-flex items-center gap-1 rounded border border-rose-500/40 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3 w-3" /> Delete
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>
      )}
      {activeTab === 'feedbacks' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#F4E9E4]">
                Student &amp; Volunteer Feedbacks
              </h2>
              <p className="text-xs text-[#B89AA2] mt-0.5">
                View all submitted feedback from teams and volunteers ({feedbackList.length} total).
              </p>
            </div>
            <div className="flex items-center gap-2">
              {(['all', 'students', 'volunteers'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFeedbackFilter(f)}
                  className={`rounded-lg border px-3 py-1.5 font-mono text-[11px] uppercase ${
                    feedbackFilter === f
                      ? 'border-[#E8C4B0] bg-[#E8C4B0]/15 text-[#E8C4B0]'
                      : 'border-[#2A2229] bg-[#101015] text-[#B89AA2]'
                  }`}
                >
                  {f}
                </button>
              ))}
              <button
                type="button"
                onClick={async () => {
                  setFeedbackLoading(true);
                  try {
                    const token = sessionStorage.getItem('biet_auth_token') || localStorage.getItem('biet_auth_token');
                    const r = await fetch('/api/feedback', {
                      headers: token ? { Authorization: `Bearer ${token}` } : {},
                    });
                    const d = await r.json().catch(() => ({}));
                    if (r.ok && Array.isArray(d.feedbacks)) setFeedbackList(d.feedbacks);
                  } finally {
                    setFeedbackLoading(false);
                  }
                }}
                className="rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 font-mono text-[11px] text-[#E8C4B0] hover:border-[#E8C4B0]"
              >
                {feedbackLoading ? 'Loading...' : 'Load / Refresh'}
              </button>
            </div>
          </div>
          {feedbackList.length === 0 ? (
            <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-6 text-xs text-[#B89AA2]">
              Click <strong>Load / Refresh</strong> to fetch submitted feedbacks.
            </div>
          ) : (
            <div className="space-y-3">
              {feedbackList
                .filter((fb) => {
                  const isVol = String(fb.id || '').startsWith('vfb-');
                  if (feedbackFilter === 'volunteers') return isVol;
                  if (feedbackFilter === 'students') return !isVol;
                  return true;
                })
                .map((fb) => (
                  <div key={fb.id} className="rounded-2xl border border-[#2A2229] bg-[#101015] p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-sm text-[#F4E9E4]">{fb.teamName || '—'}</span>
                        <span className="ml-2 font-mono text-[11px] text-[#E8C4B0]">{fb.teamCode}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-[#8C7077]">
                          {fb.submittedAt ? new Date(fb.submittedAt).toLocaleString() : ''}
                        </span>
                        {currentUser?.role === 'superadmin' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const pwd = window.prompt('Enter Superadmin bulk password to delete this feedback:');
                              if (!pwd) return;
                              const prevList = feedbackList;
                              setFeedbackList((prev) => prev.filter((item) => item.id !== fb.id));
                              try {
                                const token =
                                  sessionStorage.getItem('biet_auth_token') ||
                                  localStorage.getItem('biet_auth_token');
                                const r = await fetch(`/api/feedback/${encodeURIComponent(fb.id)}`, {
                                  method: 'DELETE',
                                  headers: {
                                    'Content-Type': 'application/json',
                                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                                  },
                                  body: JSON.stringify({ password: pwd }),
                                });
                                if (!r.ok) {
                                  const d = await r.json().catch(() => ({}));
                                  alert(d.error || 'Failed to delete feedback.');
                                  setFeedbackList(prevList);
                                }
                              } catch {
                                setFeedbackList(prevList);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded border border-rose-500/40 px-2 py-0.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/10"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {Object.entries(fb.sections || {}).map(([secKey, secVal]) => (
                        <div key={secKey} className="rounded-xl border border-[#2A2229] bg-[#07070A] p-3 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] uppercase text-[#E8C4B0]">{secKey}</span>
                            <span className="font-mono text-[11px] text-amber-300">
                              {'★'.repeat(Number(secVal?.rating || 0))} ({secVal?.rating || 0}/5)
                            </span>
                          </div>
                          <p className="text-[#D0BCC2]">{secVal?.comments || '—'}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </section>
      )}
      {/* Password Confirmation Modal for Bulk Mail */}
      {mailAuthAction && mainEvent && (() => {
        const matchingBroadcastTickets =
          mailAuthAction === 'broadcast'
            ? tickets.filter(
                (t) =>
                  t.eventId === mainEvent.id &&
                  (broadcastMailStatus === 'all' || t.status === broadcastMailStatus)
              )
            : [];
        const uniqueBroadcastEmails = new Set<string>();
        for (const t of matchingBroadcastTickets) {
          for (const em of [t.userEmail, ...(t.memberEmails || [])]) {
            const clean = String(em || '').trim().toLowerCase();
            if (clean) uniqueBroadcastEmails.add(clean);
          }
        }
        return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!mailAuthPassword || mailSending) return;
              if (mailAuthAction === 'broadcast') {
                if (broadcastMailSubject.trim().length < 2) {
                  setMailAuthError('Enter an email subject (at least 2 characters).');
                  return;
                }
                if (broadcastMailBody.trim().length < 2) {
                  setMailAuthError('Enter the email message (at least 2 characters).');
                  return;
                }
              }
              if (mailAuthAction === 'bulk_place') {
                if (!bulkPlaceName.trim()) {
                  setMailAuthError('Please enter a Place / Room name.');
                  return;
                }
              }
              setMailSending(true);
              setMailAuthError('');
              setMailAuthSuccess('');
              const res =
                mailAuthAction === 'passes'
                  ? await sendPassesEmail(mainEvent.id, mailAuthPassword)
                  : mailAuthAction === 'certificates'
                  ? await sendCertificatesEmail(mainEvent.id, mailAuthPassword)
                  : mailAuthAction === 'bulk_place'
                  ? await bulkAssignPlace(mainEvent.id, {
                      password: mailAuthPassword,
                      assignedRoom: bulkPlaceName.trim(),
                      statusFilter: broadcastMailStatus,
                      onlyUnassigned: bulkPlaceOnlyUnassigned,
                    })
                  : await sendBroadcastEmail(mainEvent.id, {
                      password: mailAuthPassword,
                      statusFilter: broadcastMailStatus,
                      subject: broadcastMailSubject.trim(),
                      message: broadcastMailBody.trim(),
                      excludeEmails: broadcastExcludeEmails.trim() || undefined,
                    });
              setMailSending(false);
              if (res.ok) {
                setMailAuthSuccess(res.message);
                setMailAuthPassword('');
              } else {
                setMailAuthError(res.message);
              }
            }}
            className="w-full max-w-lg rounded-2xl border border-[#2A2229] bg-[#101015] p-6 text-[#F4E9E4] shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center gap-2 text-[#E8C4B0]">
              <Lock className="h-4 w-4" />
              <h3 className="font-serif text-xl font-bold">
                {mailAuthAction === 'passes'
                  ? 'Confirm Bulk 3-Day Pass Emails'
                  : mailAuthAction === 'certificates'
                  ? 'Confirm Bulk E-Certificate Emails'
                  : mailAuthAction === 'bulk_place'
                  ? 'Bulk Assign Place / Room'
                  : 'Broadcast Mail to Participants'}
              </h3>
            </div>
            <p className="text-xs text-[#B89AA2]">
              {mailAuthAction === 'passes'
                ? 'Enter the bulk-mail authorization password to dispatch 3-Day QR Passes to confirmed teams who have not received theirs yet.'
                : mailAuthAction === 'certificates'
                ? 'Enter the bulk-mail authorization password to dispatch E-Certificates to checked-in teams who have not received theirs yet.'
                : mailAuthAction === 'bulk_place'
                ? 'Superadmin only: assign a Hall / Place name to all matching teams in one step after entering the bulk authorization password.'
                : 'Select the team status filter, compose your announcement, and authorize with the bulk-mail password to email all matching team leaders & members.'}
            </p>
            {mailAuthAction === 'bulk_place' && (
              <div className="space-y-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2] mb-1">
                    Place / Hall / Room Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={bulkPlaceName}
                    onChange={(e) => setBulkPlaceName(e.target.value)}
                    placeholder="e.g. SSM Cultural Hall"
                    className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] placeholder:text-[#8A6B73] outline-none focus:border-[#E8C4B0]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2] mb-1">
                    Target Team Status
                  </label>
                  <select
                    value={broadcastMailStatus}
                    onChange={(e) =>
                      setBroadcastMailStatus(
                        e.target.value as 'all' | 'confirmed' | 'pending' | 'waitlisted' | 'cancelled'
                      )
                    }
                    className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  >
                    <option value="confirmed">Confirmed</option>
                    <option value="all">All</option>
                    <option value="pending">Pending</option>
                    <option value="waitlisted">Waitlisted</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 text-xs text-[#D0BCC2] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bulkPlaceOnlyUnassigned}
                    onChange={(e) => setBulkPlaceOnlyUnassigned(e.target.checked)}
                    className="h-4 w-4 accent-[#E8C4B0]"
                  />
                  Only assign to teams without an existing place
                </label>
              </div>
            )}
            {mailAuthAction === 'broadcast' && (
              <div className="space-y-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2] mb-1">
                    Recipient Team Status
                  </label>
                  <select
                    value={broadcastMailStatus}
                    onChange={(e) =>
                      setBroadcastMailStatus(
                        e.target.value as 'all' | 'confirmed' | 'pending' | 'waitlisted' | 'cancelled' | 'volunteers'
                      )
                    }
                    className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  >
                    <option value="all">All</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="volunteers">Self-Registered Volunteers Only</option>
                    <option value="pending">Pending</option>
                    <option value="waitlisted">Waitlisted</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                  <p className="mt-1 font-mono text-[11px] text-sky-300">
                    Targeting {matchingBroadcastTickets.length} team(s) • {uniqueBroadcastEmails.size} unique participant email(s)
                  </p>
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2] mb-1">
                    Email Subject
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={broadcastMailSubject}
                    onChange={(e) => setBroadcastMailSubject(e.target.value)}
                    placeholder="e.g. INCEPTA Round Clarifications & Guidelines"
                    className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] placeholder:text-[#8A6B73] outline-none focus:border-[#E8C4B0]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2] mb-1">
                    Message
                  </label>
                  <textarea
                    required
                    rows={6}
                    maxLength={5000}
                    value={broadcastMailBody}
                    onChange={(e) => setBroadcastMailBody(e.target.value)}
                    placeholder="Write the message to send to all selected participants..."
                    className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] placeholder:text-[#8A6B73] outline-none focus:border-[#E8C4B0]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-wider text-[#B89AA2] mb-1">
                    Skip Already-Sent Emails (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={broadcastExcludeEmails}
                    onChange={(e) => setBroadcastExcludeEmails(e.target.value)}
                    placeholder="Paste already-emailed addresses (comma or newline separated) — already tracked ones are skipped automatically..."
                    className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2 text-xs text-[#F4E9E4] placeholder:text-[#8A6B73] outline-none focus:border-[#E8C4B0]"
                  />
                </div>
              </div>
            )}
            <input
              type="password"
              required
              autoFocus={mailAuthAction !== 'broadcast'}
              value={mailAuthPassword}
              onChange={(e) => setMailAuthPassword(e.target.value)}
              placeholder="Enter bulk-mail password"
              className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] placeholder:text-[#8A6B73] outline-none focus:border-[#E8C4B0]"
            />
            {mailAuthError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {mailAuthError}
              </div>
            )}
            {mailAuthSuccess && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                {mailAuthSuccess}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMailAuthAction(null);
                  setMailAuthPassword('');
                  setMailAuthError('');
                  setMailAuthSuccess('');
                }}
                className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs font-semibold text-[#B89AA2] hover:text-[#F4E9E4]"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={mailSending}
                className="rounded-lg bg-[#E8C4B0] px-4 py-2 text-xs font-bold uppercase text-[#07070A] hover:bg-[#F2D9A6] disabled:opacity-50"
              >
                {mailSending ? 'Sending...' : 'Verify & Send'}
              </button>
            </div>
          </form>
        </div>
        );
      })()}
      {/* Hard Reset Database Confirmation Modal (Superadmin + Admin Lock Password) */}
      {hardResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!hardResetPassword || hardResetBusy) return;
              setHardResetBusy(true);
              setHardResetError('');
              setHardResetSuccess('');
              try {
                const token =
                  sessionStorage.getItem('biet_auth_token') ||
                  localStorage.getItem('biet_auth_token') ||
                  '';
                const resp = await fetch('/api/admin/hard-reset', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                  },
                  body: JSON.stringify({
                    password: hardResetPassword,
                    includeStaff: hardResetIncludeStaff,
                  }),
                });
                const data = await resp.json().catch(() => ({}));
                if (!resp.ok) {
                  setHardResetError(data.error || 'Hard reset failed.');
                } else {
                  const c = data.cleared || {};
                  const supaCount = (data.supabase?.results || []).filter((r: { ok: boolean }) => r.ok).length;
                  setHardResetSuccess(
                    `Reset complete! Cleared ${c.tickets ?? 0} tickets, ${c.payments ?? 0} payments, ${c.submissions ?? 0} submissions, ${c.users ?? 0} users across local DB & ${supaCount} Supabase target(s). Events & Superadmin preserved.`
                  );
                  setHardResetPassword('');
                  await Promise.all([refreshBootstrap(), fetchUsers(), fetchPayments()]);
                }
              } catch (err) {
                setHardResetError(err instanceof Error ? err.message : 'Network error during hard reset.');
              } finally {
                setHardResetBusy(false);
              }
            }}
            className="w-full max-w-md rounded-2xl border border-red-500/40 bg-[#101015] p-6 text-[#F4E9E4] shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-2 text-red-400">
              <Trash2 className="h-5 w-5" />
              <h3 className="font-serif text-xl font-bold">Hard Reset Database</h3>
            </div>
            <p className="text-xs text-[#B89AA2] leading-relaxed">
              This will permanently wipe all <strong className="text-[#F4E9E4]">tickets, payments, submissions, and participant accounts</strong> from the local database AND both <strong className="text-[#F4E9E4]">Primary & Backup Supabase</strong>. Event configuration and your Superadmin account are preserved. Google Sheets must be cleared manually.
            </p>
            <label className="flex items-center gap-2.5 rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2.5 text-xs text-[#F4E9E4] cursor-pointer">
              <input
                type="checkbox"
                checked={hardResetIncludeStaff}
                onChange={(e) => setHardResetIncludeStaff(e.target.checked)}
                className="h-4 w-4 accent-red-500"
              />
              <span>Also delete non-superadmin staff accounts (organizers, treasurers, volunteers, admins)</span>
            </label>
            <input
              type="password"
              autoFocus
              value={hardResetPassword}
              onChange={(e) => setHardResetPassword(e.target.value)}
              placeholder="Enter bulk-mail / action password"
              className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] placeholder:text-[#8A6B73] outline-none focus:border-red-400"
            />
            {hardResetError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {hardResetError}
              </div>
            )}
            {hardResetSuccess && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                {hardResetSuccess}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setHardResetOpen(false);
                  setHardResetPassword('');
                  setHardResetError('');
                  setHardResetSuccess('');
                }}
                className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs font-semibold text-[#B89AA2] hover:text-[#F4E9E4]"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={hardResetBusy || !hardResetPassword}
                className="rounded-lg bg-red-600 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-red-500 disabled:opacity-50"
              >
                {hardResetBusy ? 'Resetting...' : 'Wipe All DBs'}
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteAuthTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!deletePasskey || deleteBusy) return;
              setDeleteBusy(true);
              setDeleteError('');
              const res =
                deleteAuthTarget.kind === 'team'
                  ? await deleteTeamTicket(deleteAuthTarget.id, deletePasskey)
                  : await removeUser(deleteAuthTarget.id, deletePasskey);
              setDeleteBusy(false);
              if (res.ok) {
                setDeleteAuthTarget(null);
                setDeletePasskey('');
                setDeleteError('');
              } else {
                setDeleteError(res.error || 'Invalid passkey. Deletion blocked.');
              }
            }}
            className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#101015] p-6 text-[#F4E9E4] shadow-2xl space-y-4"
          >
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-rose-400">
                Passkey Required
              </span>
              <h3 className="mt-1 font-serif text-xl font-bold text-[#F4E9E4]">
                Confirm {deleteAuthTarget.kind === 'team' ? 'Team Deletion' : 'User Removal'}
              </h3>
              <p className="mt-1 text-xs text-[#B89AA2]">
                Enter the DB reset / bulk-action passkey to permanently delete{' '}
                <strong className="text-[#F4E9E4]">{deleteAuthTarget.label}</strong>.
              </p>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#E8C4B0]">Action Passkey</label>
              <input
                type="password"
                autoFocus
                required
                value={deletePasskey}
                onChange={(e) => setDeletePasskey(e.target.value)}
                placeholder="Enter passkey"
                className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-xs text-[#F4E9E4] outline-none focus:border-rose-400"
              />
            </div>
            {deleteError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs text-rose-300">
                {deleteError}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteAuthTarget(null);
                  setDeletePasskey('');
                  setDeleteError('');
                }}
                className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs font-semibold text-[#B89AA2] hover:text-[#F4E9E4]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleteBusy || !deletePasskey}
                className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {deleteBusy ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </form>
        </div>
      )}
      {volunteerDataOpen && isSuperAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-2xl border border-[#2A2229] bg-[#141115] p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#F4E9E4]">Volunteer Data</h3>
              <button
                type="button"
                onClick={() => setVolunteerDataOpen(false)}
                className="text-xs text-[#9C8D8B] hover:text-[#F4E9E4]"
              >
                Close
              </button>
            </div>

            {volunteerDataEntries === null ? (
              <form onSubmit={handleLoadVolunteerData} className="space-y-4">
                <p className="text-xs text-[#9C8D8B]">
                  Enter the Superadmin bulk password to view and export submitted volunteer details.
                </p>
                <input
                  type="password"
                  required
                  value={volunteerDataPassword}
                  onChange={(e) => setVolunteerDataPassword(e.target.value)}
                  placeholder="Enter Superadmin bulk password"
                  className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                />
                {volunteerDataError && <p className="text-xs text-rose-400">{volunteerDataError}</p>}
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setVolunteerDataOpen(false)}
                    className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs font-semibold text-[#9C8D8B] hover:text-[#F4E9E4]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={volunteerDataLoading || !volunteerDataPassword}
                    className="rounded-lg bg-[#E8C4B0] px-4 py-2 text-xs font-bold uppercase text-[#141115] hover:opacity-90 disabled:opacity-50"
                  >
                    {volunteerDataLoading ? 'Verifying...' : 'Unlock Data'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#9C8D8B]">
                    Total submissions: <strong className="text-[#E8C4B0]">{volunteerDataEntries.length}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const headers = ['Name', 'Email', 'Phone', 'USN', 'Department', 'Role', 'Submitted At'];
                      const rows = volunteerDataEntries.map((v) => [
                        v.name,
                        v.email,
                        v.phone,
                        v.usn || '',
                        v.department || '',
                        v.role,
                        formatDmyDateTime(v.submittedAt),
                      ]);
                      exportToCsv('BIET_Volunteer_Data', headers, rows);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs font-semibold text-[#E8C4B0] hover:border-[#E8C4B0]"
                  >
                    <Download className="h-3.5 w-3.5" /> Export CSV
                  </button>
                </div>
                <div className="overflow-auto rounded-xl border border-[#2A2229] bg-[#0B0A0D]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#2A2229] bg-[#101015] text-[#B89AA2]">
                      <tr>
                        <th className="px-3 py-2">Name</th>
                        <th className="px-3 py-2">Email</th>
                        <th className="px-3 py-2">Phone</th>
                        <th className="px-3 py-2">USN</th>
                        <th className="px-3 py-2">Department</th>
                        <th className="px-3 py-2">Submitted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2A2229]/60 text-[#F4E9E4]">
                      {volunteerDataEntries.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-3 py-6 text-center text-[#9C8D8B]">
                            No volunteer submissions yet.
                          </td>
                        </tr>
                      ) : (
                        volunteerDataEntries.map((v) => (
                          <tr key={v.id}>
                            <td className="px-3 py-2 font-medium">{v.name}</td>
                            <td className="px-3 py-2 font-mono text-[11px] text-[#B89AA2]">{v.email}</td>
                            <td className="px-3 py-2 font-mono text-[11px]">{v.phone}</td>
                            <td className="px-3 py-2 font-mono text-[11px]">{v.usn || '-'}</td>
                            <td className="px-3 py-2">{v.department || '-'}</td>
                            <td className="px-3 py-2 text-[11px] text-[#9C8D8B]">{formatDmyDateTime(v.submittedAt)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {attendanceDownloadOpen && isSuperAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleAttendanceCsvDownload}
            className="w-full max-w-md rounded-2xl border border-[#2A2229] bg-[#141115] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#F4E9E4]">Download Day-Wise Attendance</h3>
              <button
                type="button"
                onClick={() => setAttendanceDownloadOpen(false)}
                className="text-xs text-[#9C8D8B] hover:text-[#F4E9E4]"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-[#9C8D8B]">
              Select Day 1, Day 2, Day 3, or All Days and enter the Superadmin bulk password to export attendance CSV.
            </p>
            <div className="grid grid-cols-4 gap-2">
              {(['all', '1', '2', '3'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setAttendanceDownloadDay(d)}
                  className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                    attendanceDownloadDay === d
                      ? 'border-[#E8C4B0] bg-[#E8C4B0]/15 text-[#E8C4B0]'
                      : 'border-[#2A2229] bg-[#101015] text-[#9C8D8B] hover:text-[#F4E9E4]'
                  }`}
                >
                  {d === 'all' ? 'All Days' : `Day ${d}`}
                </button>
              ))}
            </div>
            <div>
              <input
                type="password"
                required
                value={attendanceDownloadPassword}
                onChange={(e) => setAttendanceDownloadPassword(e.target.value)}
                placeholder="Enter Superadmin bulk password"
                className="w-full rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-2 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
              />
            </div>
            {attendanceDownloadError && (
              <p className="text-xs text-rose-400">{attendanceDownloadError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAttendanceDownloadOpen(false)}
                className="rounded-lg border border-[#2A2229] px-4 py-2 text-xs font-semibold text-[#9C8D8B] hover:text-[#F4E9E4]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={attendanceDownloadLoading || !attendanceDownloadPassword}
                className="rounded-lg bg-[#E8C4B0] px-4 py-2 text-xs font-bold uppercase text-[#141115] hover:opacity-90 disabled:opacity-50"
              >
                {attendanceDownloadLoading ? 'Verifying...' : 'Verify & Download'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
