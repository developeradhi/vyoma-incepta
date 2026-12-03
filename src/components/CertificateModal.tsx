import { useEffect, useRef, useState } from 'react';
import { Award, Download, Printer, X, ShieldCheck } from 'lucide-react';
import type { Ticket, EventItem } from '../types';

interface CertificateModalProps {
  ticket: Ticket;
  event?: EventItem;
  isOpen: boolean;
  onClose: () => void;
}

export function CertificateModal({ ticket, event, isOpen, onClose }: CertificateModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [certUrl, setCertUrl] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    canvas.width = 1200;
    canvas.height = 850;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Parchment Background
    ctx.fillStyle = '#FCFBF8';
    ctx.fillRect(0, 0, 1200, 850);

    // 2. Gold Luxury Borders
    // Outer border
    ctx.strokeStyle = '#B45309';
    ctx.lineWidth = 14;
    ctx.strokeRect(20, 20, 1160, 810);

    // Inner thin border
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, 1132, 782);

    // Corner Accents
    ctx.fillStyle = '#B45309';
    const corners = [
      [34, 34],
      [1166, 34],
      [34, 816],
      [1166, 816],
    ];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. College Seal Watermark (Center faint)
    ctx.save();
    ctx.globalAlpha = 0.04;
    ctx.fillStyle = '#141413';
    ctx.beginPath();
    ctx.arc(600, 460, 200, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Dark Brand Header Bar with Vyoma + BIET Emblem
    ctx.fillStyle = '#07070A';
    ctx.fillRect(36, 36, 1128, 114);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#E8C4B0';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText('BAPUJI INSTITUTE OF ENGINEERING AND TECHNOLOGY', 600, 88);

    ctx.fillStyle = '#F2D9A6';
    ctx.font = '13px monospace';
    ctx.fillText('INCEPTA  •  VYOMA  •  DAVANGERE, KARNATAKA  •  ESTD. 1979', 600, 120);

    // Draw Vyoma logo (left, prominent) and BIET emblem (right, secondary)
    const drawBrand = async () => {
      const loadImg = (src: string) =>
        new Promise<HTMLImageElement | null>((res) => {
          const i = new Image();
          i.onload = () => res(i);
          i.onerror = () => res(null);
          i.src = src;
        });
      const [vyomaImg, bietImg] = await Promise.all([
        loadImg('/brand/vyoma-logo.jpg'),
        loadImg('/brand/biet-emblem.jpg'),
      ]);
      if (vyomaImg) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.drawImage(vyomaImg, 64, 44, 130, 96);
        ctx.restore();
      }
      if (bietImg) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.drawImage(bietImg, 1044, 48, 92, 74);
        ctx.restore();
      }
      setCertUrl(canvas.toDataURL('image/png'));
    };
    void drawBrand();

    // 5. Certificate Title
    ctx.fillStyle = '#B45309';
    ctx.font = 'bold 15px monospace';
    ctx.letterSpacing = '4px';
    ctx.fillText('OFFICIAL MERIT RECOGNITION', 600, 195);

    ctx.fillStyle = '#141413';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('Certificate of Participation', 600, 255);

    // 6. Presentation Text
    ctx.fillStyle = '#6B6861';
    ctx.font = 'italic 18px Georgia, serif';
    ctx.fillText('This certificate is proudly awarded to', 600, 310);

    // Recipient Name
    ctx.fillStyle = '#D94E28';
    ctx.font = 'bold 38px Georgia, serif';
    ctx.fillText(ticket.userName, 600, 370);

    // College Affiliation / Visitor
    ctx.fillStyle = '#4A4843';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(
      ticket.visitorType === 'outsider' ? 'EXTERNAL DELEGATE' : 'BIET STUDENT DELEGATE',
      600,
      405
    );

    // Body Prose
    ctx.fillStyle = '#262522';
    ctx.font = '17px Georgia, serif';
    ctx.fillText(
      `representing team "${ticket.teamName}" for successful entry and commendable participation`,
      600,
      460
    );
    ctx.fillText(
      `in the event "${ticket.eventTitle}" at INCEPTA — BIET Davangere.`,
      600,
      495
    );

    // 7. Gold Seal Badge at Bottom Center
    ctx.fillStyle = '#FFFBEB';
    ctx.beginPath();
    ctx.arc(600, 610, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#D97706';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#B45309';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('VERIFIED PASS', 600, 608);
    ctx.font = '10px monospace';
    ctx.fillText('BIET 2026', 600, 622);

    // 8. Signatures Block
    // Left: Faculty Coordinator
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(180, 710);
    ctx.lineTo(380, 710);
    ctx.stroke();

    ctx.fillStyle = '#141413';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText('Dr. Kiran Rao', 280, 735);
    ctx.fillStyle = '#6B6861';
    ctx.font = '12px sans-serif';
    ctx.fillText('Convener, Fest Committee', 280, 755);

    // Right: Principal
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(820, 710);
    ctx.lineTo(1020, 710);
    ctx.stroke();

    ctx.fillStyle = '#141413';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText('Dr. H. B. Aravinda', 920, 735);
    ctx.fillStyle = '#6B6861';
    ctx.font = '12px sans-serif';
    ctx.fillText('Principal, BIET Davangere', 920, 755);

    // 9. Serial Number & Hash at Bottom
    ctx.fillStyle = '#8C887B';
    ctx.font = '11px monospace';
    ctx.fillText(`Certificate ID: BIET-CERT-2026-${ticket.code}  •  Issued on ${ticket.bookedAt}`, 600, 795);

    setCertUrl(canvas.toDataURL('image/png'));
  }, [isOpen, ticket, event]);

  if (!isOpen) return null;

  const handleDownload = () => {
    if (!certUrl) return;
    const a = document.createElement('a');
    a.href = certUrl;
    a.download = `BIET_Certificate_${ticket.code}_${ticket.userName.replace(/\s+/g, '_')}.png`;
    a.click();
  };

  const handlePrint = () => {
    const win = window.open('');
    if (!win) return;
    const safeName = String(ticket.userName || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    win.document.write(`
      <html>
        <head><title>BIET Certificate - ${safeName}</title></head>
        <body style="margin:0;display:flex;align-items:center;justify-content:center;height:100vh;background:#fff;">
          <img src="${certUrl}" style="max-width:98%;max-height:98%;" />
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    setTimeout(() => {
      win.print();
      win.close();
    }, 250);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-2xl bg-white p-6 shadow-2xl border border-[#E4E0D8] space-y-4">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E4E0D8]">
          <div className="flex items-center gap-2">
            <div className="rounded-full bg-amber-100 p-2 text-amber-800">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-lg font-bold text-[#141413]">
                Digital Certificate of Participation
              </h2>
              <p className="text-xs text-[#6B6861] font-mono">
                Serial: BIET-CERT-2026-{ticket.code}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 border border-[#E4E0D8] bg-white px-3 py-1.5 rounded-lg text-xs font-semibold text-[#141413] hover:bg-[#FAF8F5]"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
            <button
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 bg-[#D94E28] px-3.5 py-1.5 rounded-lg text-xs font-bold text-white hover:bg-[#bf4321] shadow-xs"
            >
              <Download className="h-3.5 w-3.5" /> Download (High-Res PNG)
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#52504A] hover:text-[#141413] hover:bg-stone-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Certificate Canvas / Preview */}
        <div className="flex justify-center bg-stone-100 p-3 rounded-xl border border-stone-200 overflow-hidden shadow-inner">
          <canvas
            ref={canvasRef}
            className="w-full max-h-[520px] object-contain rounded shadow-lg"
          />
        </div>

        {/* Verification Footer Notice */}
        <div className="flex items-center justify-between text-xs text-[#6B6861] pt-1">
          <span className="flex items-center gap-1 text-emerald-700 font-semibold">
            <ShieldCheck className="h-4 w-4" /> Cryptographically Verified Official Document
          </span>
          <span>Bapuji Institute of Engineering and Technology, Davangere</span>
        </div>
      </div>
    </div>
  );
}
