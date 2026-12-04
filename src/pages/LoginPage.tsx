import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useCampus } from '../store/CampusContext';
import { BietEmblem, UnicsLogo, VyomaLogo } from '../components/BrandLogos';
import { getRoleHomePath } from '../utils/roleRouting';

export function LoginPage() {
  const { currentUser, login, loginWithOAuthToken, signup, sendOtp, verifyOtp, logout, notify } =
    useCampus();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [name, setName] = useState('');
  const [college, setCollege] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const isExternalEmail =
    email.trim().length > 0 &&
    !email.trim().toLowerCase().endsWith('@bietdvg.edu') &&
    !email.trim().toLowerCase().endsWith('@biet.edu');

  // Handle incoming OAuth redirect token or error
  useEffect(() => {
    const oauthToken = searchParams.get('oauth_token');
    const oauthError = searchParams.get('oauth_error');

    if (oauthToken) {
      setBusy(true);
      loginWithOAuthToken(oauthToken).then((u) => {
        setBusy(false);
        setSearchParams({}, { replace: true });
        if (u) {
          sessionStorage.setItem('incepta_role_entry_routed', u.id);
          navigate(getRoleHomePath(u.role));
        }
      });
    } else if (oauthError) {
      notify(`OAuth error: ${decodeURIComponent(oauthError)}`);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, loginWithOAuthToken, navigate, notify]);

  const handleSendOtp = async () => {
    setFormError(null);
    setBusy(true);
    const res = await sendOtp(email.trim(), mode === 'forgot' ? 'reset' : 'signup');
    setBusy(false);
    if (res.ok) {
      setOtpSent(true);
      setOtpVerified(false);
    }
  };

  const handleVerifyOtp = async () => {
    setFormError(null);
    setBusy(true);
    const ok = await verifyOtp(email.trim(), otp.trim());
    setBusy(false);
    if (ok) setOtpVerified(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (mode === 'forgot') {
      if (password.length < 8) {
        setFormError('New password must be at least 8 characters.');
        return;
      }
      setBusy(true);
      try {
        const res = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: email.trim(),
            otp: otp.trim(),
            newPassword: password,
          }),
        });
        const data = await res.json().catch(() => ({}));
        setBusy(false);
        if (!res.ok) {
          setFormError(data.error || 'Could not reset password.');
          return;
        }
        notify('Password updated! You can now sign in.');
        setPassword('');
        setOtp('');
        setOtpSent(false);
        setMode('login');
      } catch {
        setBusy(false);
        setFormError('Network error while resetting password.');
      }
      return;
    }
    setBusy(true);
    const user =
      mode === 'login'
        ? await login(email, password)
        : await signup(name, email, password, college, isExternalEmail ? otp : undefined);
    setBusy(false);
    if (user) {
      sessionStorage.setItem('incepta_role_entry_routed', user.id);
      navigate(getRoleHomePath(user.role));
    } else {
      setFormError(
        mode === 'login'
          ? 'Sign in failed. Check your email and password and try again.'
          : 'Could not create account. Verify your OTP (for external emails) and check your details (password min 8 chars).'
      );
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-md items-center px-4 py-12">
      <div className="w-full rounded-2xl border border-[#2A2229] bg-[#101016] p-8 shadow-xl">
        <div className="mb-5 flex items-center justify-between border-b border-[#2A2229] pb-4">
          <BietEmblem className="h-9 w-auto opacity-95" />
          <UnicsLogo className="h-9 w-auto opacity-95" />
          <VyomaLogo className="h-11 w-auto" />
        </div>
        <span className="font-mono text-[11px] uppercase tracking-wider text-[#E8C4B0]">
          INCEPTA &bull; Account Access
        </span>
        <h1 className="mt-1 font-serif text-3xl font-bold text-[#F4E9E4]">
          {mode === 'login' ? 'Sign In' : mode === 'forgot' ? 'Reset Password' : 'Create Account'}
        </h1>
        <p className="mt-1 text-xs text-[#B89AA2]">
          {mode === 'login'
            ? 'Enter your email and password, or continue with Google.'
            : mode === 'forgot'
            ? 'Enter your email to receive a 6-digit OTP and set a new password.'
            : 'Create your INCEPTA account using Google or your email, college name, and password.'}
        </p>

        {/* Google Sign-In */}
        <div className="mt-6">
          <a
            href="/api/auth/oauth/google"
            className="flex w-full items-center justify-center gap-3 rounded-lg border border-[#2A2229] bg-[#07070A] px-4 py-2 text-xs font-semibold text-[#F4E9E4] transition hover:border-[#E8C4B0]"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            Continue with Google
          </a>
        </div>

        <div className="relative my-6 text-center">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#2A2229]"></div>
          </div>
          <span className="relative bg-[#101016] px-3 text-[11px] uppercase tracking-wider text-[#B89AA2]">
            Or continue with email
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <>
              <div>
                <label className="text-xs font-semibold text-[#E8C4B0]">Full Name</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] placeholder:text-[#B89AA2] outline-none focus:border-[#E8C4B0]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#E8C4B0]">College Name</label>
                <input
                  required
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  placeholder="Enter your college name"
                  className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] placeholder:text-[#B89AA2] outline-none focus:border-[#E8C4B0]"
                />
              </div>
            </>
          )}

          <div>
            <label className="text-xs font-semibold text-[#E8C4B0]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setOtpSent(false);
                setOtpVerified(false);
              }}
              placeholder="mail@mail.com"
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] placeholder:text-[#B89AA2] outline-none focus:border-[#E8C4B0]"
            />
          </div>

          {mode === 'forgot' && (
            <div className="space-y-2 rounded-lg border border-dashed border-[#E8C4B0]/40 bg-[#07070A] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase text-[#E8C4B0]">
                  Password Reset OTP
                </span>
                <button
                  type="button"
                  disabled={busy || !email.includes('@')}
                  onClick={handleSendOtp}
                  className="rounded border border-[#E8C4B0] bg-[#101016] px-2.5 py-1 text-[11px] font-semibold text-[#E8C4B0] transition-colors hover:bg-[#E8C4B0] hover:text-[#07070A] disabled:opacity-60"
                >
                  {otpSent ? 'Resend OTP' : 'Send Reset OTP'}
                </button>
              </div>
              <input
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="Enter 6-digit OTP from email"
                className="w-full rounded border border-[#2A2229] bg-[#101016] px-2.5 py-1.5 font-mono text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
              />
            </div>
          )}

          {mode === 'signup' && isExternalEmail && (
            <div className="space-y-2 rounded-lg border border-dashed border-[#E8C4B0]/40 bg-[#07070A] p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-bold uppercase text-[#E8C4B0]">
                  External Email OTP Verification
                </span>
                <button
                  type="button"
                  disabled={busy || !email.includes('@')}
                  onClick={handleSendOtp}
                  className="rounded border border-[#E8C4B0] bg-[#101016] px-2.5 py-1 text-[11px] font-semibold text-[#E8C4B0] transition-colors hover:bg-[#E8C4B0] hover:text-[#07070A] disabled:opacity-60"
                >
                  {otpSent ? 'Resend OTP' : 'Send OTP'}
                </button>
              </div>
              {otpSent && (
                <div className="flex gap-2">
                  <input
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="6-digit OTP"
                    className="flex-1 rounded border border-[#2A2229] bg-[#101016] px-2.5 py-1.5 font-mono text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0]"
                  />
                  <button
                    type="button"
                    disabled={busy || otpVerified}
                    onClick={handleVerifyOtp}
                    className="rounded bg-[#E8C4B0] px-3 py-1.5 text-[11px] font-bold text-[#07070A] disabled:opacity-60"
                  >
                    {otpVerified ? 'Verified ✓' : 'Verify'}
                  </button>
                </div>
              )}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#E8C4B0]">
                {mode === 'forgot' ? 'New Password (min 8 chars)' : 'Password'}
              </label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setOtp('');
                    setOtpSent(false);
                    setMode('forgot');
                  }}
                  className="text-[11px] font-semibold text-[#E8C4B0] hover:underline"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-lg border border-[#2A2229] bg-[#07070A] px-3 py-2 text-sm text-[#F4E9E4] placeholder:text-[#B89AA2] outline-none focus:border-[#E8C4B0]"
            />
            <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-[#B89AA2] select-none">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-[#2A2229] bg-[#07070A] accent-[#E8C4B0]"
              />
              Show password
            </label>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/60 bg-rose-950/60 px-3 py-2 text-xs font-medium text-rose-200"
            >
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#E8C4B0] py-2.5 text-xs font-bold uppercase tracking-wider text-[#07070A] transition-colors hover:bg-[#F2D9A6] disabled:opacity-60"
          >
            {busy
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'forgot'
              ? 'Reset Password'
              : 'Create Account'}
          </button>

          {currentUser && (
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="w-full rounded-lg border border-[#2A2229] bg-[#07070A] py-2 text-xs font-semibold text-[#F4E9E4] transition-colors hover:border-[#E8C4B0]"
            >
              Sign Out ({currentUser.name} • {currentUser.role})
            </button>
          )}
        </form>

        <p className="mt-4 text-center text-xs text-[#B89AA2]">
          {mode === 'login'
            ? "Don't have an account?"
            : mode === 'forgot'
            ? 'Remembered your password?'
            : 'Already registered?'}{' '}
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setMode(mode === 'login' ? 'signup' : 'login');
            }}
            className="font-semibold text-[#E8C4B0] hover:underline"
          >
            {mode === 'login' ? 'Sign up' : 'Sign in'}
          </button>
        </p>
      </div>
    </div>
  );
}
