import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Sparkles, Sun, Moon, Ticket, LogIn, UserPlus } from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import { BietEmblem, UnicsLogo, VyomaLogo } from './BrandLogos';

interface NavbarProps {
  effectsEnabled?: boolean;
  onToggleEffects?: () => void;
  lightTheme?: boolean;
  onToggleTheme?: () => void;
}

export function Navbar({
  effectsEnabled = true,
  onToggleEffects,
  lightTheme = false,
  onToggleTheme,
}: NavbarProps) {
  const { currentUser } = useCampus();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  const publicLinks = [
    { to: '/', label: 'INCEPTA' },
    { to: '/schedule', label: 'Schedule' },
    { to: '/live', label: 'Leaderboard' },
  ];

  const roleLinks: { to: string; label: string }[] = [];
  if (currentUser?.role === 'superadmin' || currentUser?.role === 'admin') {
    roleLinks.push({ to: '/admin', label: 'Admin' });
    roleLinks.push({ to: '/organizer', label: 'Organizer' });
    roleLinks.push({ to: '/payments', label: 'Payments' });
    roleLinks.push({ to: '/judge', label: 'Jury' });
    roleLinks.push({ to: '/supervisor', label: 'Supervisor' });
    roleLinks.push({ to: '/scanner', label: 'Scanner' });
  } else if (currentUser?.role === 'organizer') {
    roleLinks.push({ to: '/organizer', label: 'Organizer' });
    roleLinks.push({ to: '/payments', label: 'Payments' });
    roleLinks.push({ to: '/judge', label: 'Jury' });
    roleLinks.push({ to: '/supervisor', label: 'Supervisor' });
    roleLinks.push({ to: '/scanner', label: 'Scanner' });
  } else if (currentUser?.role === 'treasurer') {
    roleLinks.push({ to: '/payments', label: 'Payments' });
  } else if (currentUser?.role === 'judge') {
    roleLinks.push({ to: '/judge', label: 'Jury' });
    roleLinks.push({ to: '/tickets', label: 'My Pass' });
  } else if (currentUser?.role === 'supervisor') {
    roleLinks.push({ to: '/supervisor', label: 'Supervisor' });
    roleLinks.push({ to: '/scanner', label: 'Scanner' });
  } else if (currentUser?.role === 'volunteer') {
    roleLinks.push({ to: '/scanner', label: 'Scanner' });
  } else if (currentUser) {
    roleLinks.push({ to: '/tickets', label: 'My Pass' });
  }

  const links = [...publicLinks, ...roleLinks];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#2A2229] bg-[#07070A]/95 backdrop-blur-md">
        {/* Top Row: Full-width 3-Logo Bar (Left: BIET, Middle: UniCS, Right: Vyoma) */}
        <div className="border-b border-[#2A2229]/70 bg-[#07070A]">
          <div className="mx-auto grid max-w-7xl grid-cols-3 items-center px-4 py-2 sm:px-6 lg:px-8">
            <Link to="/" className="justify-self-start flex items-center group" aria-label="BIET Davangere">
              <BietEmblem className="h-9 sm:h-11 w-auto shrink-0 transition-transform group-hover:scale-105" />
            </Link>
            <Link to="/" className="justify-self-center flex items-center group" aria-label="UniCS Forum">
              <UnicsLogo className="h-9 sm:h-11 w-auto shrink-0 transition-transform group-hover:scale-105" />
            </Link>
            <Link to="/" className="justify-self-end flex items-center group" aria-label="Team Vyoma">
              <VyomaLogo className="h-10 sm:h-12 w-auto shrink-0 transition-transform group-hover:scale-105" />
            </Link>
          </div>
        </div>

        {/* Bottom Row: Navigation Links & Actions */}
        <div className="mx-auto flex h-12 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="font-serif text-sm font-bold tracking-widest text-[#E8C4B0] md:hidden">
            INCEPTA
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            {links.map((l) => {
              const active = pathname === l.to;
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  className={`text-xs font-medium tracking-wide transition-colors ${
                    active
                      ? 'text-[#F4E9E4] underline decoration-[#E8C4B0] decoration-2 underline-offset-8'
                      : 'text-[#C8B2B9] hover:text-[#F4E9E4]'
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {onToggleEffects && (
              <button
                type="button"
                onClick={onToggleEffects}
                title="Toggle ambient effects"
                aria-label="Toggle ambient effects"
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                  effectsEnabled
                    ? 'border-[#E8C4B0]/40 bg-[#101015] text-[#E8C4B0]'
                    : 'border-[#2A2229] bg-[#07070A] text-[#C8B2B9]'
                }`}
              >
                <Sparkles className="h-3 w-3" /> Effects
              </button>
            )}
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                title="Toggle light/dark theme"
                aria-label="Toggle light/dark theme"
                className="rounded-full border border-[#2A2229] bg-[#101015] p-1.5 text-[#E8C4B0] hover:border-[#E8C4B0]"
              >
                {lightTheme ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              </button>
            )}
            <Link
              to="/register"
              className="rounded-full bg-[#E8C4B0] px-4 py-1.5 text-xs font-semibold text-[#07070A] transition-all hover:bg-[#F2D9A6]"
            >
              Register
            </Link>
            <Link
              to="/login"
              className="rounded-full border border-[#2A2229] bg-[#101015] px-3.5 py-1.5 text-xs font-medium text-[#F4E9E4] transition-colors hover:border-[#E8C4B0]"
            >
              {currentUser ? currentUser.name.split(' ')[0] : 'Sign In'}
            </Link>
          </div>

          <button
            onClick={() => setOpen(!open)}
            className="p-2 text-[#F4E9E4] md:hidden"
            aria-label="Toggle menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <div className="border-t border-[#2A2229] bg-[#07070A] px-4 py-3 md:hidden">
            <div className="flex flex-col gap-2">
              {links.map((l) => (
                <Link
                  key={l.to}
                  to={l.to}
                  onClick={() => setOpen(false)}
                  className="py-2 text-sm font-medium text-[#F4E9E4]"
                >
                  {l.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Mobile bottom action bar: Register | Login | My Pass */}
      <nav
        aria-label="Mobile quick actions"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-[#2A2229] bg-[#07070A]/95 backdrop-blur-md md:hidden"
      >
        <Link
          to="/register"
          className="flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-semibold text-[#E8C4B0]"
        >
          <UserPlus className="h-4 w-4" />
          Register
        </Link>
        <Link
          to="/login"
          className="flex flex-col items-center justify-center gap-0.5 border-x border-[#2A2229] py-2.5 text-[11px] font-semibold text-[#F4E9E4]"
        >
          <LogIn className="h-4 w-4" />
          {currentUser ? 'Account' : 'Login'}
        </Link>
        <Link
          to="/tickets"
          className="flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-semibold text-[#F2D9A6]"
        >
          <Ticket className="h-4 w-4" />
          My Pass
        </Link>
      </nav>
    </>
  );
}
