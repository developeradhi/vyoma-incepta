import { useEffect, useRef, useState } from 'react';
import { Check, Link2, MessageCircle, Share2 } from 'lucide-react';
import type { EventItem } from '../types';
import { getEventShareUrl, getWhatsAppShareUrl } from '../utils/shareAndCalendar';

interface ShareMenuProps {
  event: EventItem;
  compact?: boolean;
}

export function ShareMenu({ event, compact = false }: ShareMenuProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(getEventShareUrl(event));
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        setOpen(false);
      }, 1200);
    } catch {
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Share event"
        aria-label={`Share ${event.title}`}
        aria-expanded={open}
        className={
          compact
            ? 'rounded-lg border border-[#E4E0D8] bg-[#FAF8F5] p-2 text-[#4A4843] transition-[border-color,color,transform] duration-150 hover:border-[#141413] hover:text-[#141413] active:scale-[0.95]'
            : 'inline-flex items-center gap-1.5 border border-[#E4E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#141413] hover:border-[#141413]'
        }
      >
        <Share2 className="h-3.5 w-3.5" />
        {!compact && <span>Share</span>}
      </button>

      {open && (
        <div className="absolute right-0 bottom-full z-30 mb-1.5 w-44 rounded-xl border border-[#141413] bg-white p-1.5 shadow-lg">
          <button
            type="button"
            onClick={handleCopy}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[#141413] hover:bg-[#FAF8F5]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#15803D]" />
                <span className="text-[#15803D]">Link Copied!</span>
              </>
            ) : (
              <>
                <Link2 className="h-3.5 w-3.5 text-[#4A4843]" />
                <span>Copy Link</span>
              </>
            )}
          </button>
          <a
            href={getWhatsAppShareUrl(event)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-[#15803D] hover:bg-[#F0FDF4]"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            <span>WhatsApp</span>
          </a>
        </div>
      )}
    </div>
  );
}
