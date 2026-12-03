import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, FileText, Lock, QrCode, Users } from 'lucide-react';
import type { EventItem, Ticket } from '../types';
import { BietEmblem, UnicsLogo, VyomaLogo } from './BrandLogos';

interface TeamQrTicketProps {
  ticket: Ticket;
  event?: EventItem;
  compact?: boolean;
}

function createSingleImagePdfBlob(jpegDataUrl: string, widthPx: number, heightPx: number): Blob {
  const b64 = jpegDataUrl.split(',')[1] || '';
  const bin = atob(b64);
  const imgBytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) imgBytes[i] = bin.charCodeAt(i);

  const enc = new TextEncoder();
  const ptW = 595;
  const ptH = Math.round((heightPx / widthPx) * ptW);
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let len = 0;

  const pushStr = (s: string) => {
    const b = enc.encode(s);
    parts.push(b);
    len += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    parts.push(b);
    len += b.length;
  };

  pushStr('%PDF-1.4\n');
  offsets.push(len);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  offsets.push(len);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  offsets.push(len);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );
  offsets.push(len);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
  );
  pushBytes(imgBytes);
  pushStr('\nendstream\nendobj\n');
  const contentStream = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;
  offsets.push(len);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  const xrefPos = len;
  pushStr(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n`);
  for (const off of offsets) {
    pushStr(`${String(off).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}

export function TeamQrTicket({ ticket, event, compact = false }: TeamQrTicketProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const isConfirmed = ticket.status === 'confirmed';

  const qrPayload = JSON.stringify({
    code: ticket.code,
    eventId: ticket.eventId,
    event: ticket.eventTitle,
    team: ticket.teamName,
    members: ticket.members,
    type: ticket.visitorType,
  });

  useEffect(() => {
    if (!isConfirmed) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(qrPayload, {
      width: 240,
      margin: 2,
      color: { dark: '#07070A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [qrPayload, isConfirmed]);

  const renderCanvas = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#07070A';
    ctx.fillRect(0, 0, 960, 480);

    ctx.strokeStyle = '#E8C4B0';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 12, 936, 456);

    ctx.fillStyle = '#101015';
    ctx.fillRect(14, 14, 932, 84);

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
      ctx.drawImage(vyomaImg, 30, 22, 88, 66);
      ctx.restore();
    }
    if (bietImg) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(bietImg, 868, 24, 60, 48);
      ctx.restore();
    }

    ctx.fillStyle = '#E8C4B0';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('INCEPTA  •  OFFICIAL PASS', 132, 54);
    ctx.fillStyle = '#F2D9A6';
    ctx.font = '14px monospace';
    ctx.fillText(`${ticket.code}  •  ${ticket.status.toUpperCase()}`, 132, 80);

    ctx.fillStyle = '#F4E9E4';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText(ticket.eventTitle.slice(0, 32), 42, 152);

    ctx.fillStyle = '#B89AA2';
    ctx.font = '16px monospace';
    ctx.fillText(
      `${event?.date ?? ticket.bookedAt}  •  ${event?.venueName ?? 'BIET Davangere'}`,
      42,
      186
    );

    ctx.fillStyle = '#101015';
    ctx.fillRect(42, 214, 560, 212);
    ctx.strokeStyle = '#2A2229';
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 214, 560, 212);

    ctx.fillStyle = '#C98B9B';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`HOLDER: ${ticket.userName.toUpperCase()}`, 64, 248);

    ctx.fillStyle = '#F4E9E4';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(ticket.teamName.slice(0, 30), 64, 288);

    ctx.fillStyle = '#E8C4B0';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`TEAM ROSTER (${ticket.members.length})`, 64, 328);

    ctx.fillStyle = '#F2D9A6';
    ctx.font = '16px monospace';
    const roster = ticket.members.slice(0, 4).map((m, i) => `P${i + 1}: ${m}`).join('   ');
    ctx.fillText(roster.slice(0, 52), 64, 360);
    if (roster.length > 52) {
      ctx.fillText(roster.slice(52, 104), 64, 388);
    }

    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = '#8A6B73';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(640, 114);
    ctx.lineTo(640, 452);
    ctx.stroke();
    ctx.restore();

    if (qrDataUrl) {
      const img = new Image();
      img.src = qrDataUrl;
      await new Promise((res) => {
        img.onload = res;
        img.onerror = res;
      });
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(682, 130, 236, 236);
      ctx.drawImage(img, 696, 144, 208, 208);
    }

    ctx.fillStyle = '#F2D9A6';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(ticket.code, 800, 400);
    ctx.fillStyle = '#B89AA2';
    ctx.font = '12px monospace';
    ctx.fillText(`${ticket.visitorType.toUpperCase()} PASS`, 800, 424);

    return canvas;
  };

  const handleDownloadPng = async () => {
    const canvas = await renderCanvas();
    if (!canvas) return;
    const safeTeam = ticket.teamName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${ticket.code}-${safeTeam || 'pass'}.png`;
    a.click();
  };

  const handleDownloadPdf = async () => {
    const canvas = await renderCanvas();
    if (!canvas) return;
    const jpeg = canvas.toDataURL('image/jpeg', 0.94);
    const blob = createSingleImagePdfBlob(jpeg, canvas.width, canvas.height);
    const url = URL.createObjectURL(blob);
    const safeTeam = ticket.teamName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ticket.code}-${safeTeam || 'pass'}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E8C4B0]/40 bg-[#101015] text-[#F4E9E4] shadow-xl">
      {/* INCEPTA Ticket Header: 1st College, 2nd Forum, 3rd Team */}
      <div className="flex items-center justify-between border-b border-[#2A2229] bg-[#07070A] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <BietEmblem className="h-6 w-auto" />
          <UnicsLogo className="h-6 w-auto" />
          <span className="font-serif text-sm font-bold tracking-wider text-[#E8C4B0]">
            {ticket.eventTitle}
          </span>
        </div>
        <VyomaLogo className="h-7 w-auto" />
      </div>

      <div className="p-4">
        <div className={`flex items-center gap-4 ${compact ? 'flex-row' : 'flex-col sm:flex-row'}`}>
          {/* Clear white-margined QR (locked until payment confirmed) */}
          {isConfirmed ? (
            <div className="qr-light-box shrink-0 rounded-xl border-2 border-[#E8C4B0] bg-white p-2">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR code for ${ticket.code}`}
                  className={compact ? 'h-24 w-24' : 'h-32 w-32'}
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center text-[#07070A]">
                  <QrCode className="h-8 w-8" />
                </div>
              )}
            </div>
          ) : (
            <div
              className={`shrink-0 rounded-xl border border-dashed border-[#E8C4B0]/40 bg-[#07070A] p-3 flex flex-col items-center justify-center text-center ${
                compact ? 'h-28 w-28' : 'h-36 w-36'
              }`}
            >
              <Lock className="h-6 w-6 text-[#F2D9A6] mb-1.5" />
              <span className="font-mono text-[10px] font-bold uppercase text-[#F2D9A6]">
                {ticket.status === 'waitlisted' ? 'Waitlisted' : 'QR Locked'}
              </span>
              <span className="mt-0.5 text-[10px] text-[#B89AA2] leading-tight">
                QR will be sent to mail soon
              </span>
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#E8C4B0] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#07070A]">
                {ticket.code}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#F2D9A6]">
                <Users className="h-3.5 w-3.5" /> {ticket.teamName}
              </span>
            </div>

            <div className="text-xs text-[#B89AA2]">
              Leader: <span className="font-semibold text-[#F4E9E4]">{ticket.userName}</span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {ticket.members.slice(0, 4).map((m, i) => (
                <span
                  key={`${m}-${i}`}
                  className="inline-flex items-center gap-1 rounded-md border border-[#2A2229] bg-[#07070A] px-2 py-0.5 text-[11px] text-[#F4E9E4]"
                >
                  <span className="font-mono text-[10px] font-bold text-[#F2D9A6]">P{i + 1}</span>
                  {m}
                </span>
              ))}
            </div>

            {isConfirmed ? (
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8C4B0] px-3 py-1.5 text-[11px] font-bold text-[#07070A] transition-colors hover:bg-[#F2D9A6]"
                >
                  <Download className="h-3.5 w-3.5" /> PNG Pass
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E8C4B0]/50 bg-[#07070A] px-3 py-1.5 text-[11px] font-bold text-[#E8C4B0] transition-colors hover:border-[#E8C4B0]"
                >
                  <FileText className="h-3.5 w-3.5" /> PDF Pass
                </button>
              </div>
            ) : (
              <div className="pt-1 text-[11px] text-[#F2D9A6] font-medium">
                Payment verification pending — your QR pass will be sent to your registered email soon once approved.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
