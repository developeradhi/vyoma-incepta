import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import QRCode from 'qrcode';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const VYOMA_LOGO_PATH = path.resolve(__dirname, '../public/brand/vyoma-logo.jpg');
const vyomaLogoBuffer = fs.existsSync(VYOMA_LOGO_PATH) ? fs.readFileSync(VYOMA_LOGO_PATH) : null;

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);
const SMTP_USER = (process.env.SMTP_USER || 'incepta@bietdvg.edu').trim();
const SMTP_PASS = (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim();
const EMAIL_FROM = process.env.EMAIL_FROM || `INCEPTA • VYOMA <${SMTP_USER}>`;
const PORTAL_URL = 'https://incepta.vyoma.cc.cd';

let transporter = null;
if (SMTP_USER && SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    pool: true,
    maxConnections: 5,
    maxMessages: 100,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
  console.log(`[mailer] Google Workspace SMTP configured for ${SMTP_USER}`);
} else {
  console.log('[mailer] SMTP_PASS not set; emails will be logged until SMTP_PASS is configured.');
}

export const isMailerConfigured = Boolean(transporter || (process.env.RESEND_API_KEY && EMAIL_FROM));

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function buildCalendarUrl(ev) {
  const title = encodeURIComponent(`${ev?.title || 'INCEPTA'} — Organized by VYOMA`);
  const details = encodeURIComponent(
    'INCEPTA: Three-Round Technical Competition (Canva, HackerRank, LinkedIn Session, Google AI Studio) at BIET Davangere.'
  );
  const location = encodeURIComponent(ev?.venueName || 'SSM Culture Hall, BIET Davangere');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=20261208T083000Z/20261208T133000Z&details=${details}&location=${location}`;
}

function getLogoAttachment() {
  if (!vyomaLogoBuffer) return [];
  return [
    {
      filename: 'vyoma-logo.jpg',
      content: vyomaLogoBuffer,
      cid: 'vyoma-emblem',
      contentDisposition: 'inline',
    },
  ];
}

/**
 * Apple-inspired minimalist centered email layout (#F5F5F7 canvas, pill CTA, clean tiles, fine-print footer).
 */
function wrapAppleStyleLayout({ preheader, headline, subline, ctaLabel, ctaHref, bodyHtml }) {
  const logoBlock = vyomaLogoBuffer
    ? `<img src="cid:vyoma-emblem" alt="VYOMA" width="76" height="76" style="display:block;margin:0 auto 22px;border-radius:20px;border:1px solid #E5E5EA;" />`
    : `<div style="font-size:13px;font-weight:700;letter-spacing:2px;color:#1D1D1F;margin-bottom:18px;">VYOMA &bull; BIET</div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(headline)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F5F5F7;font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display','Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1D1D1F;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader || headline)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F5F5F7;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
          <!-- Hero Centerpiece -->
          <tr>
            <td align="center" style="padding:8px 16px 28px;">
              ${logoBlock}
              <h1 style="margin:0 0 10px;font-size:34px;line-height:1.15;font-weight:700;letter-spacing:-0.02em;color:#1D1D1F;">
                ${escapeHtml(headline)}
              </h1>
              <p style="margin:0 auto 22px;max-width:440px;font-size:16px;line-height:1.5;color:#424245;">
                ${escapeHtml(subline)}
              </p>
              ${
                ctaLabel && ctaHref
                  ? `<a href="${escapeHtml(ctaHref)}" style="display:inline-block;background-color:#0071E3;color:#FFFFFF;font-size:14px;font-weight:600;text-decoration:none;padding:10px 22px;border-radius:980px;">${escapeHtml(ctaLabel)}</a>`
                  : ''
              }
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:0 8px;">
              ${bodyHtml}
            </td>
          </tr>

          <!-- Apple-Style Quick Links & Fine Print Footer -->
          <tr>
            <td align="center" style="padding:32px 16px 8px;border-top:1px solid #D2D2D7;margin-top:24px;">
              <p style="margin:0 0 18px;font-size:12px;color:#424245;">
                <a href="${PORTAL_URL}" style="color:#1D1D1F;text-decoration:none;">Event Portal</a>
                &nbsp;&nbsp;|&nbsp;&nbsp;
                <a href="${PORTAL_URL}/schedule" style="color:#1D1D1F;text-decoration:none;">Schedule</a>
                &nbsp;&nbsp;|&nbsp;&nbsp;
                <a href="${PORTAL_URL}/tickets" style="color:#1D1D1F;text-decoration:none;">My Pass</a>
                &nbsp;&nbsp;|&nbsp;&nbsp;
                <a href="${PORTAL_URL}/live" style="color:#1D1D1F;text-decoration:none;">Live Leaderboard</a>
              </p>
              <p style="margin:0;font-size:11px;line-height:1.6;color:#6E6E73;max-width:520px;">
                INCEPTA &mdash; <em>The Beginning of the Brilliance</em>. Organized by VYOMA.<br />
                Bapuji Institute of Engineering &amp; Technology (BIET), Davangere, Karnataka &ndash; 577004, India.<br /><br />
                Email: <a href="mailto:incepta@bietdvg.edu" style="color:#424245;text-decoration:none;">incepta@bietdvg.edu</a>
                &nbsp;&nbsp;|&nbsp;&nbsp;
                Website: <a href="${PORTAL_URL}" style="color:#424245;text-decoration:none;">${PORTAL_URL}</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendMail({ to, subject, text, html, attachments }) {
  const cleanTo = String(to || '').trim();
  if (!isValidEmail(cleanTo)) return { ok: false, skipped: true, reason: 'invalid_email' };

  if (transporter) {
    try {
      const info = await transporter.sendMail({
        from: EMAIL_FROM,
        to: cleanTo,
        subject,
        text,
        html,
        attachments,
      });
      return { ok: true, messageId: info.messageId };
    } catch (err) {
      console.error(`[mailer] SMTP send failed to ${cleanTo}:`, err.message);
      return { ok: false, error: err.message };
    }
  }

  if (process.env.RESEND_API_KEY && EMAIL_FROM) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: EMAIL_FROM,
          to: [cleanTo],
          subject,
          text,
          html,
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        console.error(`[mailer] Resend failed to ${cleanTo}:`, res.status, body.slice(0, 150));
        return { ok: false, error: body };
      }
      return { ok: true };
    } catch (err) {
      console.error(`[mailer] Resend error to ${cleanTo}:`, err.message);
      return { ok: false, error: err.message };
    }
  }

  console.log(`[mailer:dry-run] To=${cleanTo} | Subject="${subject}"`);
  return { ok: false, skipped: true, reason: 'mailer_not_configured' };
}

