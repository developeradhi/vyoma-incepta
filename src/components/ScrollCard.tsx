import React from 'react';

interface ScrollCardProps {
  accentColor: string;
  variant?: 'a' | 'b';
  children: React.ReactNode;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

function VerticalScrollEdge({
  side,
  accentColor,
}: {
  side: 'left' | 'right';
  accentColor: string;
}) {
  return (
    <div className="flex w-7 shrink-0 flex-col items-center self-stretch" aria-hidden="true">
      {/* Top rolled cap (fixed aspect, never stretches) */}
      <svg className="block h-6 w-7 shrink-0" viewBox="0 0 28 24" fill="none">
        <path
          d="M4,12 L4,24 L24,24 L24,12 Z"
          fill="#17141C"
        />
        <path d="M4,12 L4,24 M24,12 L24,24" stroke="#E8C4B0" strokeWidth="1.6" />
        <ellipse cx="14" cy="12" rx="10" ry="6.5" fill="#101016" stroke="#E8C4B0" strokeWidth="1.6" />
        <path
          d={
            side === 'left'
              ? 'M14,12 m-4,0 a4,2.6 0 1,0 8,0 a2,1.3 0 1,0 -4,0'
              : 'M14,12 m4,0 a4,2.6 0 1,1 -8,0 a2,1.3 0 1,1 4,0'
          }
          stroke={accentColor}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>

      {/* Middle cylinder shaft (stretches cleanly to any height) */}
      <div className="w-[22px] flex-1 border-x-[1.6px] border-[#E8C4B0] bg-[#17141C]" />

      {/* Bottom rounded end */}
      <svg className="block h-3.5 w-7 shrink-0" viewBox="0 0 28 14" fill="none">
        <path
          d="M4,0 L4,6 C4,11 24,11 24,6 L24,0 Z"
          fill="#17141C"
          stroke="#E8C4B0"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <line x1="5" y1="0" x2="23" y2="0" stroke="#17141C" strokeWidth="2.5" />
      </svg>
    </div>
  );
}

export function ScrollCard({
  accentColor,
  variant = 'a',
  children,
  onMouseEnter,
  onMouseLeave,
}: ScrollCardProps) {
  return (
    <div
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="relative flex min-h-[112px] w-full items-stretch transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div className="z-10 flex items-stretch">
        <VerticalScrollEdge side="left" accentColor={accentColor} />
      </div>

      {/* Parchment body always open */}
      <div className="-mx-3 relative my-2 flex flex-1 flex-col">
        {(() => {
          const topPath =
            variant === 'a'
              ? 'M0,10 Q35,2 70,8 T135,6 L142,12 L149,5 Q195,11 245,4 T310,8 L317,3 L324,9 Q362,3 400,10'
              : 'M0,9 Q30,13 68,5 L75,11 L82,4 Q145,10 205,3 T275,9 L282,4 L290,11 Q345,5 400,9';
          const bottomPath =
            variant === 'a'
              ? 'M0,6 Q40,13 85,7 T155,10 L162,4 L169,11 Q215,5 265,12 T335,7 L342,13 L349,6 Q375,11 400,6'
              : 'M0,7 Q50,4 95,11 L103,5 L110,12 Q175,6 235,12 T305,6 L312,11 L320,5 Q360,10 400,7';
          return (
            <>
              <svg
                className="pointer-events-none block h-4 w-full shrink-0"
                viewBox="0 0 400 16"
                preserveAspectRatio="none"
                fill="none"
                aria-hidden="true"
              >
                <path d={`${topPath} L400,16 L0,16 Z`} fill="#101016" />
                <path
                  d={topPath}
                  stroke="#E8C4B0"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              <div className="flex-1 bg-[#101016] px-6 py-2 text-[#F4E9E4]">{children}</div>

              <svg
                className="pointer-events-none block h-4 w-full shrink-0"
                viewBox="0 0 400 16"
                preserveAspectRatio="none"
                fill="none"
                aria-hidden="true"
              >
                <path d={`M0,0 ${bottomPath.replace(/^M/, 'L')} L400,0 Z`} fill="#101016" />
                <path
                  d={bottomPath}
                  stroke="#E8C4B0"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </>
          );
        })()}
      </div>

      <div className="z-10 flex items-stretch">
        <VerticalScrollEdge side="right" accentColor={accentColor} />
      </div>
    </div>
  );
}
