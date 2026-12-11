import { useEffect, useState, lazy, Suspense } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { CampusProvider, useCampus } from './store/CampusContext';
import { Navbar } from './components/Navbar';
import { CampusBroadcastTicker } from './components/CampusBroadcastTicker';
import { BietEmblem, UnicsLogo, VyomaLogo } from './components/BrandLogos';
import { ConsoleLayout } from './components/ConsoleLayout';
import { HomePage } from './pages/HomePage';

const CodeRain = lazy(() => import('./components/CodeRain').then((m) => ({ default: m.CodeRain })));

const SchedulePage = lazy(() => import('./pages/SchedulePage').then((m) => ({ default: m.SchedulePage })));
const VerifyPage = lazy(() => import('./pages/VerifyPage').then((m) => ({ default: m.VerifyPage })));
const VolunteerRegisterPage = lazy(() => import('./pages/VolunteerRegisterPage').then((m) => ({ default: m.VolunteerRegisterPage })));
const EventDetailPage = lazy(() => import('./pages/EventDetailPage').then((m) => ({ default: m.EventDetailPage })));
const TicketsAndSubmissionsPage = lazy(() => import('./pages/TicketsAndSubmissionsPage').then((m) => ({ default: m.TicketsAndSubmissionsPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const LiveLeaderboardPage = lazy(() => import('./pages/LiveLeaderboardPage').then((m) => ({ default: m.LiveLeaderboardPage })));
const AccountPage = lazy(() => import('./pages/AccountPage').then((m) => ({ default: m.AccountPage })));

const OrganizerPage = lazy(() => import('./pages/OrganizerPage').then((m) => ({ default: m.OrganizerPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const PaymentsPage = lazy(() => import('./pages/PaymentsPage').then((m) => ({ default: m.PaymentsPage })));
const SupervisorPage = lazy(() => import('./pages/SupervisorPage').then((m) => ({ default: m.SupervisorPage })));
const JudgePage = lazy(() => import('./pages/JudgePage').then((m) => ({ default: m.JudgePage })));
const QrScannerPage = lazy(() => import('./pages/QrScannerPage').then((m) => ({ default: m.QrScannerPage })));
const CertificateIssuerPage = lazy(() => import('./pages/CertificateIssuerPage').then((m) => ({ default: m.CertificateIssuerPage })));
const QuizPage = lazy(() => import('./pages/QuizPage').then((m) => ({ default: m.QuizPage })));
const StaffAppPage = lazy(() => import('./pages/StaffAppPage').then((m) => ({ default: m.StaffAppPage })));

function RouteFallback() {
  return (
    <div className="flex h-64 items-center justify-center">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#E8C4B0] border-t-transparent" />
    </div>
  );
}

function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <h1 className="font-serif text-3xl font-bold text-[#F4E9E4]">Privacy &amp; Portal Notice</h1>
      <p className="mt-4 text-sm leading-relaxed text-[#B89AA2]">
        INCEPTA collects participant names, college affiliations, email addresses, and UPI transaction references solely for event registration, pass verification, and campus operations at Bapuji Institute of Engineering &amp; Technology, Davangere.
      </p>
      <p className="mt-3 text-sm leading-relaxed text-[#B89AA2]">
        Ambient code rain tribute: names shown in the background animation honor pioneering computer scientists, engineers, and builders.
      </p>
      <Link to="/" className="mt-6 inline-block font-mono text-xs text-[#E8C4B0] hover:underline">
        ← Back to INCEPTA
      </Link>
    </div>
  );
}

function NotFoundRedirectPage() {
  const navigate = useNavigate();
  const [secondsLeft, setSecondsLeft] = useState(5);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    const timeout = setTimeout(() => {
      navigate('/', { replace: true });
    }, 5000);
    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [navigate]);

  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <div className="rounded-2xl border border-[#2A2229] bg-[#101015] p-8 shadow-xl space-y-4">
        <span className="inline-block rounded-full border border-[#E8C4B0]/30 bg-[#18151D] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#E8C4B0]">
          404 • Page Not Found
        </span>
        <h1 className="font-serif text-3xl font-bold text-[#F4E9E4]">
          Oops, this page does not exist
        </h1>
        <p className="text-sm text-[#B89AA2]">
          Redirecting you back to the main INCEPTA webpage in{' '}
          <span className="font-mono font-bold text-[#F2D9A6]">{secondsLeft}s</span>...
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full bg-[#E8C4B0] px-6 py-2.5 text-xs font-bold text-[#07070A] hover:bg-[#F2D9A6] transition-colors"
          >
            ← Go to Main Webpage Now
          </Link>
        </div>
      </div>
    </div>
  );
}

const MAINTENANCE_MODE = false;
const CODE_RAIN_ROUTES = new Set(['/', '/login', '/register', '/tickets']);
const CONSOLE_ROUTES = new Set(['/admin', '/organizer', '/payments', '/judge', '/volunteer', '/supervisor', '/scanner']);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AppShell({
  effectsEnabled,
  onToggleEffects,
}: {
  effectsEnabled: boolean;
  onToggleEffects: () => void;
}) {
  const { pathname } = useLocation();
  const { currentUser, logout } = useCampus();
  const [tabHidden, setTabHidden] = useState(false);
  const [idleReady, setIdleReady] = useState(false);

  const isSuperAdmin = currentUser?.role === 'superadmin';
  const showMaintenance =
    MAINTENANCE_MODE && !isSuperAdmin && pathname !== '/login' && pathname !== '/register';

  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    const timer = setTimeout(() => setIdleReady(true), 1200);

    let backListenerPromise: Promise<{ remove: () => Promise<void> }> | null = null;
    const cap = (
      window as unknown as {
        Capacitor?: {
          isNativePlatform?: () => boolean;
          Plugins?: {
            SplashScreen?: { hide?: () => Promise<void> };
            App?: {
              addListener?: (
                event: string,
                cb: (data: { canGoBack?: boolean }) => void
              ) => Promise<{ remove: () => Promise<void> }>;
              exitApp?: () => void;
            };
          };
        };
      }
    ).Capacitor;
    if (cap?.isNativePlatform?.()) {
      cap.Plugins?.SplashScreen?.hide?.().catch(() => {});
      const appPlugin = cap.Plugins?.App;
      if (appPlugin?.addListener) {
        backListenerPromise = appPlugin.addListener('backButton', ({ canGoBack }) => {
          if (canGoBack && window.location.pathname !== '/') {
            window.history.back();
          } else {
            appPlugin.exitApp?.();
          }
        });
      }
    }

    return () => {
      document.removeEventListener('visibilitychange', onVis);
      clearTimeout(timer);
      backListenerPromise?.then((h) => h.remove()).catch(() => {});
    };
  }, []);

  const showCodeRain = idleReady && effectsEnabled && CODE_RAIN_ROUTES.has(pathname);
  const isConsole = CONSOLE_ROUTES.has(pathname);
  const isQuizRoute = pathname === '/quiz';

  if (showMaintenance) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#07070A] px-4 py-12 text-[#F4E9E4]">
        <div className="w-full max-w-lg rounded-3xl border border-[#E8C4B0]/35 bg-[#101016] p-8 text-center shadow-2xl space-y-5">
          <div className="flex items-center justify-center gap-5 border-b border-[#2A2229] pb-4">
            <BietEmblem className="h-9 w-auto opacity-95" />
            <UnicsLogo className="h-9 w-auto opacity-95" />
            <VyomaLogo className="h-11 w-auto" />
          </div>
          <span className="inline-block rounded-full border border-amber-500/40 bg-amber-950/30 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-amber-300">
            Scheduled Maintenance
          </span>
          <h1 className="font-serif text-3xl font-bold text-[#F4E9E4] sm:text-4xl">
            INCEPTA is Under Maintenance
          </h1>
          <p className="text-sm leading-relaxed text-[#B89AA2]">
            We&apos;re performing updates to the portal. Normal access will resume shortly — thank you for your patience.
          </p>
          {currentUser && (
            <div className="pt-2 space-y-3">
              <p className="font-mono text-[11px] text-[#E8C4B0]">
                Signed in as {currentUser.email} ({currentUser.role}) — access paused during maintenance.
              </p>
              <button
                type="button"
                onClick={logout}
                className="rounded-full border border-[#2A2229] px-5 py-2 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0]"
              >
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative flex min-h-screen flex-col overflow-x-hidden bg-[#07070A] text-[#F4E9E4] ${tabHidden ? 'tab-hidden' : ''}`}>
      {MAINTENANCE_MODE && isSuperAdmin && (
        <div className="relative z-30 bg-amber-500/20 border-b border-amber-500/40 px-4 py-1.5 text-center font-mono text-[11px] font-semibold text-amber-200">
          MAINTENANCE MODE ACTIVE &mdash; Site is hidden from non-superadmin users
        </div>
      )}
      {showCodeRain && (
        <Suspense fallback={null}>
          <CodeRain enabled={showCodeRain} />
        </Suspense>
      )}
      {!isQuizRoute && <CampusBroadcastTicker />}
      {!isQuizRoute && (
        <Navbar
          effectsEnabled={effectsEnabled}
          onToggleEffects={onToggleEffects}
        />
      )}
      <main className="relative z-10 flex-1">
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/schedule" element={<SchedulePage />} />
            <Route path="/verify" element={<VerifyPage />} />
            <Route path="/volunteer-register" element={<VolunteerRegisterPage />} />
            <Route path="/live" element={<LiveLeaderboardPage />} />
            <Route path="/event/:id" element={<EventDetailPage />} />
            <Route path="/tickets" element={<TicketsAndSubmissionsPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/quiz" element={<QuizPage />} />
            <Route path="/organizer" element={<ConsoleLayout><OrganizerPage /></ConsoleLayout>} />
            <Route path="/payments" element={<ConsoleLayout><PaymentsPage /></ConsoleLayout>} />
            <Route path="/certificates" element={<ConsoleLayout><CertificateIssuerPage /></ConsoleLayout>} />
            <Route path="/judge" element={<ConsoleLayout><JudgePage /></ConsoleLayout>} />
            <Route path="/volunteer" element={<ConsoleLayout><SupervisorPage /></ConsoleLayout>} />
            <Route path="/supervisor" element={<ConsoleLayout><SupervisorPage /></ConsoleLayout>} />
            <Route path="/admin" element={<ConsoleLayout><AdminPage /></ConsoleLayout>} />
            <Route path="/scanner" element={<ConsoleLayout><QrScannerPage /></ConsoleLayout>} />
            <Route path="/staff-app" element={<StaffAppPage />} />
            <Route path="*" element={<NotFoundRedirectPage />} />
          </Routes>
        </Suspense>
      </main>

      {!isConsole && !isQuizRoute && (
        <footer className="relative z-10 mt-12 border-t border-[#2A2229] bg-[#07070A] py-8 pb-24 md:pb-8">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
            <div className="flex items-center gap-3.5">
              <BietEmblem className="h-9 w-auto" />
              <span className="h-6 w-px bg-[#2A2229]" aria-hidden="true" />
              <UnicsLogo className="h-9 w-auto" />
              <span className="h-6 w-px bg-[#2A2229]" aria-hidden="true" />
              <VyomaLogo className="h-11 w-auto" />
            </div>
            <div className="text-center sm:text-right">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#E8C4B0]">
                Organized by Vyoma
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-3 sm:justify-end">
                <a
                  href="mailto:incepta@bietdvg.edu"
                  aria-label="Email INCEPTA"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2229] bg-[#101015] px-3 py-1 font-mono text-[11px] text-[#F4E9E4] transition-colors hover:border-[#E8C4B0] hover:text-[#E8C4B0]"
                >
                  incepta@bietdvg.edu
                </a>
                <a
                  href="https://www.instagram.com/vyoma._official/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Vyoma Instagram"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2229] bg-[#101015] px-3 py-1 font-mono text-[11px] text-[#F4E9E4] transition-colors hover:border-[#E8C4B0] hover:text-[#E8C4B0]"
                >
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
                  </svg>
                  Instagram
                </a>
                <a
                  href="https://www.linkedin.com/company/vyoma-official/"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Vyoma LinkedIn"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#2A2229] bg-[#101015] px-3 py-1 font-mono text-[11px] text-[#F4E9E4] transition-colors hover:border-[#E8C4B0] hover:text-[#E8C4B0]"
                >
                  <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.2V10.9H6.46M7.83 6.45c-.89 0-1.61.72-1.61 1.61s.72 1.61 1.61 1.61 1.61-.72 1.61-1.61-.72-1.61-1.61-1.61Z" />
                  </svg>
                  LinkedIn
                </a>
              </div>
              <p className="mt-2 text-[11px] text-[#B89AA2]">
                <Link to="/privacy" className="underline decoration-[#8A6B73] hover:text-[#E8C4B0]">
                  Privacy Policy
                </Link>{' '}
                &bull; Ambient code rain honors pioneering engineers and builders.
              </p>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}

export default function App() {
  const [effectsEnabled, setEffectsEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vyoma_effects') !== 'off';
    } catch {
      return true;
    }
  });

  const toggleEffects = () => {
    setEffectsEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vyoma_effects', next ? 'on' : 'off');
      } catch {
        // ignore
      }
      return next;
    });
  };

  void effectsEnabled;
  void toggleEffects;

  return <MaintenanceScreen />;
}

function MaintenanceScreen() {
  const [checking, setChecking] = useState(false);
  const [statusMsg, setStatusMsg] = useState('All portals are temporarily offline for scheduled upgrades.');
  const [pos, setPos] = useState({ x: 50, y: 50 });

  const checkStatus = async () => {
    setChecking(true);
    setStatusMsg('Checking system status...');
    setTimeout(() => {
      setChecking(false);
      setStatusMsg('Maintenance is still in progress. Please check back shortly.');
    }, 800);
  };

  return (
    <div
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPos({
          x: Math.round(((e.clientX - rect.left) / rect.width) * 100),
          y: Math.round(((e.clientY - rect.top) / rect.height) * 100),
        });
      }}
      style={{
        background: `radial-gradient(600px circle at ${pos.x}% ${pos.y}%, rgba(232,196,176,0.09), transparent 45%), #07070A`,
      }}
      className="min-h-screen text-[#F4E9E4] flex flex-col items-center justify-between px-4 py-8"
    >
      {/* Top Brand Strip */}
      <div className="flex w-full max-w-3xl items-center justify-between gap-3 rounded-2xl border border-[#2A2229] bg-[#0B0A0F]/90 px-5 py-3">
        <img src="/brand/iqac.jpg" alt="IQAC" className="h-9 w-9 rounded-full object-contain scale-[1.35] select-none" />
        <BietEmblem className="h-9 w-auto select-none" />
        <VyomaLogo className="h-10 w-auto select-none" />
        <UnicsLogo className="h-9 w-auto select-none" />
        <img src="/brand/iic.jpg" alt="IIC" className="h-8 w-auto rounded-md object-contain select-none" />
      </div>

      {/* Main Interactive Card */}
      <div className="my-8 w-full max-w-lg rounded-3xl border border-[#2A2229] bg-[#0B0A0F]/95 p-8 text-center shadow-2xl space-y-5">
        <div className="flex justify-center">
          <VyomaLogo className="h-16 w-auto select-none" />
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-500/40 bg-amber-950/30 px-3.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-300">
          <span className="h-2 w-2 rounded-full bg-amber-400 animate-ping" />
          Scheduled Maintenance
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#F4E9E4]">
          INCEPTA is Under Maintenance
        </h1>
        <p className="text-sm text-[#B89AA2] leading-relaxed">
          {statusMsg}
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={checking}
            onClick={checkStatus}
            className="rounded-xl bg-[#E8C4B0] px-5 py-2.5 font-mono text-xs font-bold uppercase text-[#07070A] transition hover:bg-[#F2D9A6] active:scale-95 disabled:opacity-60"
          >
            {checking ? 'Checking...' : 'Check Status'}
          </button>
        </div>
      </div>

      <p className="font-mono text-[11px] uppercase tracking-widest text-[#B89AA2]/70">
        BIET Davangere &bull; Team Vyoma &bull; UniCS Forum
      </p>
    </div>
  );
}

export function _DisabledApp() {
  const [effectsEnabled] = useState(false);
  const toggleEffects = () => {};
  return (
    <CampusProvider>
      <BrowserRouter>
        <ScrollToTop />
        <AppShell
          effectsEnabled={effectsEnabled}
          onToggleEffects={toggleEffects}
        />
        <Analytics />
        <SpeedInsights />
      </BrowserRouter>
    </CampusProvider>
  );
}