function getTicketRecipients(ticket) {
  const seen = new Set();
  const recipients = [];

  const leaderEmail = String(ticket.userEmail || '').trim().toLowerCase();
  if (isValidEmail(leaderEmail)) {
    seen.add(leaderEmail);
    recipients.push({
      name: ticket.userName || ticket.members?.[0] || 'Team Leader',
      email: leaderEmail,
      isLeader: true,
    });
  }

  const members = Array.isArray(ticket.members) ? ticket.members : [];
  const memberEmails = Array.isArray(ticket.memberEmails) ? ticket.memberEmails : [];
  const maxLen = Math.max(members.length, memberEmails.length);

  for (let i = 0; i < maxLen; i++) {
    const email = String(memberEmails[i] || '').trim().toLowerCase();
    if (!isValidEmail(email) || seen.has(email)) continue;
    seen.add(email);
    recipients.push({
      name: members[i] || `Team Member ${i + 1}`,
      email,
      isLeader: false,
    });
  }

  return recipients;
}

/**
 * 1. Send 6-digit OTP email for manual email verification.
 */
export async function sendOtpEmail(email, otp) {
  const safeOtp = escapeHtml(otp);
  const html = wrapAppleStyleLayout({
    preheader: `Your INCEPTA verification code is ${otp}`,
    headline: 'Verify your email.',
    subline: 'Enter this one-time code to continue your INCEPTA registration.',
    bodyHtml: `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FFFFFF;border-radius:18px;border:1px solid #E5E5EA;margin-bottom:24px;">
        <tr>
          <td align="center" style="padding:28px 20px;">
            <span style="font-family:'SFMono-Regular',Consolas,monospace;font-size:36px;font-weight:700;letter-spacing:10px;color:#1D1D1F;">${safeOtp}</span>
            <p style="margin:12px 0 0;font-size:12px;color:#6E6E73;">Valid for 10 minutes. Never share this code with anyone.</p>
          </td>
        </tr>
      </table>
    `,
  });
  return sendMail({
    to: email,
    subject: `${otp} is your INCEPTA verification code`,
    text: `Your INCEPTA verification code is: ${otp}\nValid for 10 minutes.\n\n— Organized by VYOMA, BIET Davangere`,
    html,
    attachments: getLogoAttachment(),
  });
}

