import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ClipboardList,
  CreditCard,
  Gavel,
  LayoutDashboard,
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
  { to: '/payments', label: 'Payments', icon: CreditCard, roles: ['treasurer', 'organizer', 'admin', 'superadmin'] },
  { to: '/judge', label: 'Jury', icon: Gavel, roles: ['judge', 'organizer', 'admin', 'superadmin'] },
  { to: '/supervisor', label: 'Supervisor', icon: ShieldAlert, roles: ['supervisor', 'organizer', 'admin', 'superadmin'] },
  { to: '/scanner', label: 'Scanner', icon: QrCode, roles: ['volunteer', 'supervisor', 'organizer', 'admin', 'superadmin'] },
];

export function ConsoleLayout({ children }: ConsoleLayoutProps) {
  const { pathname } = useLocation();
  const { currentUser, events, tickets, payments } = useCampus();

  const visibleNav = currentUser
    ? CONSOLE_NAV.filter((item) => item.roles.includes(currentUser.role))
    : [];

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
            {pendingPayments > 0 && (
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
          {currentUser ? (
            <>
              <div className="truncate font-semibold text-[#F4E9E4]">{currentUser.name}</div>
              <div className="uppercase text-[#E8C4B0]">{currentUser.role}</div>
            </>
          ) : (
            <div>Staff Session Required</div>
          )}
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
