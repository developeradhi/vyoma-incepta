import { useCampus } from '../store/CampusContext';

export function ToastContainer() {
  const { toasts } = useCampus();

  return (
    <div className="pointer-events-none fixed bottom-20 right-4 z-50 flex max-w-sm flex-col gap-2 md:bottom-5">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          aria-live="polite"
          className="pointer-events-auto rounded-xl border border-[#E8C4B0]/60 bg-[#101015] px-4 py-3 font-mono text-xs font-semibold text-[#F2D9A6] shadow-2xl"
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
