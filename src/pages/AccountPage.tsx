import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, KeyRound, LogOut, Mail, Shield, Ticket, User as UserIcon } from 'lucide-react';
import { useCampus } from '../store/CampusContext';

export function AccountPage() {
  const { currentUser, logout, tickets, setAccountPassword, notify } = useCampus();
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  if (!currentUser) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
        <div className="w-full rounded-2xl border border-[#2A2229] bg-[#101015] p-8 text-center text-[#F4E9E4]">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#E8C4B0]">
            Account
          </span>
          <h1 className="mt-1 font-serif text-2xl font-bold">Not Signed In</h1>
          <p className="mt-2 text-xs text-[#B89AA2]">
            Sign in to view your account settings, tickets, and registrations.
          </p>
          <Link
            to="/login"
            className="mt-5 inline-block rounded-full bg-[#E8C4B0] px-6 py-2.5 text-xs font-bold text-[#07070A] transition-colors hover:bg-[#F2D9A6]"
          >
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  const myTicketCount = tickets.filter((t) => t.userId === currentUser.id).length;
  const initial = (currentUser.name || currentUser.email || 'U').trim().charAt(0).toUpperCase();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.trim().length < 6) {
      notify('Password must be at least 6 characters.');
      return;
    }
    setSavingPw(true);
    const ok = await setAccountPassword(newPassword.trim());
    setSavingPw(false);
    if (ok) setNewPassword('');
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#B89AA2] hover:text-[#E8C4B0]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Events
      </Link>

      <section className="mt-5 overflow-hidden rounded-2xl border border-[#2A2229] bg-[#101015] text-[#F4E9E4]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2A2229] bg-[#07070A] px-6 py-5">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E8C4B0]/40 bg-[#101015] font-serif text-xl font-bold text-[#E8C4B0]">
              {initial}
            </div>
            <div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#E8C4B0]">
                Account Settings
              </span>
              <h1 className="font-serif text-2xl font-bold">{currentUser.name}</h1>
            </div>
          </div>
          <span className="rounded-full border border-[#E8C4B0]/40 bg-[#101015] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#E8C4B0]">
            {currentUser.role}
          </span>
        </div>

        <div className="divide-y divide-[#2A2229] px-6">
          <div className="flex items-center justify-between gap-4 py-4">
            <div className="flex items-center gap-2.5 text-xs font-medium text-[#B89AA2]">
              <UserIcon className="h-4 w-4 text-[#E8C4B0]" />
              <span>Full Name</span>
            </div>
            <span className="text-sm font-semibold">{currentUser.name}</span>
          </div>

          <div className="flex items-center justify-between gap-4 py-4">
            <div className="flex items-center gap-2.5 text-xs font-medium text-[#B89AA2]">
              <Mail className="h-4 w-4 text-[#E8C4B0]" />
              <span>Email Address</span>
            </div>
            <span className="font-mono text-xs font-semibold">{currentUser.email}</span>
          </div>

          <div className="flex items-center justify-between gap-4 py-4">
            <div className="flex items-center gap-2.5 text-xs font-medium text-[#B89AA2]">
              <Building2 className="h-4 w-4 text-[#E8C4B0]" />
              <span>College / Affiliation</span>
            </div>
            <span className="text-sm font-semibold">{currentUser.college || '—'}</span>
          </div>

          <div className="flex items-center justify-between gap-4 py-4">
            <div className="flex items-center gap-2.5 text-xs font-medium text-[#B89AA2]">
              <Shield className="h-4 w-4 text-[#E8C4B0]" />
              <span>Account Role</span>
            </div>
            <span className="font-mono text-xs uppercase tracking-wider text-[#F2D9A6]">
              {currentUser.role}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4 py-4">
            <div className="flex items-center gap-2.5 text-xs font-medium text-[#B89AA2]">
              <Ticket className="h-4 w-4 text-[#E8C4B0]" />
              <span>Registered Passes</span>
            </div>
            <Link
              to="/tickets"
              className="font-mono text-xs font-semibold text-[#E8C4B0] underline underline-offset-4 hover:text-[#F2D9A6]"
            >
              {myTicketCount} {myTicketCount === 1 ? 'Pass' : 'Passes'} →
            </Link>
          </div>
        </div>

        {/* Set / Update Password */}
        <form
          onSubmit={handleSavePassword}
          className="border-t border-[#2A2229] bg-[#07070A]/60 px-6 py-4"
        >
          <label
            htmlFor="account-new-password"
            className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider text-[#B89AA2]"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#E8C4B0]" />
            Set / Update Login Password
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              id="account-new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 characters)"
              className="min-w-[200px] flex-1 rounded-xl border border-[#2A2229] bg-[#101015] px-3 py-2 text-xs text-[#F4E9E4] placeholder:text-[#8A6B73] outline-none focus:border-[#E8C4B0]"
            />
            <button
              type="submit"
              disabled={savingPw || !newPassword.trim()}
              className="rounded-xl border border-[#E8C4B0]/50 bg-[#101015] px-4 py-2 text-xs font-semibold text-[#E8C4B0] transition-colors hover:bg-[#E8C4B0] hover:text-[#07070A] disabled:opacity-50"
            >
              {savingPw ? 'Saving...' : 'Save Password'}
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#2A2229] bg-[#07070A] px-6 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {(currentUser.role === 'admin' || currentUser.role === 'superadmin') && (
              <Link
                to="/admin"
                className="rounded-xl border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0]"
              >
                Admin Dashboard
              </Link>
            )}
            {(currentUser.role === 'organizer' ||
              currentUser.role === 'admin' ||
              currentUser.role === 'superadmin') && (
              <Link
                to="/organizer"
                className="rounded-xl border border-[#2A2229] bg-[#101015] px-3 py-1.5 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0]"
              >
                Organizer Desk
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-full bg-[#E8C4B0] px-5 py-2 text-xs font-bold text-[#07070A] transition-colors hover:bg-[#F2D9A6]"
          >
            <LogOut className="h-3.5 w-3.5" />
            Log Out
          </button>
        </div>
      </section>
    </div>
  );
}
