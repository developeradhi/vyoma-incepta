import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import type {
  EventItem,
  Payment,
  Round,
  RoundStatus,
  Submission,
  Ticket,
  User,
  UserRole,
} from '../types';
import { SEED_EVENTS, SEED_SUBMISSIONS, SEED_TICKETS } from '../data/seed';

interface Toast {
  id: string;
  message: string;
}

interface CampusContextValue {
  currentUser: User | null;
  adminUnlocked: boolean;
  unlockAdmin: (password: string) => Promise<boolean>;
  lockAdmin: () => void;
  events: EventItem[];
  tickets: Ticket[];
  submissions: Submission[];
  payments: Payment[];
  users: User[];
  toasts: Toast[];
  lastError: string | null;
  clearLastError: () => void;
  notify: (message: string) => void;
  login: (email: string, password: string) => Promise<User | null>;
  loginWithOAuthToken: (token: string) => Promise<User | null>;
  signup: (
    name: string,
    email: string,
    password: string,
    college: string,
    otp?: string
  ) => Promise<User | null>;
  registerLeaderAccount: (
    name: string,
    email: string,
    password: string,
    college: string
  ) => Promise<User | null>;
  setAccountPassword: (password: string, currentPassword?: string) => Promise<boolean>;
  sendOtp: (email: string, purpose?: 'signup' | 'reset') => Promise<{ ok: boolean; devOtp?: string }>;
  verifyOtp: (email: string, otp: string) => Promise<boolean>;
  logout: () => void;
  fetchUsers: () => Promise<void>;
  fetchPayments: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  submitPayment: (ticketId: string, utrNumber: string) => Promise<Payment | null>;
  approvePayment: (paymentId: string) => Promise<boolean>;
  rejectPayment: (paymentId: string, reason?: string) => Promise<boolean>;
  revertPayment: (paymentId: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  deletePaymentRequest: (paymentId: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  checkInTicket: (
    codeOrId: string,
    perks?: { kitCollected?: boolean; foodRedeemed?: boolean; day?: 1 | 2 | 3; presentMembers?: string[] }
  ) => Promise<{ ok: boolean; ticket?: Ticket; error?: string; alreadyCheckedIn?: boolean }>;
  toggleTicketPerk: (ticketId: string, perk: 'kit' | 'food', value?: boolean) => Promise<boolean>;
  assignTicketSeat: (ticketId: string, assignedRoom: string, seatNumber?: string) => Promise<boolean>;
  verifyTicketCode: (
    code: string
  ) => Promise<{ valid?: boolean; ticket?: Ticket; error?: string; event?: EventItem }>;
  appointStaff: (data: {
    name: string;
    email: string;
    password: string;
    role: 'volunteer' | 'supervisor';
    assignedEventId?: string;
    assignedRoom?: string;
  }) => Promise<boolean>;
  updateUserRole: (
    userId: string,
    role: UserRole,
    details?: { assignedEventId?: string; assignedRoom?: string }
  ) => Promise<boolean>;
  addUser: (data: {
    name: string;
    email: string;
    password: string;
    college: string;
    role: UserRole;
  }) => Promise<boolean>;
  removeUser: (userId: string, password?: string) => Promise<{ ok: boolean; error?: string }>;
  bookTicket: (
    eventId: string,
    teamName: string,
    members: string[],
    visitorType: 'student' | 'outsider',
    guestName?: string,
    guestEmail?: string,
    leaderPhone?: string,
    memberEmails?: string[],
    teamCode?: string
  ) => Promise<Ticket | null>;
  updateTicketStatus: (ticketId: string, status: Ticket['status']) => Promise<void>;
  updateTeamTicket: (
    ticketId: string,
    patch: {
      teamName?: string;
      userName?: string;
      userEmail?: string;
      leaderPhone?: string;
      members?: string[];
      memberEmails?: string[];
      assignedRoom?: string;
      status?: Ticket['status'];
    }
  ) => Promise<boolean>;
  deleteTeamTicket: (ticketId: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  submitEntry: (eventId: string, roundId: string, content: string) => Promise<void>;
  gradeSubmission: (
    subId: string,
    score: number,
    qualified: boolean,
    rubric?: Submission['rubric'],
    feedback?: string
  ) => Promise<void>;
  gradeTeam: (payload: {
    eventId: string;
    roundId?: string;
    userId: string;
    userName: string;
    teamName: string;
    score: number;
    qualified: boolean;
    rubric?: Submission['rubric'];
    feedback?: string;
  }) => Promise<void>;
  createEvent: (
    ev: Omit<EventItem, 'id' | 'announcements' | 'leaderboardPublished'>
  ) => Promise<EventItem | null>;
  updateEvent: (id: string, ev: Partial<EventItem>) => Promise<boolean>;
  deleteEvent: (id: string) => Promise<void>;
  addRound: (eventId: string, round: Omit<Round, 'id' | 'status'>) => Promise<void>;
  updateRound: (
    eventId: string,
    roundId: string,
    patch: Partial<Omit<Round, 'id'>> & { password?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteRound: (eventId: string, roundId: string) => Promise<void>;
  updateRoundStatus: (
    eventId: string,
    roundId: string,
    status: RoundStatus,
    password?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  restartRound: (
    eventId: string,
    roundId: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  addAnnouncement: (eventId: string, title: string, message: string) => Promise<void>;
  toggleLeaderboard: (eventId: string) => Promise<void>;
  sendPassesEmail: (eventId: string, password: string) => Promise<{ ok: boolean; message: string }>;
  sendCertificatesEmail: (eventId: string, password: string) => Promise<{ ok: boolean; message: string }>;
  sendBroadcastEmail: (
    eventId: string,
    payload: {
      password: string;
      statusFilter: 'all' | 'confirmed' | 'pending' | 'waitlisted' | 'cancelled' | 'volunteers';
      subject: string;
      message: string;
      excludeEmails?: string;
    }
  ) => Promise<{ ok: boolean; message: string }>;
  bulkAssignPlace: (
    eventId: string,
    payload: {
      password: string;
      assignedRoom: string;
      statusFilter: 'all' | 'confirmed' | 'pending' | 'waitlisted' | 'cancelled' | 'volunteers';
      onlyUnassigned?: boolean;
    }
  ) => Promise<{ ok: boolean; message: string }>;
  syncAllToSheets: (eventId: string) => Promise<void>;
}

const CampusContext = createContext<CampusContextValue | null>(null);
const TOKEN_KEY = 'biet_auth_token';
const STAFF_ROLES: UserRole[] = [
  'superadmin',
  'admin',
  'organizer',
  'treasurer',
  'certificate_issuer',
  'judge',
  'supervisor',
  'volunteer',
];

function getStoredToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
}

function setStoredToken(token: string, role?: UserRole) {
  if (role && STAFF_ROLES.includes(role)) {
    sessionStorage.setItem(TOKEN_KEY, token);
    localStorage.removeItem(TOKEN_KEY);
  } else {
    localStorage.setItem(TOKEN_KEY, token);
    sessionStorage.removeItem(TOKEN_KEY);
  }
}

function clearStoredToken() {
  sessionStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
}

async function api<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((opts.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(path, { cache: 'no-store', ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data as T;
}

export function CampusProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [events, setEvents] = useState<EventItem[]>(SEED_EVENTS);
  const [tickets, setTickets] = useState<Ticket[]>(SEED_TICKETS);
  const [submissions, setSubmissions] = useState<Submission[]>(SEED_SUBMISSIONS);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [lastError, setLastError] = useState<string | null>(null);
  const clearLastError = () => setLastError(null);
  const snapshotRef = useRef<{
    user?: string;
    events?: string;
    tickets?: string;
    submissions?: string;
    payments?: string;
    users?: string;
  }>({});

  const notify = (message: string) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  };

  const refreshBootstrap = async () => {
    try {
      const data = await api<{
        user: User | null;
        events: EventItem[];
        tickets: Ticket[];
        submissions: Submission[];
        payments?: Payment[];
      }>('/api/bootstrap');
      if (!data.user) {
        clearStoredToken();
        setAdminUnlocked(false);
        setUsers([]);
        setPayments([]);
      }
      const userJson = JSON.stringify(data.user);
      if (snapshotRef.current.user !== userJson) {
        snapshotRef.current.user = userJson;
        setCurrentUser(data.user);
      }
      const eventsJson = JSON.stringify(data.events);
      if (snapshotRef.current.events !== eventsJson) {
        snapshotRef.current.events = eventsJson;
        setEvents(data.events);
      }
      const ticketsJson = JSON.stringify(data.tickets);
      if (snapshotRef.current.tickets !== ticketsJson) {
        snapshotRef.current.tickets = ticketsJson;
        setTickets(data.tickets);
      }
      const submissionsJson = JSON.stringify(data.submissions);
      if (snapshotRef.current.submissions !== submissionsJson) {
        snapshotRef.current.submissions = submissionsJson;
        setSubmissions(data.submissions);
      }
      if (data.payments) {
        const paymentsJson = JSON.stringify(data.payments);
        if (snapshotRef.current.payments !== paymentsJson) {
          snapshotRef.current.payments = paymentsJson;
          setPayments(data.payments);
        }
      }
    } catch {
      // Fallback to seed data if API is offline
    }
  };

  useEffect(() => {
    refreshBootstrap();
    // Auto-poll periodically when window is active so all users see Superadmin updates immediately
    const timer = setInterval(() => {
      if (!document.hidden) {
        refreshBootstrap();
      }
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const { user, token } = await api<{ user: User; token: string }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        }
      );
      setStoredToken(token, user.role);
      setCurrentUser(user);
      setAdminUnlocked(true);
      await refreshBootstrap();
      notify(`Signed in as ${user.name} (${user.role})`);
      return user;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Login failed');
      return null;
    }
  };

  const loginWithOAuthToken = async (token: string) => {
    sessionStorage.setItem(TOKEN_KEY, token);
    try {
      const data = await api<{
        user: User | null;
        events: EventItem[];
        tickets: Ticket[];
        submissions: Submission[];
        payments?: Payment[];
      }>('/api/bootstrap');
      if (!data.user) {
        if (!currentUser) {
          clearStoredToken();
          setCurrentUser(null);
          setAdminUnlocked(false);
        }
        return currentUser;
      }
      setStoredToken(token, data.user.role);
      setCurrentUser(data.user);
      if (data.events) setEvents(data.events);
      if (data.tickets) setTickets(data.tickets);
      if (data.submissions) setSubmissions(data.submissions);
      if (data.payments) setPayments(data.payments);
      setAdminUnlocked(true);
      notify(`Signed in as ${data.user.name} (${data.user.role})`);
      return data.user;
    } catch (err) {
      clearStoredToken();
      setAdminUnlocked(false);
      notify(err instanceof Error ? err.message : 'OAuth sign in failed');
      return null;
    }
  };

  const sendOtp = async (email: string, purpose?: 'signup' | 'reset') => {
    try {
      const res = await api<{ ok: boolean; devOtp?: string }>('/api/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ email, purpose }),
      });
      notify(res.devOtp ? `OTP sent (Dev code: ${res.devOtp})` : 'OTP sent to your email');
      return res;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to send OTP');
      return { ok: false };
    }
  };

  const verifyOtp = async (email: string, otp: string) => {
    try {
      await api<{ ok: boolean; verified: boolean }>('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp }),
      });
      notify('Email verified!');
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid OTP');
      return false;
    }
  };

  const signup = async (
    name: string,
    email: string,
    password: string,
    college: string,
    otp?: string
  ) => {
    try {
      const { user, token } = await api<{ user: User; token: string }>(
        '/api/auth/signup',
        {
          method: 'POST',
          body: JSON.stringify({ name, email, password, college, otp }),
        }
      );
      setStoredToken(token, user.role);
      setCurrentUser(user);
      setAdminUnlocked(true);
      await refreshBootstrap();
      notify(`Account created for ${user.name}`);
      return user;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign up failed');
      return null;
    }
  };

  const registerLeaderAccount = async (
    name: string,
    email: string,
    password: string,
    college: string
  ) => {
    try {
      const { user, token } = await api<{ user: User; token: string }>(
        '/api/auth/register-leader',
        {
          method: 'POST',
          body: JSON.stringify({ name, email, password, college }),
        }
      );
      setStoredToken(token, user.role);
      setCurrentUser(user);
      setAdminUnlocked(true);
      return user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Account creation failed';
      setLastError(msg);
      notify(msg);
      return null;
    }
  };

  const setAccountPassword = async (password: string, currentPassword?: string) => {
    try {
      const res = await api<{ ok: boolean; user?: User }>('/api/auth/set-password', {
        method: 'POST',
        body: JSON.stringify({ password, ...(currentPassword ? { currentPassword } : {}) }),
      });
      if (res.user) {
        setCurrentUser(res.user);
      } else {
        setCurrentUser((prev) => (prev ? { ...prev, hasPassword: true } : prev));
      }
      notify('Login password updated!');
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save password');
      return false;
    }
  };

  const unlockAdmin = async (password: string) => {
    if (!currentUser?.email) return false;
    try {
      const { user, token } = await api<{ user: User; token: string }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email: currentUser.email, password }),
        }
      );
      setStoredToken(token, user.role);
      setCurrentUser(user);
      setAdminUnlocked(true);
      notify('Admin console unlocked');
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Incorrect password');
      return false;
    }
  };

  const lockAdmin = () => {
    setAdminUnlocked(false);
  };

  const logout = () => {
    if (getStoredToken()) {
      api('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    clearStoredToken();
    snapshotRef.current = {};
    setCurrentUser(null);
    setAdminUnlocked(false);
    setUsers([]);
    setTickets([]);
    setSubmissions([]);
    setPayments([]);
    notify('Signed out');
  };

  const fetchUsers = async () => {
    try {
      const { users: list } = await api<{ users: User[] }>('/api/users');
      const json = JSON.stringify(list);
      if (snapshotRef.current.users !== json) {
        snapshotRef.current.users = json;
        setUsers(list);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load users');
    }
  };

  const fetchPayments = async () => {
    try {
      const { payments: list } = await api<{ payments: Payment[] }>('/api/payments');
      const json = JSON.stringify(list);
      if (snapshotRef.current.payments !== json) {
        snapshotRef.current.payments = json;
        setPayments(list);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load payments');
    }
  };

  const submitPayment = async (ticketId: string, utrNumber: string) => {
    try {
      const { payment } = await api<{ payment: Payment }>('/api/payments', {
        method: 'POST',
        body: JSON.stringify({ ticketId, utrNumber }),
      });
      setPayments((prev) => {
        const next = [payment, ...prev];
        snapshotRef.current.payments = JSON.stringify(next);
        return next;
      });
      notify('Payment reference submitted! Admin approval pending.');
      return payment;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Payment submission failed';
      setLastError(msg);
      notify(msg);
      return null;
    }
  };

  const approvePayment = async (paymentId: string) => {
    try {
      const res = await api<{ ok: boolean; payment: Payment }>(`/api/payments/${paymentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'approve' }),
      });
      setPayments((prev) => {
        const next = prev.map((p) => (p.id === paymentId ? res.payment : p));
        snapshotRef.current.payments = JSON.stringify(next);
        return next;
      });
      setTickets((prev) => {
        const next = prev.map((t) =>
          t.id === res.payment.ticketId ? { ...t, status: 'confirmed' as const } : t
        );
        snapshotRef.current.tickets = JSON.stringify(next);
        return next;
      });
      notify('Payment approved! Ticket pass confirmed.');
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Approval failed');
      return false;
    }
  };

  const rejectPayment = async (paymentId: string, reason?: string) => {
    try {
      const res = await api<{ ok: boolean; payment: Payment }>(`/api/payments/${paymentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'reject', rejectionReason: reason }),
      });
      setPayments((prev) => {
        const next = prev.map((p) => (p.id === paymentId ? res.payment : p));
        snapshotRef.current.payments = JSON.stringify(next);
        return next;
      });
      notify('Payment rejected.');
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Rejection failed');
      return false;
    }
  };

  const revertPayment = async (paymentId: string, password: string) => {
    try {
      const res = await api<{ ok: boolean; payment: Payment }>(`/api/payments/${paymentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'revert', password }),
      });
      setPayments((prev) => {
        const next = prev.map((p) => (p.id === paymentId ? res.payment : p));
        snapshotRef.current.payments = JSON.stringify(next);
        return next;
      });
      setTickets((prev) => {
        const next = prev.map((t) =>
          t.id === res.payment.ticketId ? { ...t, status: 'pending' as const } : t
        );
        snapshotRef.current.tickets = JSON.stringify(next);
        return next;
      });
      notify('Payment reverted to pending and pass locked.');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Revert failed';
      notify(msg);
      return { ok: false, error: msg };
    }
  };

  const deletePaymentRequest = async (paymentId: string, password: string) => {
    try {
      const res = await api<{
        ok: boolean;
        deletedTicketId?: string | null;
        deletedUserIds?: string[];
      }>(`/api/payments/${paymentId}`, {
        method: 'DELETE',
        body: JSON.stringify({ password }),
      });
      setPayments((prev) => {
        const next = prev.filter(
          (p) => p.id !== paymentId && (!res.deletedTicketId || p.ticketId !== res.deletedTicketId)
        );
        snapshotRef.current.payments = JSON.stringify(next);
        return next;
      });
      if (res.deletedTicketId) {
        setTickets((prev) => {
          const next = prev.filter((t) => t.id !== res.deletedTicketId);
          snapshotRef.current.tickets = JSON.stringify(next);
          return next;
        });
      }
      if (res.deletedUserIds && res.deletedUserIds.length > 0) {
        const delSet = new Set(res.deletedUserIds);
        setUsers((prev) => {
          const next = prev.filter((u) => !delSet.has(u.id));
          snapshotRef.current.users = JSON.stringify(next);
          return next;
        });
      }
      notify('Payment request, team, and participant emails erased. They can register again.');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Delete failed';
      notify(msg);
      return { ok: false, error: msg };
    }
  };

  const checkInTicket = async (
    codeOrId: string,
    perks?: { kitCollected?: boolean; foodRedeemed?: boolean; day?: 1 | 2 | 3; presentMembers?: string[] }
  ) => {
    try {
      const res = await api<{ ok: boolean; message: string; ticket: Ticket; event?: EventItem }>(
        '/api/tickets/check-in',
        {
          method: 'POST',
          body: JSON.stringify({ code: codeOrId, ...perks }),
        }
      );
      setTickets((prev) =>
        prev.map((t) => (t.id === res.ticket.id ? res.ticket : t))
      );
      notify(`✓ Admitted: ${res.ticket.teamName} (${res.ticket.code})`);
      return { ok: true, ticket: res.ticket };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Check-in failed';
      notify(msg);
      return {
        ok: false,
        error: msg,
        alreadyCheckedIn: msg.toLowerCase().includes('already checked in'),
      };
    }
  };

  const toggleTicketPerk = async (ticketId: string, perk: 'kit' | 'food', value?: boolean) => {
    try {
      const res = await api<{ ok: boolean; ticket: Ticket }>('/api/tickets/perks', {
        method: 'POST',
        body: JSON.stringify({ ticketId, perk, value }),
      });
      setTickets((prev) => prev.map((t) => (t.id === res.ticket.id ? res.ticket : t)));
      notify(`Updated ${perk.toUpperCase()} status for ${res.ticket.teamName}`);
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update perk');
      return false;
    }
  };

  const assignTicketSeat = async (ticketId: string, assignedRoom: string, seatNumber?: string) => {
    try {
      const res = await api<{ ok: boolean; ticket: Ticket }>(`/api/tickets/${ticketId}/seat`, {
        method: 'PATCH',
        body: JSON.stringify({ assignedRoom, seatNumber }),
      });
      setTickets((prev) => prev.map((t) => (t.id === res.ticket.id ? res.ticket : t)));
      notify(`Assigned ${res.ticket.teamName} to ${assignedRoom}${seatNumber ? ` (Seat ${seatNumber})` : ''}`);
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to assign seat');
      return false;
    }
  };

  const verifyTicketCode = async (code: string) => {
    try {
      const res = await api<{ valid: boolean; ticket: Ticket; event?: EventItem }>(
        '/api/tickets/verify',
        {
          method: 'POST',
          body: JSON.stringify({ code }),
        }
      );
      return res;
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Ticket not found' };
    }
  };

  const appointStaff = async (data: {
    name: string;
    email: string;
    password: string;
    role: 'volunteer' | 'supervisor';
    assignedEventId?: string;
    assignedRoom?: string;
  }) => {
    try {
      const { user } = await api<{ user: User }>('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          ...data,
          college: 'BIET',
        }),
      });
      setUsers((prev) => [...prev, user]);
      notify(`Appointed ${user.name} as ${user.role}${data.assignedRoom ? ` (${data.assignedRoom})` : ''}`);
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to appoint staff member');
      return false;
    }
  };

  const [adminLockPrompt, setAdminLockPrompt] = useState<{
    actionLabel: string;
    resolve: (val: string | null) => void;
  } | null>(null);
  const [adminLockInput, setAdminLockInput] = useState('');

  const promptAdminLockPassword = (actionLabel: string): Promise<string | null> => {
    setAdminLockInput('');
    return new Promise((resolve) => {
      setAdminLockPrompt({ actionLabel, resolve });
    });
  };

  const updateUserRole: CampusContextValue['updateUserRole'] = async (userId, role, details) => {
    const password = await promptAdminLockPassword('modify user role');
    if (!password) return false;
    try {
      const { user } = await api<{ user: User }>(`/api/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role, ...details, password }),
      });
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...user } : u)));
      notify(`Updated ${user.name}'s role to ${user.role.toUpperCase()}`);
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update user role');
      return false;
    }
  };

  const addUser: CampusContextValue['addUser'] = async (data) => {
    try {
      const { user } = await api<{ user: User }>('/api/users', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      setUsers((prev) => [...prev, user]);
      notify(`Added ${user.name} (${user.role})`);
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add user');
      return false;
    }
  };

  const removeUser = async (userId: string, password?: string) => {
    try {
      await api(`/api/users/${userId}`, {
        method: 'DELETE',
        body: JSON.stringify({ password }),
      });
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      notify('User removed');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to remove user';
      notify(msg);
      return { ok: false, error: msg };
    }
  };

  const bookTicket: CampusContextValue['bookTicket'] = async (
    eventId,
    teamName,
    members,
    visitorType,
    guestName,
    guestEmail,
    leaderPhone,
    memberEmails,
    teamCode
  ) => {
    try {
      const { ticket } = await api<{ ticket: Ticket }>('/api/tickets', {
        method: 'POST',
        body: JSON.stringify({
          eventId,
          teamName,
          members,
          visitorType,
          guestName,
          guestEmail,
          leaderPhone,
          memberEmails,
          code: teamCode,
        }),
      });
      setTickets((prev) => [ticket, ...prev]);
      notify(`Confirmed ${ticket.code}!`);
      return ticket;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Booking failed';
      setLastError(msg);
      notify(msg);
      return null;
    }
  };

  const updateTicketStatus = async (ticketId: string, status: Ticket['status']) => {
    try {
      await api(`/api/tickets/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setTickets((prev) => {
        const next = prev.map((t) => (t.id === ticketId ? { ...t, status } : t));
        snapshotRef.current.tickets = JSON.stringify(next);
        return next;
      });
      notify(`Ticket marked ${status}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const updateTeamTicket: CampusContextValue['updateTeamTicket'] = async (ticketId, patch) => {
    const password = await promptAdminLockPassword('modify team details');
    if (!password) return false;
    try {
      const res = await api<{
        ok: boolean;
        ticket: Ticket;
        updatedPayments?: Payment[];
        updatedSubmissions?: Submission[];
        updatedUser?: User | null;
      }>(`/api/tickets/${ticketId}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...patch, password }),
      });
      const { ticket, updatedPayments, updatedSubmissions, updatedUser } = res;
      setTickets((prev) => {
        const next = prev.map((t) => (t.id === ticketId ? ticket : t));
        snapshotRef.current.tickets = JSON.stringify(next);
        return next;
      });
      if (updatedPayments && updatedPayments.length > 0) {
        const payMap = new Map(updatedPayments.map((p) => [p.id, p]));
        setPayments((prev) => {
          const next = prev.map((p) => payMap.get(p.id) ?? p);
          snapshotRef.current.payments = JSON.stringify(next);
          return next;
        });
      }
      if (updatedSubmissions && updatedSubmissions.length > 0) {
        const subMap = new Map(updatedSubmissions.map((s) => [s.id, s]));
        setSubmissions((prev) => {
          const next = prev.map((s) => subMap.get(s.id) ?? s);
          snapshotRef.current.submissions = JSON.stringify(next);
          return next;
        });
      }
      if (updatedUser) {
        setUsers((prev) => {
          const next = prev.map((u) => (u.id === updatedUser.id ? { ...u, ...updatedUser } : u));
          snapshotRef.current.users = JSON.stringify(next);
          return next;
        });
      }
      notify(`Updated team "${ticket.teamName}" across DB & sent update emails.`);
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update team');
      return false;
    }
  };

  const deleteTeamTicket = async (ticketId: string, password: string) => {
    try {
      await api(`/api/tickets/${ticketId}`, {
        method: 'DELETE',
        body: JSON.stringify({ password }),
      });
      setTickets((prev) => {
        const next = prev.filter((t) => t.id !== ticketId);
        snapshotRef.current.tickets = JSON.stringify(next);
        return next;
      });
      setPayments((prev) => {
        const next = prev.filter((p) => p.ticketId !== ticketId);
        snapshotRef.current.payments = JSON.stringify(next);
        return next;
      });
      notify('Team deleted');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete team';
      notify(msg);
      return { ok: false, error: msg };
    }
  };

  const submitEntry = async (eventId: string, roundId: string, content: string) => {
    try {
      const { submission } = await api<{ submission: Submission }>(
        '/api/submissions',
        {
          method: 'POST',
          body: JSON.stringify({ eventId, roundId, content }),
        }
      );
      setSubmissions((prev) => [submission, ...prev]);
      notify('Submission uploaded!');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Submission failed');
    }
  };

  const gradeSubmission = async (
    subId: string,
    score: number,
    qualified: boolean,
    rubric?: Submission['rubric'],
    feedback?: string
  ) => {
    try {
      await api(`/api/submissions/${subId}`, {
        method: 'PATCH',
        body: JSON.stringify({ score, qualified, rubric, feedback }),
      });
      setSubmissions((prev) =>
        prev.map((s) => (s.id === subId ? { ...s, score, qualified, rubric, feedback } : s))
      );
      notify('Score & evaluation saved');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Grading failed');
    }
  };

  const gradeTeam: CampusContextValue['gradeTeam'] = async (payload) => {
    try {
      const { submission } = await api<{ submission: Submission }>('/api/submissions/grade-team', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setSubmissions((prev) => {
        const exists = prev.some((s) => s.id === submission.id);
        return exists
          ? prev.map((s) => (s.id === submission.id ? submission : s))
          : [submission, ...prev];
      });
      notify(`Marks saved for ${submission.teamName}: ${submission.score}/100`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Grading failed');
    }
  };

  const createEvent: CampusContextValue['createEvent'] = async (data) => {
    const password = await promptAdminLockPassword('create event');
    if (!password) return null;
    try {
      const { event } = await api<{ event: EventItem }>('/api/events', {
        method: 'POST',
        body: JSON.stringify({ ...data, password }),
      });
      setEvents((prev) => [event, ...prev]);
      notify(`Published "${event.title}"`);
      return event;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Create failed');
      return null;
    }
  };

  const updateEvent = async (id: string, ev: Partial<EventItem>) => {
    const password = await promptAdminLockPassword('modify event data');
    if (!password) return false;
    try {
      const { event } = await api<{ event: EventItem }>(`/api/events/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...ev, password }),
      });
      setEvents((prev) => {
        const next = prev.map((e) => (e.id === id ? event : e));
        snapshotRef.current.events = JSON.stringify(next);
        return next;
      });
      notify('Event details updated!');
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed');
      return false;
    }
  };

  const deleteEvent = async (id: string) => {
    const password = promptAdminLockPassword('delete event');
    if (!password) return;
    try {
      await api(`/api/events/${id}`, {
        method: 'DELETE',
        body: JSON.stringify({ password }),
      });
      setEvents((prev) => prev.filter((e) => e.id !== id));
      notify('Event deleted');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const addRound = async (
    eventId: string,
    round: Omit<Round, 'id' | 'status'>
  ) => {
    const password = promptAdminLockPassword('add round');
    if (!password) return;
    try {
      const { round: newRound } = await api<{ round: Round }>(
        `/api/events/${eventId}/rounds`,
        {
          method: 'POST',
          body: JSON.stringify({ ...round, password }),
        }
      );
      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === eventId ? { ...ev, rounds: [...ev.rounds, newRound] } : ev
        )
      );
      notify('Round added');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Add round failed');
    }
  };

  const updateRound = async (
    eventId: string,
    roundId: string,
    patch: Partial<Omit<Round, 'id'>> & { password?: string }
  ) => {
    try {
      const res = await api<{ ok: boolean; round?: Round }>(`/api/events/${eventId}/rounds/${roundId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setEvents((prev) => {
        const next = prev.map((ev) => {
          if (ev.id !== eventId) return ev;
          const rounds = ev.rounds.map((r) =>
            r.id === roundId ? (res.round ? { ...r, ...res.round } : { ...r, ...patch }) : r
          );
          return {
            ...ev,
            status: rounds.some((r) => r.status === 'live') ? 'live' : ev.status,
            rounds,
          };
        });
        snapshotRef.current.events = JSON.stringify(next);
        return next;
      });
      notify('Round updated');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Update failed';
      notify(msg);
      return { ok: false, error: msg };
    }
  };

  const deleteRound = async (eventId: string, roundId: string) => {
    const password = await promptAdminLockPassword('delete round');
    if (!password) return;
    try {
      await api(`/api/events/${eventId}/rounds/${roundId}`, {
        method: 'DELETE',
        body: JSON.stringify({ password }),
      });
      setEvents((prev) => {
        const next = prev.map((ev) =>
          ev.id === eventId
            ? { ...ev, rounds: ev.rounds.filter((r) => r.id !== roundId) }
            : ev
        );
        snapshotRef.current.events = JSON.stringify(next);
        return next;
      });
      notify('Round deleted');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const updateRoundStatus = async (
    eventId: string,
    roundId: string,
    status: RoundStatus,
    password?: string
  ) => {
    return updateRound(eventId, roundId, password ? { status, password } : { status });
  };

  const restartRound = async (
    eventId: string,
    roundId: string,
    password: string
  ) => {
    try {
      const res = await api<{ ok: boolean; round?: Round }>(`/api/events/${eventId}/rounds/${roundId}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'restart', password }),
      });
      setEvents((prev) => {
        const next = prev.map((ev) => {
          if (ev.id !== eventId) return ev;
          const rounds = ev.rounds.map((r) =>
            r.id === roundId && res.round ? { ...r, ...res.round } : r
          );
          return {
            ...ev,
            status: rounds.some((r) => r.status === 'live') ? 'live' : ev.status,
            rounds,
          };
        });
        snapshotRef.current.events = JSON.stringify(next);
        return next;
      });
      notify('Round timer restarted.');
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Restart failed';
      notify(msg);
      return { ok: false, error: msg };
    }
  };

  const addAnnouncement = async (
    eventId: string,
    title: string,
    message: string
  ) => {
    try {
      const { announcement } = await api<{
        announcement: EventItem['announcements'][number];
      }>(`/api/events/${eventId}/announcements`, {
        method: 'POST',
        body: JSON.stringify({ title, message }),
      });
      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === eventId
            ? { ...ev, announcements: [announcement, ...ev.announcements] }
            : ev
        )
      );
      notify('Announcement posted');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to post notice');
    }
  };

  const toggleLeaderboard = async (eventId: string) => {
    try {
      await api(`/api/events/${eventId}/leaderboard`, { method: 'PATCH' });
      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === eventId
            ? { ...ev, leaderboardPublished: !ev.leaderboardPublished }
            : ev
        )
      );
      notify('Leaderboard visibility updated');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const sendPassesEmail = async (eventId: string, password: string) => {
    try {
      const res = await api<{ ok: boolean; ticketsCount: number; emailsSent: number }>(
        `/api/events/${eventId}/send-passes`,
        {
          method: 'POST',
          body: JSON.stringify({ password }),
        }
      );
      const message =
        res.ticketsCount === 0
          ? 'All confirmed teams have already been emailed their 3-Day Pass (0 new emails sent).'
          : `3-Day Passes emailed: ${res.emailsSent} emails sent across ${res.ticketsCount} new teams.`;
      notify(message);
      return { ok: true, message };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send pass emails';
      notify(message);
      return { ok: false, message };
    }
  };

  const sendCertificatesEmail = async (eventId: string, password: string) => {
    try {
      const res = await api<{ ok: boolean; queued?: boolean; message?: string; ticketsCount: number; emailsSent: number }>(
        `/api/events/${eventId}/send-certificates`,
        {
          method: 'POST',
          body: JSON.stringify({ password }),
        }
      );
      const message = res.queued && res.message
        ? res.message
        : res.ticketsCount === 0
          ? 'All eligible checked-in teams have already been emailed their E-Certificate (0 new emails sent).'
          : `E-Certificates emailed: ${res.emailsSent} emails sent across ${res.ticketsCount} new teams.`;
      notify(message);
      return { ok: true, message };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send E-Certificates';
      notify(message);
      return { ok: false, message };
    }
  };

  const sendBroadcastEmail = async (
    eventId: string,
    payload: {
      password: string;
      statusFilter: 'all' | 'confirmed' | 'pending' | 'waitlisted' | 'cancelled' | 'volunteers';
      subject: string;
      message: string;
      excludeEmails?: string;
    }
  ) => {
    try {
      const res = await api<{
        ok: boolean;
        queued?: boolean;
        statusFilter: string;
        teamsCount: number;
        recipientsCount: number;
        skippedAlreadySent?: number;
        alreadySentCount?: number;
        emailsSent: number;
      }>(`/api/events/${eventId}/broadcast-mail`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const skipped = res.skippedAlreadySent ?? res.alreadySentCount ?? 0;
      const message =
        res.recipientsCount === 0
          ? skipped > 0
            ? `All ${skipped} matching participant(s) already received this broadcast.`
            : `No matching participant emails found for status "${res.statusFilter}".`
          : res.queued
            ? `Queued broadcast mail for ${res.recipientsCount} unsent email(s) across ${res.teamsCount} teams${skipped > 0 ? ` (skipped ${skipped} already sent)` : ''}. You can close this window.`
            : `Broadcast mail sent: ${res.emailsSent} / ${res.recipientsCount} unique participant emails across ${res.teamsCount} teams (${res.statusFilter}).`;
      notify(message);
      return { ok: true, message };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to send broadcast email';
      notify(message);
      return { ok: false, message };
    }
  };

  const bulkAssignPlace = async (
    eventId: string,
    payload: {
      password: string;
      assignedRoom: string;
      statusFilter: 'all' | 'confirmed' | 'pending' | 'waitlisted' | 'cancelled' | 'volunteers';
      onlyUnassigned?: boolean;
    }
  ) => {
    try {
      const res = await api<{
        ok: boolean;
        updatedCount: number;
        assignedRoom: string;
        statusFilter: string;
        tickets?: Ticket[];
      }>('/api/tickets/bulk-place', {
        method: 'POST',
        body: JSON.stringify({ ...payload, eventId }),
      });
      if (Array.isArray(res.tickets)) {
        setTickets(res.tickets);
      }
      const message =
        res.updatedCount === 0
          ? `No matching teams updated for status "${res.statusFilter}".`
          : `Assigned "${res.assignedRoom}" to ${res.updatedCount} team(s) (${res.statusFilter}).`;
      notify(message);
      return { ok: true, message };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Bulk place assignment failed';
      notify(message);
      return { ok: false, message };
    }
  };

  const syncAllToSheets = async (eventId: string) => {
    try {
      const res = await api<{ ok: boolean; users: number; tickets: number; payments: number }>(
        `/api/events/${eventId}/sync-sheets`,
        { method: 'POST' }
      );
      notify(`Synced to Google Sheets: ${res.users} users, ${res.tickets} teams, ${res.payments} payments.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Google Sheets sync failed');
    }
  };

  return (
    <CampusContext.Provider
      value={{
        currentUser,
        adminUnlocked,
        unlockAdmin,
        lockAdmin,
        events,
        tickets,
        submissions,
        payments,
        users,
        toasts,
        lastError,
        clearLastError,
        notify,
        login,
        loginWithOAuthToken,
        signup,
        registerLeaderAccount,
        setAccountPassword,
        sendOtp,
        verifyOtp,
        logout,
        fetchUsers,
        fetchPayments,
        refreshBootstrap,
        submitPayment,
        approvePayment,
        rejectPayment,
        revertPayment,
        deletePaymentRequest,
        checkInTicket,
        toggleTicketPerk,
        assignTicketSeat,
        verifyTicketCode,
        appointStaff,
        updateUserRole,
        addUser,
        removeUser,
        bookTicket,
        updateTicketStatus,
        updateTeamTicket,
        deleteTeamTicket,
        submitEntry,
        gradeSubmission,
        gradeTeam,
        createEvent,
        updateEvent,
        deleteEvent,
        addRound,
        updateRound,
        deleteRound,
        updateRoundStatus,
        restartRound,
        addAnnouncement,
        toggleLeaderboard,
        sendPassesEmail,
        sendCertificatesEmail,
        sendBroadcastEmail,
        bulkAssignPlace,
        syncAllToSheets,
      }}
    >
      {children}
      {adminLockPrompt && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              const res = adminLockPrompt.resolve;
              setAdminLockPrompt(null);
              notify('Admin Lock: Password required. Modification cancelled.');
              res(null);
            }
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const val = adminLockInput.trim();
              const res = adminLockPrompt.resolve;
              setAdminLockPrompt(null);
              if (!val) {
                notify('Admin Lock: Password required. Modification cancelled.');
                res(null);
              } else {
                res(val);
              }
            }}
            className="w-full max-w-md rounded-2xl border border-[#2A2229] bg-[#101015] p-6 shadow-2xl"
          >
            <h3 className="font-serif text-lg font-bold text-[#F4E9E4]">
              Admin Lock Active
            </h3>
            <p className="mt-1 text-xs text-[#B89AA2]">
              Enter Superadmin / DB Reset password to <span className="text-[#E8C4B0]">{adminLockPrompt.actionLabel}</span>:
            </p>
            <input
              type="password"
              autoFocus
              value={adminLockInput}
              onChange={(e) => setAdminLockInput(e.target.value)}
              placeholder="Enter Superadmin / DB Reset password"
              className="mt-4 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2.5 text-sm text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const res = adminLockPrompt.resolve;
                  setAdminLockPrompt(null);
                  notify('Admin Lock: Password required. Modification cancelled.');
                  res(null);
                }}
                className="rounded-lg border border-[#2A2229] bg-[#07070A] px-4 py-2 text-xs font-semibold text-[#B89AA2] hover:text-[#F4E9E4]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#E8C4B0] px-4 py-2 text-xs font-bold text-[#07070A] hover:opacity-90"
              >
                Confirm
              </button>
            </div>
          </form>
        </div>
      )}
    </CampusContext.Provider>
  );
}

export function useCampus() {
  const ctx = useContext(CampusContext);
  if (!ctx) throw new Error('useCampus must be used inside CampusProvider');
  return ctx;
}
