import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Award,
  ClipboardList,
  CreditCard,
  Gavel,
  LayoutDashboard,
  Lock,
  LogOut,
  QrCode,
  ShieldAlert,
  Ticket,
  Users,
} from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import { BietEmblem, VyomaLogo } from './BrandLogos';
import type { UserRole } from '../types';

interface ConsoleLayoutProps {
  children: React.ReactNode;
}

const CONSOLE_NAV: { to: string; label: string; icon: typeof LayoutDashboard; roles: UserRole[] }[] = [
  { to: '/admin', label: 'Admin', icon: LayoutDashboard, roles: ['admin', 'superadmin'] },
  { to: '/organizer', label: 'Organizer', icon: ClipboardList, roles: ['organizer', 'admin', 'superadmin'] },
  { to: '/payments', label: 'Payments', icon: CreditCard, roles: ['treasurer', 'admin', 'superadmin'] },
  { to: '/certificates', label: 'Certificates', icon: Award, roles: ['certificate_issuer', 'superadmin'] },
  { to: '/judge', label: 'Jury', icon: Gavel, roles: ['judge', 'admin', 'superadmin'] },
  { to: '/supervisor', label: 'Supervisor', icon: ShieldAlert, roles: ['supervisor', 'admin', 'superadmin'] },
  { to: '/scanner', label: 'Scanner', icon: QrCode, roles: ['volunteer', 'admin', 'superadmin'] },
];

const ROUTE_ROLES: Record<string, UserRole[]> = {
  '/admin': ['admin', 'superadmin'],
  '/organizer': ['organizer', 'admin', 'superadmin'],
  '/payments': ['treasurer', 'admin', 'superadmin'],
  '/certificates': ['certificate_issuer', 'superadmin'],
  '/judge': ['judge', 'admin', 'superadmin'],
  '/supervisor': ['supervisor', 'admin', 'superadmin'],
  '/volunteer': ['volunteer', 'admin', 'superadmin'],
  '/scanner': ['volunteer', 'admin', 'superadmin'],
};

