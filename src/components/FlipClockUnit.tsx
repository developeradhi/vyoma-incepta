import { AnimatePresence, motion } from 'framer-motion';

export function FlipClockUnit({ value, label }: { value: string; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span
        className="relative inline-flex h-7 min-w-[1.75rem] items-center justify-center overflow-hidden rounded-[4px] border border-[#141413]/30 bg-[#141413] px-1.5 font-mono text-xs font-bold tabular-nums text-[#FAF8F5] shadow-inner"
        style={{ perspective: '260px' }}
      >
        {/* Cylindrical drum shading (darker top/bottom edges, lit center) */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-black/45 via-transparent to-black/45"
        />

        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            initial={{ rotateX: -75, y: 11, opacity: 0.25 }}
            animate={{ rotateX: 0, y: 0, opacity: 1 }}
            exit={{ rotateX: 75, y: -11, opacity: 0.15 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            style={{
              transformOrigin: 'center center -12px',
              transformStyle: 'preserve-3d',
            }}
            className="relative z-0 inline-block"
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </span>
      {label && (
        <span className="font-mono text-xs font-bold uppercase text-[#141413]">
          {label}
        </span>
      )}
    </span>
  );
}