/**
 * 2. Send team registration confirmation email to leader & all members.
 */
export async function sendTeamRegistrationEmail(ev, ticket) {
  const recipients = getTicketRecipients(ticket);
  if (!recipients.length) return { sent: 0, total: 0 };

  const teamName = escapeHtml(ticket.teamName);
  const code = escapeHtml(ticket.code);
  const membersList = (ticket.members || []).map(escapeHtml).join(', ');
  const isConfirmed = ticket.status === 'confirmed';
  const fee = ticket.visitorType === 'outsider' ? ev?.outsiderFee || 0 : ev?.studentFee || 0;

  let sent = 0;
  for (const r of recipients) {
    const safeName = escapeHtml(r.name);
    const statusText = isConfirmed
      ? 'Confirmed'
      : `Pending Treasurer Verification (₹${fee})`;

    const html = wrapAppleStyleLayout({
      preheader: `Registration recorded for ${ticket.teamName} (${ticket.code})`,
      headline: `You're registered, ${r.name}.`,
      subline: `Team ${ticket.teamName} is logged for INCEPTA — The Beginning of the Brilliance.`,
      ctaLabel: 'Open My Pass',
      ctaHref: `${PORTAL_URL}/tickets`,
      bodyHtml: `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FFFFFF;border-radius:18px;border:1px solid #E5E5EA;overflow:hidden;margin-bottom:24px;">
          <tr>
            <td style="padding:22px 24px;font-size:13px;line-height:1.8;color:#1D1D1F;">
              <div><span style="color:#6E6E73;">Participant:</span> <strong>${safeName}</strong></div>
              <div><span style="color:#6E6E73;">Team:</span> <strong>${teamName}</strong></div>
              <div><span style="color:#6E6E73;">Pass Code:</span> <strong style="font-family:monospace;color:#0071E3;">${code}</strong></div>
              <div><span style="color:#6E6E73;">Members:</span> ${membersList}</div>
              <div><span style="color:#6E6E73;">Schedule:</span> ${escapeHtml(ev?.date || '08 Dec, 02:00 PM')} &bull; ${escapeHtml(ev?.venueName || 'SSM Culture Hall')}</div>
              <div><span style="color:#6E6E73;">Status:</span> <strong>${escapeHtml(statusText)}</strong></div>
            </td>
          </tr>
        </table>
      `,
    });

    const res = await sendMail({
      to: r.email,
      subject: `Welcome to INCEPTA — Registration Recorded (${ticket.code})`,
      text: `Dear ${r.name},\n\nTeam ${ticket.teamName} is registered for INCEPTA.\nPass Code: ${ticket.code}\nStatus: ${statusText}\n\nOpen My Pass: ${PORTAL_URL}/tickets`,
      html,
      attachments: getLogoAttachment(),
    });
    if (res.ok) sent++;
  }
  return { sent, total: recipients.length };
}

/**
 * 3. Send Apple-inspired Official Welcome + 4-Card Competition Tiles + Attached QR 3-Day Pass.
 */