export function ConsoleLayout({ children }: ConsoleLayoutProps) {
  const { pathname } = useLocation();
  const { currentUser, adminUnlocked, unlockAdmin, logout, events, tickets, payments } = useCampus();
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  if (!currentUser) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-8 text-[#F4E9E4]">
          <Lock className="mx-auto h-9 w-9 text-[#E8C4B0]" />
          <h1 className="mt-3 font-serif text-2xl font-bold">Sign In Required</h1>
          <p className="mt-1.5 text-xs text-[#B89AA2]">
            Staff and operations consoles require an authorized account. Sign in to continue.
          </p>
          <Link
            to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}
            className="mt-5 inline-block rounded-full bg-[#E8C4B0] px-6 py-2.5 text-xs font-bold text-[#07070A] transition-colors hover:bg-[#F2D9A6]"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const normalizedPath = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  const allowedRoles = ROUTE_ROLES[normalizedPath];
  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-8 text-[#F4E9E4]">
          <ShieldAlert className="mx-auto h-9 w-9 text-[#C98B9B]" />
          <h1 className="mt-3 font-serif text-2xl font-bold">Restricted Access</h1>
          <p className="mt-1.5 text-xs text-[#B89AA2]">
            Your account ({currentUser.role}) does not have permission to open this console.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-full bg-[#E8C4B0] px-6 py-2.5 text-xs font-bold text-[#07070A] transition-colors hover:bg-[#F2D9A6]"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  if (!adminUnlocked) {
    const handleUnlock = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!unlockPassword) return;
      setUnlocking(true);
      const ok = await unlockAdmin(unlockPassword);
      setUnlocking(false);
      if (ok) setUnlockPassword('');
    };

    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-8 text-[#F4E9E4]">
          <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-[#E8C4B0]">
            <Lock className="h-4 w-4" /> Console Locked
          </div>
          <h1 className="mt-2 font-serif text-2xl font-bold">Unlock Staff Console</h1>
          <p className="mt-1 text-xs text-[#B89AA2]">
            For security, staff and admin consoles lock on page refresh. Re-enter your password to continue.
          </p>

          <form onSubmit={handleUnlock} className="mt-5 space-y-3">
            <input
              type="password"
              required
              autoFocus
              value={unlockPassword}
              onChange={(e) => setUnlockPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-sm text-[#F4E9E4] placeholder:text-[#8A6B73] outline-none focus:border-[#E8C4B0]"
            />
            <button
              type="submit"
              disabled={unlocking}
              className="w-full rounded-full bg-[#E8C4B0] py-2.5 text-xs font-bold uppercase tracking-wider text-[#07070A] transition-colors hover:bg-[#F2D9A6] disabled:opacity-50"
            >
              {unlocking ? 'Verifying...' : 'Unlock Console'}
            </button>
          </form>

          <button
            type="button"
            onClick={logout}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#2A2229] bg-[#07070A] py-2 text-xs font-semibold text-[#B89AA2] transition-colors hover:border-[#E8C4B0] hover:text-[#F4E9E4]"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </div>
    );
  }

  const visibleNav = CONSOLE_NAV.filter((item) => item.roles.includes(currentUser.role));
  const pendingPayments = payments.filter((p) => p.status === 'pending').length;
  const checkedIn = tickets.filter((t) => t.checkedIn).length;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-7xl flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Operations console navigation"
        className="hidden w-60 shrink-0 flex-col justify-between border-r border-[#2A2229] bg-[#101015] p-4 lg:flex"
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-[#2A2229] pb-3">
            <VyomaLogo className="h-8 w-auto" />
            <BietEmblem className="h-6 w-auto" />
          </div>

          <div className="space-y-1">
            {visibleNav.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.98] ${
                    active
                      ? 'bg-[#E8C4B0] text-[#07070A]'
                      : 'text-[#B89AA2] hover:bg-[#07070A] hover:text-[#F4E9E4]'
                  }`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>

          {/* Live Console KPI Strip */}
          <div className="space-y-2 border-t border-[#2A2229] pt-4">
            <div className="rounded-xl border border-[#2A2229] bg-[#07070A] p-3">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#B89AA2]">
                <span>Events</span>
                <Users className="h-3 w-3 text-[#E8C4B0]" />
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-[#F4E9E4]">
                {events.length}
              </div>
            </div>
            <div className="rounded-xl border border-[#2A2229] bg-[#07070A] p-3">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase text-[#B89AA2]">
                <span>Checked In / Passes</span>
                <Ticket className="h-3 w-3 text-[#F2D9A6]" />
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-[#F2D9A6]">
                {checkedIn} / {tickets.length}
              </div>
            </div>
            {['treasurer', 'admin', 'superadmin'].includes(currentUser.role) && pendingPayments > 0 && (
              <div className="rounded-xl border border-[#C98B9B]/50 bg-[#07070A] p-3">
                <div className="font-mono text-[10px] uppercase text-[#C98B9B]">
                  Pending UPI
                </div>
                <div className="mt-0.5 font-mono text-base font-bold text-[#F4E9E4]">
                  {pendingPayments}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-[#2A2229] pt-3 font-mono text-[10px] text-[#B89AA2]">
          <div className="truncate font-semibold text-[#F4E9E4]">{currentUser.name}</div>
          <div className="uppercase text-[#E8C4B0]">
            {currentUser.role}
            {currentUser.role === 'admin' ? ' • VIEW ONLY' : ''}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="min-w-0 flex-1 pb-20 lg:pb-8">{children}</div>

      {/* Mobile Bottom Tab Bar for Consoles */}
      {visibleNav.length > 0 && (
        <nav
          aria-label="Mobile console navigation"
          className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-[#2A2229] bg-[#101015]/98 lg:hidden"
        >
          {visibleNav.map((item) => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition-[transform,color] duration-150 ease-out active:scale-95 ${
                  active ? 'text-[#E8C4B0]' : 'text-[#B89AA2]'
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
