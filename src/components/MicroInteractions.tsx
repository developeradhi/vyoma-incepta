import React, { useRef, useState } from 'react';

/** 1. Search Expand */
export function SearchExpand({
  value,
  onChange,
  placeholder = 'Search...',
  className = '',
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
      className={`mi-search-expand w-36 focus:w-64 rounded-full border border-[#2A2229] bg-[#101015] px-4 py-1.5 text-xs text-[#F4E9E4] outline-none focus:border-[#E8C4B0] transition-[width,border-color] duration-300 ease-out ${className}`}
    />
  );
}

/** 2. Skeleton Handoff */
export function SkeletonHandoff({
  loading,
  skeleton,
  children,
}: {
  loading: boolean;
  skeleton: React.ReactNode;
  children: React.ReactNode;
}) {
  if (loading) return <div className="animate-pulse">{skeleton}</div>;
  return <div className="mi-fade-in">{children}</div>;
}

/** 3. Tab Pill Glide */
export function TabPillGlide<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: ReadonlyArray<{ id: T; label: string }>;
  active: T;
  onChange: (id: T) => void;
}) {
  const idx = Math.max(0, tabs.findIndex((t) => t.id === active));
  return (
    <div
      role="tablist"
      className="relative inline-grid rounded-full border border-[#2A2229] bg-[#101015] p-1"
      style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full bg-[#E8C4B0] transition-transform duration-300 ease-out"
        style={{
          width: `calc((100% - 0.5rem) / ${tabs.length})`,
          transform: `translateX(${idx * 100}%)`,
        }}
      />
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={t.id === active}
          onClick={() => onChange(t.id)}
          className={`relative z-10 px-4 py-1.5 text-xs font-semibold transition-colors ${
            t.id === active ? 'text-[#07070A]' : 'text-[#B89AA2] hover:text-[#F4E9E4]'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** 4. Toggle Squash */
export function ToggleSquash({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`mi-toggle-squash relative inline-flex h-6 w-11 items-center rounded-full border transition-colors ${
        checked ? 'border-[#E8C4B0] bg-[#E8C4B0]' : 'border-[#2A2229] bg-[#101015]'
      }`}
    >
      <span
        className={`h-4 w-4 rounded-full transition-transform duration-200 ease-out ${
          checked ? 'translate-x-6 bg-[#07070A]' : 'translate-x-1 bg-[#B89AA2]'
        }`}
      />
    </button>
  );
}

/** 5. Origin-Aware Menu */
export function OriginMenu({
  open,
  origin = 'top right',
  children,
}: {
  open: boolean;
  origin?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      style={{ transformOrigin: origin }}
      className="mi-origin-menu rounded-xl border border-[#2A2229] bg-[#101015] p-2 shadow-xl"
    >
      {children}
    </div>
  );
}

/** 6. Magnetic Button */
export function MagneticButton({
  children,
  onClick,
  className = '',
  strength = 0.18,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      onMouseMove={(e) => {
        const rect = ref.current?.getBoundingClientRect();
        if (!rect) return;
        setOffset({
          x: (e.clientX - (rect.left + rect.width / 2)) * strength,
          y: (e.clientY - (rect.top + rect.height / 2)) * strength,
        });
      }}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}
      className={`mi-magnetic transition-transform duration-150 ease-out ${className}`}
    >
      {children}
    </button>
  );
}

/** 7. Button to Progress */
export function ProgressButton({
  loading,
  label,
  loadingLabel = 'Working...',
  onClick,
  className = '',
}: {
  loading: boolean;
  label: string;
  loadingLabel?: string;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#E8C4B0] px-5 py-2 text-xs font-bold text-[#07070A] transition-all duration-200 disabled:opacity-75 ${className}`}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#07070A] border-t-transparent"
        />
      )}
      {loading ? loadingLabel : label}
    </button>
  );
}

/** 8. Velocity Tilt */
export function VelocityTilt({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  return (
    <div
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        setTilt({ rx: -py * 8, ry: px * 8 });
      }}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      style={{ transform: `perspective(800px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)` }}
      className={`mi-tilt transition-transform duration-150 ease-out ${className}`}
    >
      {children}
    </div>
  );
}

/** 9. Hold to Confirm */
export function HoldToConfirmButton({
  label,
  onConfirm,
  durationMs = 1200,
  className = '',
}: {
  label: string;
  onConfirm: () => void;
  durationMs?: number;
  className?: string;
}) {
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<number | null>(null);
  const start = () => {
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      setHolding(false);
      onConfirm();
    }, durationMs);
  };
  const cancel = () => {
    setHolding(false);
    if (timerRef.current) window.clearTimeout(timerRef.current);
  };
  return (
    <button
      type="button"
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      className={`relative overflow-hidden rounded-full border border-rose-500/50 px-5 py-2 text-xs font-bold text-rose-300 ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-rose-500/25 transition-all ease-linear"
        style={{ width: holding ? '100%' : '0%', transitionDuration: `${holding ? durationMs : 150}ms` }}
      />
      <span className="relative z-10">{label}</span>
    </button>
  );
}

/** 10. Liquid Hearts */
export function LiquidHeartButton({
  liked,
  onToggle,
}: {
  liked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={liked ? 'Unlike' : 'Like'}
      onClick={onToggle}
      className={`mi-heart inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#2A2229] bg-[#101015] text-sm transition-transform active:scale-90 ${
        liked ? 'mi-heart-active text-rose-400 border-rose-500/40' : 'text-[#B89AA2]'
      }`}
    >
      {liked ? '♥' : '♡'}
    </button>
  );
}
