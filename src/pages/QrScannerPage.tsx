import { useEffect, useRef, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  CheckCircle,
  AlertTriangle,
  XCircle,
  RefreshCw,
  QrCode,
  ShieldCheck,
  Upload,
  Volume2,
  VolumeX,
  FlipHorizontal,
  Clock,
} from 'lucide-react';
import { useCampus } from '../store/CampusContext';
import type { EventItem, Ticket } from '../types';
import { BietEmblem, VyomaLogo } from '../components/BrandLogos';

function toIstDayNumber(isoOrDate: Date | string): number {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return 0;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  const [y, m, day] = parts.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, day) / 86_400_000);
}

function getFestDayForNow(startIso?: string): 1 | 2 | 3 {
  if (!startIso) return 1;
  const diff = toIstDayNumber(new Date()) - toIstDayNumber(startIso);
  if (diff <= 0) return 1;
  if (diff === 1) return 2;
  return 3;
}

function isCheckedInForDay(t: Ticket, day: 1 | 2 | 3): boolean {
  if (day === 2) return Boolean(t.day2CheckedIn);
  if (day === 3) return Boolean(t.day3CheckedIn);
  return Boolean(t.day1CheckedIn || t.checkedIn);
}

export function QrScannerPage() {
  const {
    currentUser,
    events,
    tickets,
    checkInTicket,
    verifyTicketCode,
    refreshBootstrap,
  } = useCampus();

  const isStaffPlus =
    currentUser &&
    ['volunteer', 'supervisor', 'organizer', 'admin', 'superadmin'].includes(currentUser.role);
  const isVolunteerOnly = currentUser?.role === 'volunteer';

  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const activeStartIso =
    (selectedEventId !== 'all'
      ? events.find((e) => e.id === selectedEventId)?.startIso
      : events[0]?.startIso) || events[0]?.startIso;
  const currentFestDay = getFestDayForNow(activeStartIso);
  const [selectedCheckInDay, setCheckInDay] = useState<1 | 2 | 3>(() =>
    getFestDayForNow(events[0]?.startIso)
  );
  const checkInDay: 1 | 2 | 3 =
    selectedCheckInDay < currentFestDay ? currentFestDay : selectedCheckInDay;
  const [manualCode, setManualCode] = useState('');
  const [cameraActive, setCameraActive] = useState(true);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Scanned verification state
  const [scannedTicket, setScannedTicket] = useState<Ticket | null>(null);
  const [scannedParticipant, setScannedParticipant] = useState<{
    participantCode: string;
    name: string;
    email?: string;
  } | null>(null);
  const [matchedEvent, setMatchedEvent] = useState<EventItem | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [alreadyCheckedInInfo, setAlreadyCheckedInInfo] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSyncingLive, setIsSyncingLive] = useState(false);
  const [presentMembers, setPresentMembers] = useState<string[]>([]);

  // Camera video and canvas refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScannedCodeRef = useRef<string | null>(null);
  const scanCooloffRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Play synthesized audio chime on scan
  const playBeep = (success = true) => {
    if (!soundEnabled) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new Ctx();
      }
      const audioCtx = audioCtxRef.current;
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      if (success) {
        osc.frequency.setValueAtTime(659.25, audioCtx.currentTime); // E5
        osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.08); // A5
        gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.25);
      } else {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.3);
      }
    } catch {
      // AudioContext blocked
    }
  };

  // Start camera stream
  const startCamera = async () => {
    stopCamera();
    setCameraError(null);
    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      if (track && 'applyConstraints' in track) {
        try {
          await track.applyConstraints({
            advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
          });
        } catch {
          // Focus constraint not supported on this camera/browser
        }
      }
      if (videoRef.current) {
        const video = videoRef.current;
        video.srcObject = stream;
        video.muted = true;
        video.setAttribute('playsinline', 'true');
        video.setAttribute('webkit-playsinline', 'true');
        video.setAttribute('autoplay', 'true');
        await new Promise<void>((resolve) => {
          if (video.readyState >= 1) {
            resolve();
            return;
          }
          const onMeta = () => {
            video.removeEventListener('loadedmetadata', onMeta);
            resolve();
          };
          video.addEventListener('loadedmetadata', onMeta);
          setTimeout(resolve, 1500);
        });
        await video.play().catch(() => {});
      }
    } catch (err) {
      console.warn('Camera stream error:', err);
      setCameraError('Camera access unavailable or blocked. You can upload pass images or type ticket codes manually below.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    if (cameraActive) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [cameraActive, facingMode]);

  // Handle scanned/typed code (instant 0ms local lookup + background server sync)
  const handleProcessCode = useCallback(async (rawCode: string) => {
    setVerificationError(null);
    setAlreadyCheckedInInfo(null);

    // Extract ticket code & optional participant info from JSON payload or direct string
    let parsedCode = rawCode.trim();
    let pInfo: { participantCode: string; name: string; email?: string } | null = null;
    if (parsedCode.startsWith('{')) {
      try {
        const parsed = JSON.parse(parsedCode);
        const base = String(parsed.code || parsed.teamId || '').trim();
        if (base) parsedCode = base;
        if (parsed.participantCode || parsed.name) {
          pInfo = {
            participantCode: String(parsed.participantCode || base),
            name: String(parsed.name || ''),
            email: parsed.email ? String(parsed.email) : undefined,
          };
        }
      } catch {}
    } else {
      const suffixMatch = parsedCode.match(/^([A-Z0-9-]+)-P(\d+)$/i);
      if (suffixMatch) {
        parsedCode = suffixMatch[1].toUpperCase();
        pInfo = { participantCode: rawCode.trim().toUpperCase(), name: '' };
      }
    }

    const applyTicketResult = (tkt: Ticket, ev: EventItem | null) => {
      setScannedTicket(tkt);
      setMatchedEvent(ev);
      if (pInfo) {
        const idxMatch = pInfo.participantCode.match(/-P(\d+)$/i);
        const idx = idxMatch ? Math.max(0, Number(idxMatch[1]) - 1) : 0;
        const resolvedName = pInfo.name || tkt.members?.[idx] || tkt.userName;
        const resolvedEmail = pInfo.email || tkt.memberEmails?.[idx] || tkt.userEmail;
        setScannedParticipant({
          participantCode: pInfo.participantCode,
          name: resolvedName,
          email: resolvedEmail,
        });
        setPresentMembers(resolvedName ? [resolvedName] : tkt.members || []);
      } else {
        setScannedParticipant(null);
        setPresentMembers(tkt.members || []);
      }

      const dayMembersKey =
        checkInDay === 2
          ? 'day2PresentMembers'
          : checkInDay === 3
          ? 'day3PresentMembers'
          : 'day1PresentMembers';
      const existingPresent =
        ((tkt as unknown as Record<string, string[] | undefined>)[dayMembersKey]) ||
        [];
      const resolvedTargetName = pInfo
        ? pInfo.name || tkt.members?.[Number(pInfo.participantCode.match(/-P(\d+)$/i)?.[1] || 1) - 1]
        : null;
      const alreadyCheckedIn =
        isCheckedInForDay(tkt, checkInDay) &&
        (!resolvedTargetName || existingPresent.includes(resolvedTargetName));

      if (alreadyCheckedIn) {
        const atKey =
          checkInDay === 2
            ? tkt.day2CheckedInAt
            : checkInDay === 3
            ? tkt.day3CheckedInAt
            : tkt.day1CheckedInAt || tkt.checkedInAt;
        const byKey =
          checkInDay === 2
            ? tkt.day2CheckedInBy
            : checkInDay === 3
            ? tkt.day3CheckedInBy
            : tkt.day1CheckedInBy || tkt.checkedInBy;
        playBeep(false);
        setAlreadyCheckedInInfo(
          `ALREADY CHECKED IN FOR DAY ${checkInDay} at ${atKey ? new Date(atKey).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'earlier'} by ${byKey || 'Staff'}`
        );
      } else if (tkt.status !== 'confirmed') {
        playBeep(false);
        setVerificationError(`Cannot admit: Pass is ${tkt.status.toUpperCase()} (Payment not approved)`);
      } else {
        playBeep(true);
      }
    };

    const upper = parsedCode.toUpperCase();
    const localMatch = tickets.find(
      (t) => t.code.toUpperCase() === upper || t.id === parsedCode
    );
    if (localMatch) {
      const localEv = events.find((e) => e.id === localMatch.eventId) || null;
      applyTicketResult(localMatch, localEv);
      // Background sync with server in case status/check-in changed on another device
      verifyTicketCode(parsedCode).then((res) => {
        if (res.ticket) {
          const statusChanged = res.ticket.status !== localMatch.status;
          const checkInChanged =
            isCheckedInForDay(res.ticket, checkInDay) !== isCheckedInForDay(localMatch, checkInDay);
          if (statusChanged || checkInChanged) {
            setVerificationError(null);
            setAlreadyCheckedInInfo(null);
            applyTicketResult(res.ticket, res.event || localEv);
          } else {
            setScannedTicket(res.ticket);
            if (res.event) setMatchedEvent(res.event);
          }
        }
      });
      return;
    }

    setIsProcessing(true);
    const res = await verifyTicketCode(parsedCode);
    setIsProcessing(false);

    if (res.error || !res.ticket) {
      playBeep(false);
      setVerificationError(res.error || 'Ticket not found.');
      setScannedTicket(null);
      setMatchedEvent(null);
      return;
    }

    applyTicketResult(res.ticket, res.event || null);
  }, [verifyTicketCode, checkInDay, tickets, events]);

  // High-speed QR Scanning Loop: native hardware BarcodeDetector first, fast 320px cropped jsQR fallback
  useEffect(() => {
    if (!cameraActive) return;

    type NativeBarcodeDetector = {
      detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
    };
    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => NativeBarcodeDetector;
      }
    ).BarcodeDetector;

    let nativeDetector: NativeBarcodeDetector | null = null;
    if (BarcodeDetectorCtor) {
      try {
        nativeDetector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      } catch {
        nativeDetector = null;
      }
    }

    let cancelled = false;
    let busyDetecting = false;
    let frameCount = 0;
    let lastTick = 0;
    let rafId = 0;

    const triggerFound = (raw: string) => {
      if (!raw || raw === lastScannedCodeRef.current) return;
      lastScannedCodeRef.current = raw;
      scanCooloffRef.current = true;
      handleProcessCode(raw);
      setTimeout(() => {
        scanCooloffRef.current = false;
        lastScannedCodeRef.current = null;
      }, 1200);
    };

    const tick = async (now: number) => {
      if (cancelled) return;
      rafId = requestAnimationFrame(tick);

      if (busyDetecting || scanCooloffRef.current) return;
      if (now - lastTick < 50) return; // ~20 scans/sec cap
      const video = videoRef.current;
      if (!video || video.readyState < video.HAVE_CURRENT_DATA || !video.videoWidth) return;

      lastTick = now;
      busyDetecting = true;
      try {
        // 1. Hardware-accelerated native BarcodeDetector (~2-5ms)
        if (nativeDetector) {
          const barcodes = await nativeDetector.detect(video);
          const hit = barcodes.find((b) => b.rawValue)?.rawValue;
          if (hit) {
            triggerFound(hit);
            return;
          }
        }

        // 2. Fast center-cropped & downscaled jsQR fallback (320x320 = ~10ms on mobile)
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d', { willReadFrequently: true });
        if (!canvas || !ctx) return;

        const vw = video.videoWidth;
        const vh = video.videoHeight;
        frameCount += 1;

        if (frameCount % 4 !== 0) {
          // Center reticle crop (72% of min side) -> 320x320
          const side = Math.floor(Math.min(vw, vh) * 0.72);
          const sx = Math.floor((vw - side) / 2);
          const sy = Math.floor((vh - side) / 2);
          canvas.width = 320;
          canvas.height = 320;
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(video, sx, sy, side, side, 0, 0, 320, 320);
        } else {
          // Every 4th scan: full-frame downscaled to 400px wide for off-center QRs
          const targetW = 400;
          const targetH = Math.max(1, Math.round((vh / vw) * targetW));
          canvas.width = targetW;
          canvas.height = targetH;
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(video, 0, 0, targetW, targetH);
        }

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });
        if (code?.data) {
          triggerFound(code.data);
        }
      } catch {
        // Ignore transient video frame errors
      } finally {
        busyDetecting = false;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [cameraActive, handleProcessCode]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim()) {
      handleProcessCode(manualCode.trim());
    }
  };

  // Check In / Admit Action
  const handleAdmit = async () => {
    if (!scannedTicket) return;
    setIsProcessing(true);
    const res = await checkInTicket(
      scannedParticipant?.participantCode || scannedTicket.code,
      { day: checkInDay, presentMembers }
    );
    setIsProcessing(false);

    if (res.ok && res.ticket) {
      setScannedTicket(res.ticket);
      setAlreadyCheckedInInfo(null);
      playBeep(true);
      refreshBootstrap();
    } else if (res.alreadyCheckedIn) {
      setAlreadyCheckedInInfo(res.error || 'Already checked in');
      playBeep(false);
    } else {
      setVerificationError(res.error || 'Failed to admit ticket');
      playBeep(false);
    }
  };

  // Image Upload Scan
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imgData.data, imgData.width, imgData.height);
        if (code && code.data) {
          handleProcessCode(code.data);
        } else {
          setVerificationError('No QR code detected in the uploaded image.');
          playBeep(false);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Permission Guard
  if (!isStaffPlus) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-[#2A2229] bg-[#101016] p-10 shadow-xl">
          <div className="mb-4 flex items-center justify-center gap-3">
            <VyomaLogo className="h-10 w-auto" />
            <BietEmblem className="h-8 w-auto" />
          </div>
          <QrCode className="mx-auto h-12 w-12 text-[#E8C4B0] mb-3" />
          <h1 className="font-serif text-2xl font-bold text-[#F4E9E4]">
            Scanner Staff Access Required
          </h1>
          <p className="mt-2 text-xs text-[#B89AA2] leading-relaxed">
            This QR check-in terminal is restricted to appointed <strong className="text-[#F4E9E4]">Room Supervisors</strong>, <strong className="text-[#F4E9E4]">Volunteers</strong>, <strong className="text-[#F4E9E4]">Organizers</strong>, and <strong className="text-[#F4E9E4]">Administrators</strong>.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/login"
              className="rounded-lg bg-[#E8C4B0] px-6 py-2.5 text-xs font-semibold text-[#07070A] hover:bg-[#F2D9A6]"
            >
              Sign In with Staff Account
            </Link>
            <Link
              to="/"
              className="rounded-lg border border-[#2A2229] bg-[#07070A] px-5 py-2.5 text-xs font-semibold text-[#F4E9E4] hover:border-[#E8C4B0]"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Calculate Check-in Metrics
  const activeTickets = selectedEventId === 'all'
    ? tickets
    : tickets.filter((t) => t.eventId === selectedEventId);

  const checkedInCount = activeTickets.filter((t) => isCheckedInForDay(t, checkInDay)).length;
  const confirmedCount = activeTickets.filter((t) => t.status === 'confirmed').length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 animate-fade-up space-y-6">
      {/* Top Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#2A2229] pb-5">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <VyomaLogo className="h-9 w-auto" />
            <BietEmblem className="h-7 w-auto" />
          </div>
          <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#E8C4B0]">
            <ShieldCheck className="h-4 w-4" /> INCEPTA Check-in Terminal &bull; {currentUser.role}
          </div>
          <h1 className="mt-1 font-serif text-3xl font-bold text-[#F4E9E4] sm:text-4xl">
            Pass Scanner &amp; Entry Desk
          </h1>
          <p className="mt-1 text-xs text-[#B89AA2]">
            Point your camera at participant QR entry passes or type ticket codes to verify payment and record attendance.
          </p>
        </div>

        {/* Event Filter & 3-Day Check-In Selector */}
        <div className="flex flex-wrap items-center gap-3">
          {isVolunteerOnly ? (
            <div className="rounded-lg border border-[#2A2229] bg-[#101015] px-3 py-1.5 font-mono text-xs font-bold text-[#E8C4B0]">
              Day {checkInDay} Check-In
            </div>
          ) : (
            <div className="flex rounded-lg border border-[#2A2229] bg-[#101015] p-1 font-mono text-xs">
              {([1, 2, 3] as const).map((d) => {
                const dayEnded = d < currentFestDay;
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={dayEnded}
                    onClick={() => {
                      if (!dayEnded) setCheckInDay(d);
                    }}
                    title={dayEnded ? `Day ${d} has ended and is blocked for scanning` : `Scan for Day ${d}`}
                    className={`rounded-md px-2.5 py-1 font-bold transition-colors ${
                      dayEnded
                        ? 'text-[#6B6861] line-through opacity-45 cursor-not-allowed'
                        : checkInDay === d
                        ? 'bg-[#E8C4B0] text-[#07070A]'
                        : 'text-[#B89AA2] hover:text-[#F4E9E4]'
                    }`}
                  >
                    Day {d}{dayEnded ? ' (Ended)' : ''}
                  </button>
                );
              })}
            </div>
          )}

          <div className="rounded-xl border border-[#E4E0D8] bg-white px-4 py-2 font-mono text-xs shadow-xs">
            <span className="text-[#6B6861]">Admitted: </span>
            <span className="text-base font-bold text-emerald-700">{checkedInCount}</span>
            <span className="text-[#A09D94]"> / {confirmedCount}</span>
          </div>

          <select
            value={selectedEventId}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="rounded-lg border-2 border-[#141413] bg-white px-3 py-2 text-xs font-semibold focus:outline-none"
          >
            <option value="all">All Campus Events</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Scanner Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Live Camera Viewfinder */}
        <div className="lg:col-span-7 space-y-4">
          <div className="relative overflow-hidden rounded-2xl border-2 border-[#141413] bg-[#141413] shadow-md aspect-4/3 sm:aspect-16/10 flex items-center justify-center">
            {cameraActive && !cameraError ? (
              <>
                <video
                  ref={videoRef}
                  className="h-full w-full object-cover"
                  playsInline
                  muted
                />
                <canvas ref={canvasRef} className="hidden" />

                {/* Reticle / Viewfinder Overlay */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="relative h-56 w-56 sm:h-64 sm:w-64 rounded-2xl border-2 border-white/60 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
                    {/* Glowing corners */}
                    <div className="absolute -top-1 -left-1 h-6 w-6 border-t-4 border-l-4 border-[#D94E28] rounded-tl-lg" />
                    <div className="absolute -top-1 -right-1 h-6 w-6 border-t-4 border-r-4 border-[#D94E28] rounded-tr-lg" />
                    <div className="absolute -bottom-1 -left-1 h-6 w-6 border-b-4 border-l-4 border-[#D94E28] rounded-bl-lg" />
                    <div className="absolute -bottom-1 -right-1 h-6 w-6 border-b-4 border-r-4 border-[#D94E28] rounded-br-lg" />

                    {/* Animated Scanning Laser */}
                    <div className="h-0.5 w-full bg-gradient-to-r from-transparent via-[#D94E28] to-transparent shadow-[0_0_8px_#D94E28] animate-[scanner_2s_ease-in-out_infinite]" />
                  </div>
                </div>

                {/* Floating Viewfinder Controls */}
                <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white/90">
                  <button
                    type="button"
                    onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                    className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold backdrop-blur-xs hover:bg-black/80"
                  >
                    <FlipHorizontal className="h-3.5 w-3.5" /> Flip Cam
                  </button>

                  <button
                    type="button"
                    onClick={() => setSoundEnabled((s) => !s)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold backdrop-blur-xs hover:bg-black/80"
                  >
                    {soundEnabled ? (
                      <>
                        <Volume2 className="h-3.5 w-3.5 text-emerald-400" /> Sound ON
                      </>
                    ) : (
                      <>
                        <VolumeX className="h-3.5 w-3.5" /> Muted
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setCameraActive(false)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold backdrop-blur-xs hover:bg-black/80"
                  >
                    <CameraOff className="h-3.5 w-3.5" /> Pause
                  </button>
                </div>
              </>
            ) : (
              <div className="p-8 text-center text-white space-y-3">
                <CameraOff className="mx-auto h-12 w-12 text-[#6B6861]" />
                <p className="text-xs text-[#E4E0D8] max-w-sm">
                  {cameraError || 'Camera is currently paused.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setCameraError(null);
                    setCameraActive(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#D94E28] px-4 py-2 text-xs font-bold uppercase text-white hover:bg-[#bf4321]"
                >
                  <Camera className="h-4 w-4" /> Start Camera
                </button>
              </div>
            )}
          </div>

          {/* Quick Fallback Options: File Upload & Manual Typing */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Upload File */}
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#141413] bg-white p-3.5 text-xs font-semibold text-[#141413] hover:bg-[#FAF8F5] transition-colors">
              <Upload className="h-4 w-4 text-[#D94E28]" />
              <span>Scan QR from Image File</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </label>

            {/* Manual Code Form */}
            <form onSubmit={handleManualSubmit} className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                placeholder="Code (e.g. BIET-26-4091)"
                className="w-full rounded-lg border border-[#E4E0D8] bg-white px-3 py-2 font-mono text-xs text-[#141413] uppercase focus:border-[#141413] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!manualCode.trim()}
                className="shrink-0 rounded-lg bg-[#141413] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#D94E28] disabled:opacity-40"
              >
                Verify
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Scan Result & Ticket Inspection Card */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl border-2 border-[#141413] bg-white p-6 shadow-sm min-h-[360px] flex flex-col justify-between">
            {isProcessing ? (
              <div className="my-auto py-12 text-center text-[#6B6861]">
                <RefreshCw className="mx-auto h-8 w-8 animate-spin text-[#D94E28] mb-2" />
                <div className="font-mono text-xs font-semibold uppercase">Verifying Ticket...</div>
              </div>
            ) : scannedTicket ? (
              <div className="space-y-4">
                {/* Result Status Banner */}
                {alreadyCheckedInInfo ? (
                  <div className="rounded-xl border-2 border-red-500 bg-red-50 p-4">
                    <div className="flex items-center gap-2 font-bold text-red-800 text-sm">
                      <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />
                      ALREADY CHECKED IN
                    </div>
                    <p className="mt-1 font-mono text-xs text-red-700">
                      {alreadyCheckedInInfo}
                    </p>
                  </div>
                ) : scannedTicket.status === 'confirmed' ? (
                  <div className="rounded-xl border-2 border-emerald-500 bg-emerald-50 p-4">
                    <div className="flex items-center gap-2 font-bold text-emerald-800 text-sm">
                      <CheckCircle className="h-5 w-5 text-emerald-600 shrink-0" />
                      CONFIRMED &bull; READY TO ADMIT
                    </div>
                    <p className="mt-0.5 text-xs text-emerald-700">
                      Valid festival pass. Payment verified by coordinator.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-xl border-2 border-amber-400 bg-amber-50 p-4">
                    <div className="flex items-center gap-2 font-bold text-amber-900 text-sm">
                      <Clock className="h-5 w-5 text-amber-700 shrink-0" />
                      REGISTRATION PENDING (₹ PAYABLE)
                    </div>
                    <p className="mt-0.5 text-xs text-amber-800">
                      Payment not verified yet. Participant must complete UPI verification before entry.
                    </p>
                  </div>
                )}

                {/* Match College ID Banner + Large Result Display */}
                <div className="rounded-xl border-2 border-[#E8C4B0] bg-[#07070A] p-4 text-[#F4E9E4]">
                  <div className="flex items-center justify-between gap-2 border-b border-[#2A2229] pb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#F2D9A6]">
                    <span>&#9888; Match College ID &bull; Day {checkInDay} Check-In</span>
                    <span>{scannedTicket.assignedRoom || 'Unassigned Room'}</span>
                  </div>
                  <div className="mt-2.5 font-serif text-2xl font-bold text-[#F4E9E4]">
                    {scannedParticipant?.name || scannedTicket.userName}
                  </div>
                  <div className="mt-0.5 font-mono text-xs text-[#E8C4B0]">
                    Team: {scannedTicket.teamName} &bull; {scannedParticipant?.participantCode || scannedTicket.code}
                  </div>
                  {scannedParticipant?.email && (
                    <div className="mt-0.5 font-mono text-[11px] text-[#B89AA2]">
                      {scannedParticipant.email}
                    </div>
                  )}
                </div>

                {/* Ticket Details */}
                <div className="rounded-xl border border-[#E4E0D8] bg-[#FAF8F5] p-4 space-y-2.5 font-mono text-xs">
                  <div className="flex justify-between items-center border-b border-[#E4E0D8] pb-2">
                    <span className="text-[#6B6861]">Pass ID:</span>
                    <span className="text-sm font-bold text-[#141413]">
                      {scannedParticipant?.participantCode || scannedTicket.code}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-[#6B6861]">Event:</span>
                    <span className="font-semibold text-[#141413] text-right">{scannedTicket.eventTitle}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-[#6B6861]">Team Name:</span>
                    <span className="font-bold text-[#D94E28]">{scannedTicket.teamName}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-[#6B6861]">Registrant:</span>
                    <span className="text-[#141413]">{scannedTicket.userName} ({scannedTicket.visitorType})</span>
                  </div>

                  {scannedTicket.members && scannedTicket.members.length > 0 && (
                    <div className="border-t border-[#E4E0D8] pt-2">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[#6B6861] font-semibold">
                          Mark Member Attendance ({presentMembers.length} / {scannedTicket.members.length} Present):
                        </span>
                        <div className="flex gap-2 text-[10px]">
                          <button
                            type="button"
                            onClick={() => setPresentMembers(scannedTicket.members)}
                            className="underline text-[#141413] font-semibold"
                          >
                            All
                          </button>
                          <button
                            type="button"
                            onClick={() => setPresentMembers([])}
                            className="underline text-[#6B6861]"
                          >
                            None
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {scannedTicket.members.map((m, idx) => {
                          const checked = presentMembers.includes(m);
                          return (
                            <label
                              key={`${m}-${idx}`}
                              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer transition-colors ${
                                checked
                                  ? 'border-[#15803D] bg-[#ECFDF5] text-[#065F46]'
                                  : 'border-[#E4E0D8] bg-white text-[#52504A]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setPresentMembers((prev) => (prev.includes(m) ? prev : [...prev, m]));
                                  } else {
                                    setPresentMembers((prev) => prev.filter((item) => item !== m));
                                  }
                                }}
                                className="h-3.5 w-3.5 accent-[#15803D]"
                              />
                              <span className="font-mono font-bold text-[10px]">P{idx + 1}</span>
                              <span className="truncate">{m}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {matchedEvent && (
                    <div className="flex justify-between border-t border-[#E4E0D8] pt-2">
                      <span className="text-[#6B6861]">Venue:</span>
                      <span className="font-semibold text-[#141413]">{matchedEvent.venueName}</span>
                    </div>
                  )}
                </div>

                {/* Admit Action Button */}
                <div>
                  {isCheckedInForDay(scannedTicket, checkInDay) ? (
                    <div className="w-full rounded-lg bg-emerald-100 py-3 text-center font-mono text-xs font-bold text-emerald-800">
                      ✓ Day {checkInDay} Checked In &bull; Welcome!
                    </div>
                  ) : scannedTicket.status === 'confirmed' ? (
                    <button
                      type="button"
                      onClick={handleAdmit}
                      disabled={isProcessing}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-emerald-800 disabled:opacity-50 transition-colors shadow-sm"
                    >
                      <CheckCircle className="h-4 w-4" />
                      Admit Attendee / Day {checkInDay} Check In
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-lg bg-gray-200 py-3 text-xs font-bold uppercase text-gray-500 cursor-not-allowed"
                    >
                      Entry Denied &bull; Payment Required
                    </button>
                  )}
                </div>
              </div>
            ) : verificationError ? (
              <div className="my-auto py-8 text-center space-y-3">
                <XCircle className="mx-auto h-12 w-12 text-red-500" />
                <h3 className="font-serif text-xl font-bold text-[#141413]">
                  Invalid Ticket Code
                </h3>
                <p className="text-xs text-red-700 max-w-sm mx-auto">
                  {verificationError}
                </p>
                <button
                  type="button"
                  onClick={() => setVerificationError(null)}
                  className="inline-block text-xs font-semibold text-[#141413] underline"
                >
                  Clear &amp; Try Again
                </button>
              </div>
            ) : (
              <div className="my-auto py-12 text-center text-[#6B6861] space-y-2">
                <QrCode className="mx-auto h-12 w-12 text-[#A09D94]" />
                <h3 className="font-serif text-lg font-bold text-[#141413]">
                  Ready to Scan Passes
                </h3>
                <p className="text-xs text-[#6B6861] max-w-xs mx-auto">
                  Hold a participant's mobile phone or printed ticket QR code inside the camera viewfinder to instantly verify.
                </p>
              </div>
            )}

            {/* Terminal Footer info */}
            <div className="pt-4 border-t border-[#E4E0D8] flex items-center justify-between font-mono text-[11px] text-[#6B6861]">
              <span>Scanner Operator: <strong>{currentUser.name}</strong></span>
              <button
                type="button"
                onClick={() => {
                  setScannedTicket(null);
                  setVerificationError(null);
                  setAlreadyCheckedInInfo(null);
                  setManualCode('');
                }}
                className="underline hover:text-[#141413]"
              >
                Reset Scanner
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Check-Ins Drawer */}
      <section className="rounded-2xl border border-[#E4E0D8] bg-white p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E0D8] pb-3">
          <div className="flex items-center gap-2 font-serif text-lg font-bold text-[#141413]">
            <Clock className="h-4 w-4 text-[#D94E28]" />
            Recent Check-Ins ({activeTickets.filter((t) => isCheckedInForDay(t, checkInDay)).length})
          </div>
          <button
            type="button"
            disabled={isSyncingLive}
            onClick={async () => {
              if (isSyncingLive) return;
              setIsSyncingLive(true);
              try {
                await Promise.all([
                  refreshBootstrap(),
                  new Promise((r) => setTimeout(r, 350)),
                ]);
              } finally {
                setIsSyncingLive(false);
              }
            }}
            className="inline-flex items-center gap-1 font-mono text-xs text-[#6B6861] hover:text-[#141413] disabled:opacity-70"
          >
            <RefreshCw className={`h-3 w-3 ${isSyncingLive ? 'animate-spin' : ''}`} />{' '}
            {isSyncingLive ? 'Syncing...' : 'Sync Live'}
          </button>
        </div>

        {activeTickets.filter((t) => isCheckedInForDay(t, checkInDay)).length === 0 ? (
          <p className="text-xs text-[#6B6861] py-4 text-center">
            No attendees checked in yet today. Scanned passes will be listed here.
          </p>
        ) : (
          <div className="divide-y divide-[#E4E0D8]">
            {activeTickets
              .filter((t) => isCheckedInForDay(t, checkInDay))
              .slice(0, 10)
              .map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between py-2.5 text-xs font-mono"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-emerald-700">{t.code}</span>
                    <span className="font-sans font-semibold text-[#141413]">{t.teamName}</span>
                    <span className="text-[#6B6861]">({t.userName})</span>
                  </div>

                  <div className="flex items-center gap-3 text-[#6B6861]">
                    <span>{t.checkedInAt ? new Date(t.checkedInAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Admitted'}</span>
                    <span className="rounded bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold uppercase">
                      Checked In
                    </span>
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>
    </div>
  );
}