export async function sendIndividualPassesForTicket(ev, ticket) {
  const recipients = getTicketRecipients(ticket);
  if (!recipients.length) return { sent: 0, total: 0 };

  const qrPayload = JSON.stringify({
    code: ticket.code,
    eventId: ticket.eventId,
    team: ticket.teamName,
  });
  const qrBuffer = await QRCode.toBuffer(qrPayload, {
    width: 360,
    margin: 2,
    color: { dark: '#1D1D1F', light: '#FFFFFF' },
  });

  const teamName = escapeHtml(ticket.teamName);
  const code = escapeHtml(ticket.code);
  const eventDate = escapeHtml(ev?.date || '08 Dec, 02:00 PM');
  const venue = escapeHtml(ev?.venueName || 'SSM Culture Hall, BIET Davangere');
  const room = escapeHtml(ticket.assignedRoom || 'Assigned at Check-In');
  const seat = escapeHtml(ticket.seatNumber || 'TBA');
  const qrFilename = `INCEPTA-3Day-Pass-${ticket.code}.png`;
  const calendarUrl = buildCalendarUrl(ev);

  const stageTiles = [
    { topBg: '#FCE7F3', bottomBg: '#4A0E2E', label: 'Round 1', cta: 'Canva Design ›' },
    { topBg: '#FFEDD5', bottomBg: '#7C2D12', label: 'Round 2', cta: 'HackerRank C ›' },
    { topBg: '#DCFCE7', bottomBg: '#14532D', label: 'On-Site', cta: 'LinkedIn & Photo ›' },
    { topBg: '#DBEAFE', bottomBg: '#1E3A8A', label: 'Round 3', cta: 'AI Studio Web ›' },
  ];

  const tilesHtml = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;">
      <tr>
        ${stageTiles
          .map(
            (tile, i) => `
          ${i > 0 ? '<td width="10"></td>' : ''}
          <td width="25%" valign="top" style="border-radius:14px;overflow:hidden;background-color:${tile.topBg};">
            <a href="${PORTAL_URL}/schedule" style="text-decoration:none;display:block;">
              <div style="padding:18px 8px 14px;text-align:center;font-size:12px;font-weight:700;color:#1D1D1F;">
                ${tile.label}
              </div>
              <div style="background-color:${tile.bottomBg};padding:12px 6px;text-align:center;font-size:11px;font-weight:600;color:#FFFFFF;">
                ${tile.cta}
              </div>
            </a>
          </td>`
          )
          .join('')}
      </tr>
    </table>
  `;

  let sent = 0;
  for (const r of recipients) {
    const safeName = escapeHtml(r.name);
    const roleLabel = r.isLeader ? 'Team Leader' : 'Team Member';

    const html = wrapAppleStyleLayout({
      preheader: `Welcome to INCEPTA, ${r.name}. Your official 3-Day QR Pass (${ticket.code}) is attached.`,
      headline: `Welcome to INCEPTA.`,
      subline: `Your payment is confirmed, ${r.name}. Your official 3-Day Pass and QR code are ready below.`,
      ctaLabel: 'Open Digital Pass',
      ctaHref: `${PORTAL_URL}/tickets`,
      bodyHtml: `
        ${tilesHtml}

        <!-- Clean Pass + QR Card -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FFFFFF;border-radius:18px;border:1px solid #E5E5EA;overflow:hidden;margin:0 0 20px;">
          <tr>
            <td style="padding:26px 24px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td valign="top" style="padding-right:18px;">
                    <div style="font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#059669;">
                      Confirmed &bull; Day 1, Day 2 &amp; Day 3
                    </div>
                    <h2 style="margin:6px 0 2px;font-size:22px;font-weight:700;color:#1D1D1F;">${safeName}</h2>
                    <div style="font-size:13px;color:#6E6E73;margin-bottom:14px;">${roleLabel} &bull; ${teamName}</div>

                    <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#86868B;">Pass Code</div>
                    <div style="font-family:'SFMono-Regular',Consolas,monospace;font-size:22px;font-weight:700;letter-spacing:2px;color:#0071E3;margin-bottom:12px;">
                      ${code}
                    </div>

                    <div style="font-size:12px;color:#424245;line-height:1.65;">
                      <strong>Starts:</strong> ${eventDate}<br />
                      <strong>Venue:</strong> ${venue}<br />
                      <strong>Hall / Seat:</strong> ${room} (${seat})
                    </div>
                  </td>
                  <td width="156" valign="middle" align="center" style="background-color:#F5F5F7;border-radius:14px;padding:12px;">
                    <img src="cid:incepta-pass-qr" alt="QR Pass ${code}" width="136" height="136" style="display:block;border:0;border-radius:8px;background-color:#FFFFFF;" />
                    <div style="margin-top:8px;font-size:10px;color:#6E6E73;">Attached: ${escapeHtml(qrFilename)}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>

        <div align="center" style="margin:0 0 8px;">
          <a href="${calendarUrl}" style="font-size:13px;font-weight:600;color:#0071E3;text-decoration:none;">Add INCEPTA to Google Calendar &rsaquo;</a>
        </div>
      `,
    });

    const res = await sendMail({
      to: r.email,
      subject: `Welcome to INCEPTA — Your 3-Day QR Pass (${ticket.code})`,
      text: `Dear ${r.name},\n\nWelcome to INCEPTA — The Beginning of the Brilliance (Organized by VYOMA, BIET Davangere).\n\nYour payment is confirmed and your 3-Day QR Pass is attached (${qrFilename}).\n\nParticipant: ${r.name} (${roleLabel})\nTeam: ${ticket.teamName}\nPass Code: ${ticket.code}\nStarts: ${ev?.date || '08 Dec, 02:00 PM'}\nVenue: ${ev?.venueName || 'SSM Culture Hall, BIET Davangere'}\n\nOpen Digital Pass: ${PORTAL_URL}/tickets\nAdd to Calendar: ${calendarUrl}\nSupport: incepta@bietdvg.edu`,
      html,
      attachments: [
        ...getLogoAttachment(),
        {
          filename: 'qr-inline.png',
          content: qrBuffer,
          cid: 'incepta-pass-qr',
          contentDisposition: 'inline',
        },
        {
          filename: qrFilename,
          content: qrBuffer,
          contentType: 'image/png',
          contentDisposition: 'attachment',
        },
      ],
    });
    if (res.ok) sent++;
  }
  return { sent, total: recipients.length };
}

/**
 * 4. Send personalized E-Certificates to all participants on a ticket.
 */
export async function sendCertificatesForTicket(ev, ticket) {
  const recipients = getTicketRecipients(ticket);
  if (!recipients.length) return { sent: 0, total: 0 };

  const eventTitle = escapeHtml(ev?.title || ticket.eventTitle || 'INCEPTA');
  const teamName = escapeHtml(ticket.teamName);
  const eventDate = escapeHtml(ev?.date || '2026');

  let sent = 0;
  for (let i = 0; i < recipients.length; i++) {
    const r = recipients[i];
    const safeName = escapeHtml(r.name);
    const certId = `CERT-${ticket.code}-${i + 1}`;

    const html = wrapAppleStyleLayout({
      preheader: `Your official INCEPTA E-Certificate (${certId}) is ready.`,
      headline: `Congratulations, ${r.name}.`,
      subline: 'Your official INCEPTA Certificate of Participation has been issued.',
      ctaLabel: 'Download Certificate',
      ctaHref: `${PORTAL_URL}/tickets`,
      bodyHtml: `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FFFFFF;border-radius:18px;border:1px solid #E5E5EA;padding:30px 24px;text-align:center;">
          <tr>
            <td>
              <div style="font-size:11px;font-weight:700;letter-spacing:1.6px;color:#6E6E73;text-transform:uppercase;">
                Certificate of Participation
              </div>
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:700;color:#1D1D1F;margin:12px 0 8px;">
                ${safeName}
              </div>
              <p style="margin:0 auto 16px;font-size:14px;color:#424245;line-height:1.6;max-width:440px;">
                of team <strong>${teamName}</strong> for active participation in <strong>${eventTitle}</strong> (${eventDate}), organized by <strong>VYOMA</strong> at BIET Davangere.
              </p>
              <div style="font-family:'SFMono-Regular',Consolas,monospace;font-size:11px;color:#6E6E73;padding-top:14px;border-top:1px solid #E5E5EA;">
                Certificate ID: <strong style="color:#1D1D1F;">${escapeHtml(certId)}</strong>
              </div>
            </td>
          </tr>
        </table>
      `,
    });

    const res = await sendMail({
      to: r.email,
      subject: `Your INCEPTA E-Certificate — ${r.name} (${certId})`,
      text: `Congratulations ${r.name}!\n\nYour official INCEPTA E-Certificate (${certId}) is ready.\nDownload anytime: ${PORTAL_URL}/tickets\nSupport: incepta@bietdvg.edu`,
      html,
      attachments: getLogoAttachment(),
    });
    if (res.ok) sent++;
  }
  return { sent, total: recipients.length };
}
