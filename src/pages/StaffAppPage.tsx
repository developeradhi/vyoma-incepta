import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LogOut, ShieldCheck, Smartphone } from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import { getStaffHomePath } from '../utils/roleRouting';
import { VyomaLogo } from '../components/BrandLogos';

export function StaffAppPage() {
  const { currentUser, login, logout } = useCampus();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const staffPath = getStaffHomePath(currentUser?.role);
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

  useEffect(() => {
    if (!currentUser) {
      navigate('/login?next=/staff-app', { replace: true });
      return;
    }
    if (staffPath) {
      navigate(staffPath, { replace: true });
    }
  }, [currentUser, staffPath, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setBusy(true);
    setError(null);
    try {
      const user = await login(email.trim(), password);
      const target = getStaffHomePath(user?.role);
      if (!target) {
        setError(
          `Access restricted to Staff & Admin accounts (signed in as ${user?.role || 'participant'}).`
        );
        return;
      }
      navigate(target, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] max-w-md flex-col justify-center px-4 py-8">
      <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-6 shadow-xl space-y-5">
        <div className="flex items-center gap-3.5">
          <VyomaLogo className="h-11 w-auto shrink-0" />
          <div>
            <h1 className="font-serif text-2xl font-bold text-[#F4E9E4]">Staff Terminal</h1>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#E8C4B0]">
              INCEPTA &bull; Mobile Operations
            </p>
          </div>
        </div>

        {!isStandalone && (
          <div className="rounded-xl border border-[#E8C4B0]/30 bg-[#18151D] p-3.5 text-xs leading-relaxed text-[#D0BCC2]">
            <div className="flex items-center gap-2 font-semibold text-[#F2D9A6]">
              <Smartphone className="h-4 w-4 shrink-0" />
              iPhone &amp; iPad Quick Install
            </div>
            <p className="mt-1 text-[11px] text-[#B89AA2]">
              In Safari, tap <strong className="text-[#F4E9E4]">Share</strong> &rarr;{' '}
              <strong className="text-[#F4E9E4]">Add to Home Screen</strong> to use INCEPTA Staff
              as a full-screen app.
            </p>
          </div>
        )}

        {currentUser && !staffPath ? (
          <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
            <p>
              Signed in as <strong>{currentUser.name}</strong> ({currentUser.role}). This portal is
              for Volunteer, Supervisor, Payment Manager, Jury, Organizer, and Admin accounts.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-[#101015] px-3 py-2 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0]"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign Out &amp; Switch Account
              </button>
              <Link
                to="/tickets"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8C4B0] px-3 py-2 text-xs font-bold text-[#07070A]"
              >
                My Passes <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs leading-relaxed text-[#B89AA2]">
              Sign in with your Volunteer, Supervisor, Payment Manager, Jury, Organizer, or Admin
              account to open your mobile dashboard.
            </p>

            <div>
              <label
                htmlFor="staff-email"
                className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#E8C4B0]"
              >
                Staff Email
              </label>
              <input
                id="staff-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@bietdvg.edu"
                className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 text-base text-[#F4E9E4] placeholder:text-[#8A6B73] focus:border-[#E8C4B0] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#E8C4B0]"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="staff-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-[#2A2229] bg-[#07070A] px-3.5 py-2.5 pr-10 text-base text-[#F4E9E4] placeholder:text-[#8A6B73] focus:border-[#E8C4B0] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#B89AA2] hover:text-[#E8C4B0]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !email.trim() || !password}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E8C4B0] py-3 text-sm font-bold text-[#07070A] transition-colors hover:bg-[#F2D9A6] disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              {busy ? 'Signing in...' : 'Open Staff Dashboard'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
