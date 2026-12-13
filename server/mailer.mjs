import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import QRCode from 'qrcode';
import sharp from 'sharp';
sharp.cache(false);
sharp.concurrency(1);
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIET_LOGO_PATH = path.resolve(__dirname, '../public/brand/biet-emblem.jpg');
const UNICS_LOGO_PATH = path.resolve(__dirname, '../public/brand/unics-logo.jpg');
const VYOMA_LOGO_PATH = path.resolve(__dirname, '../public/brand/vyoma-logo.jpg');
const bietLogoBuffer = fs.existsSync(BIET_LOGO_PATH) ? fs.readFileSync(BIET_LOGO_PATH) : null;
const unicsLogoBuffer = fs.existsSync(UNICS_LOGO_PATH) ? fs.readFileSync(UNICS_LOGO_PATH) : null;
const vyomaLogoBuffer = fs.existsSync(VYOMA_LOGO_PATH) ? fs.readFileSync(VYOMA_LOGO_PATH) : null;

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);
const SMTP_USER = (process.env.SMTP_USER || 'incepta@bietdvg.edu').trim();
const SMTP_PASS = (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim();
const EMAIL_FROM = process.env.EMAIL_FROM || `INCEPTA • VYOMA & UniCS <${SMTP_USER}>`;
const EMAIL_WEBHOOK_URL = (process.env.EMAIL_WEBHOOK_URL || '').trim();
const EMAIL_WEBHOOK_SECRET = (process.env.EMAIL_WEBHOOK_SECRET || '').trim();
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
}

if (EMAIL_WEBHOOK_URL) {
  console.log('[mailer] Google Apps Script HTTPS relay configured (port 443)');
} else if (transporter) {
  console.log(`[mailer] Google Workspace SMTP configured for ${SMTP_USER}`);
} else {
  console.log('[mailer] No email transport set; emails will be logged until configured.');
}

export const isMailerConfigured = Boolean(
  EMAIL_WEBHOOK_URL || transporter || (process.env.RESEND_API_KEY && EMAIL_FROM)
);

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const EVENT_SCHEDULE_DATES = ['08-12-2026', '09-12-2026', '10-12-2026'];
const EVENT_SCHEDULE_TIME = '02:00 PM - 04:00 PM';
const EVENT_SCHEDULE_LABEL = '08, 09 & 10 Dec 2026 • 02:00 PM – 04:00 PM';

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function getLogoAttachments() {
  const list = [];
  if (bietLogoBuffer) {
    list.push({
      filename: 'biet-emblem.jpg',
      content: bietLogoBuffer,
      contentType: 'image/jpeg',
      cid: 'biet-emblem',
      contentDisposition: 'inline',
    });
  }
  if (unicsLogoBuffer) {
    list.push({
      filename: 'unics-logo.jpg',
      content: unicsLogoBuffer,
      contentType: 'image/jpeg',
      cid: 'unics-emblem',
      contentDisposition: 'inline',
    });
  }
  if (vyomaLogoBuffer) {
    list.push({
      filename: 'vyoma-logo.jpg',
      content: vyomaLogoBuffer,
      contentType: 'image/jpeg',
      cid: 'vyoma-emblem',
      contentDisposition: 'inline',
    });
  }
  return list;
}

/**
 * Responsive editorial HTML email layout compatible across Mobile, Tablet, and Desktop/Laptop clients.
 */
function wrapOfficialLayout({ preheader, eyebrow, title, subtitle, bodyHtml }) {
  const logosCell =
    bietLogoBuffer || unicsLogoBuffer || vyomaLogoBuffer
      ? `<td valign="middle" style="padding-right:12px;white-space:nowrap;">
           ${
             bietLogoBuffer
               ? `<img src="cid:biet-emblem" alt="BIET" width="34" height="34" style="display:inline-block;vertical-align:middle;border-radius:8px;border:1px solid #E5E0D8;margin-right:5px;" />`
               : ''
           }
           ${
             unicsLogoBuffer
               ? `<img src="cid:unics-emblem" alt="UniCS" width="34" height="34" style="display:inline-block;vertical-align:middle;border-radius:8px;border:1px solid #E5E0D8;margin-right:5px;" />`
               : ''
           }
           ${
             vyomaLogoBuffer
               ? `<img src="cid:vyoma-emblem" alt="VYOMA" width="34" height="34" style="display:inline-block;vertical-align:middle;border-radius:8px;border:1px solid #E5E0D8;" />`
               : ''
           }
         </td>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    @media only screen and (max-width: 620px) {
      .outer-pad { padding: 14px 8px !important; }
      .email-container { width: 100% !important; border-radius: 10px !important; }
      .pad-x { padding-left: 18px !important; padding-right: 18px !important; }
      .stack-col { display: block !important; width: 100% !important; padding-right: 0 !important; box-sizing: border-box !important; }
      .qr-col { display: block !important; width: 100% !important; margin-top: 16px !important; box-sizing: border-box !important; }
      .pill-col { display: block !important; width: 100% !important; margin-bottom: 6px !important; box-sizing: border-box !important; }
      .pill-gap { display: none !important; }
      .btn-col { display: block !important; width: 100% !important; margin-bottom: 8px !important; box-sizing: border-box !important; }
      .btn-gap { display: none !important; }
      .btn-link { display: block !important; text-align: center !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#F5F3EF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181B;-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader || title)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="outer-pad" style="background-color:#F5F3EF;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" class="email-container" style="max-width:600px;width:100%;background-color:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #E5E0D8;border-top:4px solid #9A3412;box-shadow:0 8px 28px rgba(17,24,39,0.06);">
          <!-- Header -->
          <tr>
            <td class="pad-x" style="padding:24px 32px 20px;border-bottom:1px solid #ECE8E1;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  ${logosCell}
                  <td valign="middle">
                    <div style="font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#9A3412;">
                      ${escapeHtml(eyebrow || 'BIET DAVANGERE • VYOMA & UniCS')}
                    </div>
                  </td>
                  <td align="right" valign="middle" style="font-size:11px;font-weight:600;color:#78716C;letter-spacing:0.6px;white-space:nowrap;">
                    INCEPTA 2026
                  </td>
                </tr>
              </table>
              <h1 style="margin:12px 0 4px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;color:#111827;font-weight:700;">
                ${escapeHtml(title)}
              </h1>
              ${
                subtitle
                  ? `<p style="margin:0;font-size:13px;color:#57534E;line-height:1.5;">${escapeHtml(subtitle)}</p>`
                  : ''
              }
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td class="pad-x" style="padding:26px 32px;font-size:14px;line-height:1.65;color:#292524;">
              ${bodyHtml}
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td class="pad-x" style="background-color:#FAF9F6;padding:20px 32px;border-top:1px solid #ECE8E1;font-size:12px;color:#78716C;line-height:1.65;">
              <div style="margin-bottom:6px;">
                <a href="${PORTAL_URL}" style="color:#18181B;font-weight:600;text-decoration:none;">Event Portal</a>
                &nbsp;&bull;&nbsp;
                <a href="${PORTAL_URL}/schedule" style="color:#18181B;font-weight:600;text-decoration:none;">Schedule</a>
                &nbsp;&bull;&nbsp;
                <a href="${PORTAL_URL}/tickets" style="color:#18181B;font-weight:600;text-decoration:none;">My Pass</a>
                &nbsp;&bull;&nbsp;
                <a href="mailto:incepta@bietdvg.edu" style="color:#9A3412;font-weight:600;text-decoration:none;">incepta@bietdvg.edu</a>
              </div>
              INCEPTA &mdash; <em>The Beginning of the Brilliance</em><br />
              Organized by <strong>VYOMA</strong> &amp; <strong>UniCS Forum</strong> &bull; Bapuji Institute of Engineering &amp; Technology (BIET), Davangere.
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

  if (EMAIL_WEBHOOK_URL) {
    try {
      const inlineImages = [];
      const fileAttachments = [];
      for (const att of attachments || []) {
        if (!att?.content) continue;
        const base64 = Buffer.isBuffer(att.content)
          ? att.content.toString('base64')
          : Buffer.from(att.content).toString('base64');
        if (att.cid) {
          inlineImages.push({
            cid: att.cid,
            filename: att.filename || `${att.cid}.png`,
            contentType: att.contentType || 'image/png',
            base64,
          });
        } else {
          fileAttachments.push({
            filename: att.filename || 'attachment.png',
            contentType: att.contentType || 'application/octet-stream',
            base64,
          });
        }
      }

      const res = await fetch(EMAIL_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(EMAIL_WEBHOOK_SECRET ? { secret: EMAIL_WEBHOOK_SECRET } : {}),
          to: cleanTo,
          subject,
          text,
          html,
          senderName: 'INCEPTA • VYOMA & UniCS',
          replyTo: SMTP_USER,
          inlineImages,
          attachments: fileAttachments,
        }),
        redirect: 'follow',
      });
      const body = await res.text();
      let parsed = null;
      try {
        parsed = JSON.parse(body);
      } catch {}
      if (res.ok && (!parsed || parsed.ok !== false)) {
        return { ok: true, via: 'apps-script-https' };
      }
      console.error(`[mailer] Apps Script relay failed to ${cleanTo}:`, res.status, body.slice(0, 150));
    } catch (err) {
      console.error(`[mailer] Apps Script relay error to ${cleanTo}:`, err.message);
    }
  }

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

export function getTicketRecipients(ticket) {
  const seen = new Set();
  const recipients = [];

  const leaderEmail = String(ticket.userEmail || '').trim().toLowerCase();
  if (isValidEmail(leaderEmail)) {
    seen.add(leaderEmail);
    const idx = recipients.length;
    recipients.push({
      name: ticket.userName || ticket.members?.[0] || 'Team Leader',
      email: leaderEmail,
      isLeader: true,
      index: idx,
      participantCode: `${ticket.code}-P${idx + 1}`,
    });
  }

  const members = Array.isArray(ticket.members) ? ticket.members : [];
  const memberEmails = Array.isArray(ticket.memberEmails) ? ticket.memberEmails : [];
  const maxLen = Math.max(members.length, memberEmails.length);

  for (let i = 0; i < maxLen; i++) {
    const email = String(memberEmails[i] || '').trim().toLowerCase();
    if (!isValidEmail(email) || seen.has(email)) continue;
    seen.add(email);
    const idx = recipients.length;
    recipients.push({
      name: members[i] || `Team Member ${i + 1}`,
      email,
      isLeader: false,
      index: idx,
      participantCode: `${ticket.code}-P${idx + 1}`,
    });
  }

  return recipients;
}

/**
 * 1. Send 6-digit OTP email for password reset.
 */
export async function sendOtpEmail(email, otp) {
  const safeOtp = escapeHtml(otp);
  const html = wrapOfficialLayout({
    preheader: `INCEPTA password reset code: ${otp} (expires in 10 minutes)`,
    eyebrow: 'PASSWORD RESET • VYOMA & UniCS',
    title: 'Reset your INCEPTA password',
    subtitle:
      'Use the one-time verification code below on the Reset Password screen to set a new password.',
    bodyHtml: `
      <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#374151;">
        We received a request to reset the password for your INCEPTA account. Enter this 6-digit OTP to continue:
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px;">
        <tr>
          <td align="center" style="background-color:#FAF9F6;border:1px solid #E5E0D8;border-radius:10px;padding:18px;">
            <span style="font-family:'SFMono-Regular',Consolas,monospace;font-size:32px;font-weight:700;letter-spacing:8px;color:#111827;">${safeOtp}</span>
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:13px;color:#57534E;">This code expires in <strong>10 minutes</strong>. If you did not request a password reset, you can safely ignore this message.</p>
    `,
  });
  return sendMail({
    to: email,
    subject: `INCEPTA Password Reset — ${otp} is your OTP`,
    text: `INCEPTA Password Reset\n\nYour 6-digit OTP is: ${otp}\nThis code expires in 10 minutes. If you did not request a password reset, please ignore this email.\n\n— Organized by VYOMA & UniCS Forum, BIET Davangere`,
    html,
    attachments: getLogoAttachments(),
  });
}

/**
 * 2. Send pending-payment registration confirmation email to the Team Leader only
 *    (conserves daily SMTP quota; 3-Day QR Passes & E-Certificates go to every member).
 */
export async function sendTeamRegistrationEmail(ev, ticket) {
  const allRecipients = getTicketRecipients(ticket);
  if (!allRecipients.length) return { sent: 0, total: 0 };

  const eventTitle = escapeHtml(ev?.title || ticket.eventTitle || 'INCEPTA');
  const teamName = escapeHtml(ticket.teamName);
  const code = escapeHtml(ticket.code);
  const membersList = (ticket.members || []).map(escapeHtml).join(', ');
  const isConfirmed = ticket.status === 'confirmed';
  const fee = ticket.visitorType === 'outsider' ? ev?.outsiderFee || 0 : ev?.studentFee || 0;

  const isVolunteerCert = approvedTpl?.category === 'volunteer';
  const emailTitle = isVolunteerCert ? 'Certificate of Appreciation — Volunteer' : 'Certificate of Participation';
  const thankYouNote = isVolunteerCert
    ? `Thank you sincerely for your dedication, time, and tireless support as a volunteer in making <strong>${eventTitle}</strong> (${eventDate}) a grand success.`
    : `Thank you for being a valued part of <strong>${eventTitle}</strong> (${eventDate}) with team <strong>${teamName}</strong>. We truly appreciate your enthusiasm, creativity, and participation.`;

  let sent = 0;
  const issuedCerts = [];
  for (const r of allRecipients) {
    const safeName = escapeHtml(r.name);
    const isLeader = Boolean(r.isLeader);
    const leaderPending = isLeader && !isConfirmed;

    const statusLabel = leaderPending
      ? `Waiting for Payment Confirmation (₹${fee})`
      : 'Confirmed — Welcome to INCEPTA';
    const statusBg = leaderPending ? '#FFFBEB' : '#ECFDF5';
    const statusColor = leaderPending ? '#92400E' : '#065F46';

    const eyebrow = leaderPending
      ? 'WELCOME • PAYMENT CONFIRMATION PENDING'
      : 'WELCOME & REGISTRATION CONFIRMED • VYOMA & UniCS';
    const subtitle = leaderPending
      ? 'Your team registration is recorded. Please wait for payment confirmation.'
      : `Your registration in team ${ticket.teamName} (${ticket.code}) is confirmed.`;
    const verifyUrl = `${process.env.APP_BASE_URL || 'https://incepta.vyoma.cc.cd'}/verify?code=${encodeURIComponent(ticket.code)}`;
    const memberVerifyNote = isLeader
      ? ` Team Verification Link (Backup for all members): ${verifyUrl}`
      : ` Verify your registration anytime: ${verifyUrl}`;
    const footerNote = (leaderPending
      ? `Please wait for payment confirmation. Once our Treasurer verifies your UPI payment (note: ${teamName} / ${code}), each team member will receive their individual 3-Day QR Pass by email.`
      : 'Welcome to INCEPTA! Your registration is confirmed and your individual 3-Day QR Pass will arrive shortly.') + memberVerifyNote;

    const html = wrapOfficialLayout({
      preheader: leaderPending
        ? `Welcome to INCEPTA — waiting for payment confirmation for ${ticket.teamName} (${ticket.code})`
        : `Welcome to INCEPTA — registration confirmed for ${ticket.teamName} (${ticket.code})`,
      eyebrow,
      title: `Welcome to ${eventTitle}`,
      subtitle: escapeHtml(subtitle),
      bodyHtml: `
        <p style="margin:0 0 12px;">Dear <strong>${safeName}</strong>,</p>
        <p style="margin:0 0 16px;">Welcome to <strong>${eventTitle}</strong>, organized by <strong>VYOMA</strong> &amp; <strong>UniCS Forum</strong> at BIET Davangere. Below is a summary of your team entry:</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #ECE8E1;border-radius:10px;overflow:hidden;margin:14px 0;">
          <tr style="background-color:#FAF9F6;">
            <td style="padding:10px 14px;font-size:12px;color:#78716C;width:36%;">Team Name</td>
            <td style="padding:10px 14px;font-size:13px;font-weight:700;color:#111827;">${teamName}</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;font-size:12px;color:#78716C;border-top:1px solid #ECE8E1;">Team ID / Code</td>
            <td style="padding:10px 14px;font-family:monospace;font-size:14px;font-weight:700;color:#9A3412;border-top:1px solid #ECE8E1;">${code}</td>
          </tr>
          <tr style="background-color:#FAF9F6;">
            <td style="padding:10px 14px;font-size:12px;color:#78716C;border-top:1px solid #ECE8E1;">Team Members</td>
            <td style="padding:10px 14px;font-size:13px;color:#111827;border-top:1px solid #ECE8E1;">${membersList}</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;font-size:12px;color:#78716C;border-top:1px solid #ECE8E1;">Dates &amp; Time</td>
            <td style="padding:10px 14px;font-size:13px;color:#111827;border-top:1px solid #ECE8E1;">${escapeHtml(EVENT_SCHEDULE_LABEL)}</td>
          </tr>
          <tr style="background-color:#FAF9F6;">
            <td style="padding:10px 14px;font-size:12px;color:#78716C;border-top:1px solid #ECE8E1;">Venue</td>
            <td style="padding:10px 14px;font-size:13px;color:#111827;border-top:1px solid #ECE8E1;">${escapeHtml(ev?.venueName || 'SSM Culture Hall, BIET Davangere')}</td>
          </tr>
          <tr style="background-color:${statusBg};">
            <td style="padding:10px 14px;font-size:12px;color:${statusColor};border-top:1px solid #ECE8E1;">Status</td>
            <td style="padding:10px 14px;font-size:13px;font-weight:700;color:${statusColor};border-top:1px solid #ECE8E1;">${escapeHtml(statusLabel)}</td>
          </tr>
        </table>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px 0 8px;">
          <tr>
            <td class="btn-col" style="background-color:#111827;border-radius:8px;">
              <a href="${PORTAL_URL}/tickets" class="btn-link" style="display:inline-block;padding:11px 20px;font-size:13px;font-weight:600;color:#FFFFFF;text-decoration:none;">Open My Pass Portal &rarr;</a>
            </td>
          </tr>
        </table>
        <p style="margin:10px 0 0;font-size:13px;color:#57534E;">
          ${footerNote}
        </p>
      `,
    });

    const subject = leaderPending
      ? `INCEPTA Welcome & Payment Confirmation Pending — ${ticket.teamName} (${ticket.code})`
      : `Welcome to INCEPTA — Registration Confirmed (${ticket.teamName} • ${ticket.code})`;
    const textBody = leaderPending
      ? `Dear ${r.name},\n\nWelcome to ${ev?.title || 'INCEPTA'} (Organized by VYOMA & UniCS Forum, BIET Davangere)!\n\nTeam: ${ticket.teamName}\nTeam ID: ${ticket.code}\nDates & Time: ${EVENT_SCHEDULE_LABEL}\nMembers: ${(ticket.members || []).join(', ')}\nStatus: ${statusLabel}\n\nPlease wait for payment confirmation. Once verified, you and your team will receive your QR passes.\n\nOpen your pass portal: ${PORTAL_URL}/tickets`
      : `Dear ${r.name},\n\nWelcome to ${ev?.title || 'INCEPTA'} (Organized by VYOMA & UniCS Forum, BIET Davangere)!\n\nYour registration is confirmed!\nTeam: ${ticket.teamName}\nTeam ID: ${ticket.code}\nDates & Time: ${EVENT_SCHEDULE_LABEL}\nMembers: ${(ticket.members || []).join(', ')}\nStatus: ${statusLabel}\n\nOpen your pass portal: ${PORTAL_URL}/tickets`;

    const res = await sendMail({
      to: r.email,
      subject,
      text: textBody,
      html,
      attachments: getLogoAttachments(),
    });
    if (res.ok) sent++;
  }
  return { sent, total: allRecipients.length };
}

export async function sendTeamUpdatedEmail(ev, ticket, changes = [], previousEmails = []) {
  if (!ticket || !Array.isArray(changes) || changes.length === 0) {
    return { sent: 0, total: 0 };
  }
  const currentRecipients = getTicketRecipients(ticket);
  const recipientMap = new Map(
    currentRecipients.map((r) => [r.email.toLowerCase(), r])
  );
  for (const prevEm of previousEmails) {
    const clean = String(prevEm || '').trim().toLowerCase();
    if (clean && !recipientMap.has(clean)) {
      recipientMap.set(clean, { name: 'Participant', email: clean, isLeader: false });
    }
  }
  const allRecipients = Array.from(recipientMap.values());
  if (!allRecipients.length) return { sent: 0, total: 0 };

  const eventTitle = escapeHtml(ev?.title || ticket.eventTitle || 'INCEPTA');
  const teamName = escapeHtml(ticket.teamName);
  const code = escapeHtml(ticket.code);
  const membersList = (ticket.members || []).map(escapeHtml).join(', ');
  const changesHtml = changes
    .map((c) => `<li style="margin:4px 0;color:#111827;">${escapeHtml(c)}</li>`)
    .join('');
  const changesText = changes.map((c) => `- ${c}`).join('\n');

  let sent = 0;
  const issuedCerts = [];
  for (const r of allRecipients) {
    const safeName = escapeHtml(r.name);
    const html = wrapOfficialLayout({
      preheader: `Team details updated for ${ticket.teamName} (${ticket.code})`,
      eyebrow: 'TEAM RECORD UPDATED • ADMIN NOTIFICATION',
      title: 'Team Details Updated',
      subtitle: `${teamName} (${code}) — ${eventTitle}`,
      bodyHtml: `
        <p style="margin:0 0 12px;">Dear <strong>${safeName}</strong>,</p>
        <p style="margin:0 0 12px;">The following changes have occurred on your team registration for <strong>${eventTitle}</strong> by the Superadmin:</p>
        <ul style="margin:0 0 16px;padding-left:20px;font-size:13px;">
          ${changesHtml}
        </ul>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #ECE8E1;border-radius:10px;overflow:hidden;margin:14px 0;">
          <tr style="background-color:#FAF9F6;">
            <td style="padding:10px 14px;font-size:12px;color:#78716C;width:36%;">Team Name</td>
            <td style="padding:10px 14px;font-size:13px;font-weight:700;color:#111827;">${teamName}</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;font-size:12px;color:#78716C;border-top:1px solid #ECE8E1;">Team ID / Code</td>
            <td style="padding:10px 14px;font-family:monospace;font-size:14px;font-weight:700;color:#9A3412;border-top:1px solid #ECE8E1;">${code}</td>
          </tr>
          <tr style="background-color:#FAF9F6;">
            <td style="padding:10px 14px;font-size:12px;color:#78716C;border-top:1px solid #ECE8E1;">Team Members</td>
            <td style="padding:10px 14px;font-size:13px;color:#111827;border-top:1px solid #ECE8E1;">${membersList}</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;font-size:12px;color:#78716C;border-top:1px solid #ECE8E1;">Status</td>
            <td style="padding:10px 14px;font-size:13px;font-weight:700;color:#111827;border-top:1px solid #ECE8E1;">${escapeHtml(String(ticket.status || '').toUpperCase())}</td>
          </tr>
        </table>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px 0 8px;">
          <tr>
            <td class="btn-col" style="background-color:#111827;border-radius:8px;">
              <a href="${PORTAL_URL}/tickets" class="btn-link" style="display:inline-block;padding:11px 20px;font-size:13px;font-weight:600;color:#FFFFFF;text-decoration:none;">View Updated Team Pass &rarr;</a>
            </td>
          </tr>
        </table>
      `,
    });

    const subject = `INCEPTA Team Update Notice — ${ticket.teamName} (${ticket.code})`;
    const textBody = `Dear ${r.name},\n\nThe following changes have occurred on your team registration for ${ev?.title || 'INCEPTA'}:\n${changesText}\n\nUpdated Summary:\nTeam: ${ticket.teamName}\nTeam ID: ${ticket.code}\nMembers: ${(ticket.members || []).join(', ')}\nStatus: ${String(ticket.status || '').toUpperCase()}\n\nView your pass: ${PORTAL_URL}/tickets`;

    const res = await sendMail({
      to: r.email,
      subject,
      text: textBody,
      html,
      attachments: getLogoAttachments(),
    });
    if (res.ok) sent++;
  }
  return { sent, total: allRecipients.length };
}

/**
 * 3. Send Official Welcome + Individual 3-Day Pass email (with inline + attached QR PNG) to each participant.
 */
export async function sendIndividualPassesForTicket(ev, ticket) {
  const recipients = getTicketRecipients(ticket);
  if (!recipients.length) return { sent: 0, total: 0 };

  const eventTitle = escapeHtml(ev?.title || ticket.eventTitle || 'INCEPTA');
  const teamName = escapeHtml(ticket.teamName);
  const code = escapeHtml(ticket.code);
  const eventDate = escapeHtml(EVENT_SCHEDULE_LABEL);
  const venue = escapeHtml(ev?.venueName || 'SSM Culture Hall, BIET Davangere');
  const room = escapeHtml(ticket.assignedRoom || ev?.venueName || 'Assigned at Check-In');
  const seat = escapeHtml(ticket.seatNumber || 'Assigned at Desk');
  const membersList = (ticket.members || []).map(escapeHtml).join(', ');

  const rounds =
    Array.isArray(ev?.rounds) && ev.rounds.length > 0
      ? ev.rounds
      : [
          { title: 'Creative Design Challenge', type: 'Canva', durationMinutes: 40 },
          { title: 'C Programming Quiz', type: 'HackerRank', durationMinutes: 30 },
          { title: 'LinkedIn & Team Photo Session', type: 'On-Site', durationMinutes: 20 },
          { title: 'Frontend Website Building', type: 'Google AI Studio', durationMinutes: 60 },
        ];

  let roundCounter = 0;
  const roadmapRowsHtml = rounds
    .map((rnd, idx) => {
      const bg = idx % 2 === 0 ? 'background-color:#FAF9F6;' : '';
      const borderTop = idx > 0 ? 'border-top:1px solid #ECE8E1;' : '';
      const isSession = /session/i.test(rnd.title || '');
      if (!isSession) roundCounter += 1;
      const label = isSession ? 'Session' : `Round ${roundCounter}`;
      const dur = rnd.durationMinutes ? ` (${rnd.durationMinutes} mins)` : '';
      return `<tr style="${bg}">
        <td style="padding:9px 12px;font-weight:700;color:#9A3412;width:24%;${borderTop}">${escapeHtml(label)}</td>
        <td style="padding:9px 12px;color:#292524;${borderTop}">${escapeHtml(rnd.title)} &bull; <strong>${escapeHtml(rnd.type || 'Event')}</strong>${escapeHtml(dur)}</td>
      </tr>`;
    })
    .join('');

  const isVolunteerCert = approvedTpl?.category === 'volunteer';
  const emailTitle = isVolunteerCert ? 'Certificate of Appreciation — Volunteer' : 'Certificate of Participation';
  const thankYouNote = isVolunteerCert
    ? `Thank you sincerely for your dedication, time, and tireless support as a volunteer in making <strong>${eventTitle}</strong> (${eventDate}) a grand success.`
    : `Thank you for being a valued part of <strong>${eventTitle}</strong> (${eventDate}) with team <strong>${teamName}</strong>. We truly appreciate your enthusiasm, creativity, and participation.`;

  let sent = 0;
  const issuedCerts = [];
  for (const r of recipients) {
    const safeName = escapeHtml(r.name);
    const safeEmail = escapeHtml(r.email);
    const roleLabel = r.isLeader ? 'Team Leader' : 'Team Member';
    const participantCode = r.participantCode || `${ticket.code}-P${(r.index ?? 0) + 1}`;
    const safeParticipantCode = escapeHtml(participantCode);
    const qrFilename = `INCEPTA-3Day-Pass-${participantCode}.png`;

    // Unique per-participant QR containing participant name, email, team name, team ID, dates, and time
    const qrPayload = JSON.stringify({
      participantCode,
      code: ticket.code,
      teamId: ticket.code,
      teamName: ticket.teamName,
      eventId: ticket.eventId,
      name: r.name,
      email: r.email,
      dates: EVENT_SCHEDULE_DATES,
      time: EVENT_SCHEDULE_TIME,
    });
    const qrBuffer = await QRCode.toBuffer(qrPayload, {
      width: 360,
      margin: 2,
      color: { dark: '#111827', light: '#FFFFFF' },
    });

    const html = wrapOfficialLayout({
      preheader: `Welcome to INCEPTA, ${r.name}. Your unique 3-Day QR Pass (${participantCode}) is attached.`,
      eyebrow: 'OFFICIAL WELCOME & 3-DAY PASS • VYOMA & UniCS',
      title: `Welcome to ${eventTitle}, ${r.name}`,
      subtitle: 'Your payment is verified. Your unique personal 3-Day Event Pass is attached below.',
      bodyHtml: `
        <p style="margin:0 0 12px;">Dear <strong>${safeName}</strong>,</p>
        <p style="margin:0 0 18px;">
          On behalf of <strong>VYOMA</strong>, <strong>UniCS Forum</strong>, and <strong>Bapuji Institute of Engineering &amp; Technology (BIET), Davangere</strong>, we are pleased to officially welcome you to <strong>${eventTitle} &mdash; <em>The Beginning of the Brilliance</em></strong>.
        </p>

        <!-- Responsive Pass Summary + QR Card -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAF9F6;border:1px solid #E5E0D8;border-radius:12px;overflow:hidden;margin:0 0 20px;">
          <tr>
            <td style="padding:20px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td valign="top" class="stack-col" style="padding-right:16px;">
                    <span style="display:inline-block;padding:3px 9px;border-radius:999px;background-color:#ECFDF5;color:#065F46;font-size:11px;font-weight:700;letter-spacing:0.5px;">
                      CONFIRMED &bull; 3-DAY PERSONAL PASS
                    </span>
                    <h2 style="margin:10px 0 2px;font-family:Georgia,'Times New Roman',serif;font-size:21px;color:#111827;">${safeName}</h2>
                    <div style="font-size:12px;color:#57534E;margin-bottom:4px;">${safeEmail}</div>
                    <div style="font-size:13px;color:#57534E;margin-bottom:14px;">${roleLabel} &bull; <strong>${teamName}</strong> (${code})</div>

                    <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#78716C;">Unique Participant Pass ID</div>
                    <div style="font-family:'SFMono-Regular',Consolas,monospace;font-size:20px;font-weight:700;letter-spacing:1.5px;color:#9A3412;margin-bottom:12px;">
                      ${safeParticipantCode}
                    </div>

                    <div style="font-size:12px;color:#44403C;line-height:1.65;">
                      <strong>When:</strong> ${eventDate}<br />
                      <strong>Where:</strong> ${venue}<br />
                      <strong>Assigned Hall / Seat:</strong> ${room} (${seat})<br />
                      ${membersList ? `<strong>Team Roster:</strong> ${membersList}` : ''}
                    </div>
                  </td>
                  <td width="166" valign="middle" align="center" class="qr-col" style="background-color:#FFFFFF;border:1px solid #E5E0D8;border-radius:10px;padding:10px;">
                    <img src="cid:incepta-pass-qr" alt="QR Pass ${safeParticipantCode}" width="136" height="136" style="display:block;border:0;margin:0 auto;" />
                    <div style="margin-top:6px;font-size:10px;font-weight:700;color:#111827;">08, 09 &amp; 10 Dec 2026</div>
                    <div style="margin-top:2px;font-size:10px;color:#9A3412;font-weight:600;">02:00 PM &ndash; 04:00 PM</div>
                  </td>
                </tr>
              </table>

              <!-- 3-Day Coverage Pills -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;border-top:1px solid #E5E0D8;padding-top:12px;">
                <tr>
                  <td align="center" class="pill-col" style="padding:6px 4px;font-size:11px;font-weight:600;color:#292524;background-color:#FFFFFF;border:1px solid #E5E0D8;border-radius:6px;">
                    Day 1 &bull; 08 Dec (2&ndash;4 PM)
                  </td>
                  <td width="8" class="pill-gap"></td>
                  <td align="center" class="pill-col" style="padding:6px 4px;font-size:11px;font-weight:600;color:#292524;background-color:#FFFFFF;border:1px solid #E5E0D8;border-radius:6px;">
                    Day 2 &bull; 09 Dec (2&ndash;4 PM)
                  </td>
                  <td width="8" class="pill-gap"></td>
                  <td align="center" class="pill-col" style="padding:6px 4px;font-size:11px;font-weight:600;color:#292524;background-color:#FFFFFF;border:1px solid #E5E0D8;border-radius:6px;">
                    Day 3 &bull; 10 Dec (2&ndash;4 PM)
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>

        <!-- Interactive Action Buttons -->
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 22px;">
          <tr>
            <td class="btn-col" style="background-color:#111827;border-radius:8px;">
              <a href="${PORTAL_URL}/tickets" class="btn-link" style="display:inline-block;padding:11px 18px;font-size:13px;font-weight:600;color:#FFFFFF;text-decoration:none;">View Digital Pass</a>
            </td>
          </tr>
        </table>

        <!-- Competition Roadmap -->
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;color:#78716C;margin-bottom:8px;">
          Competition Roadmap &amp; Preparation
        </div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #ECE8E1;border-radius:10px;overflow:hidden;font-size:12.5px;">
          ${roadmapRowsHtml}
        </table>

        <p style="margin:16px 0 0;font-size:12.5px;color:#57534E;">
          Your unique personal QR pass file (<strong>${escapeHtml(qrFilename)}</strong>) is attached to this email for offline check-in. Please ensure your Canva, HackerRank, LinkedIn, and Google accounts are signed in before arrival.
        </p>
      `,
    });

    const res = await sendMail({
      to: r.email,
      subject: `Welcome to INCEPTA — Your Unique 3-Day QR Pass (${participantCode})`,
      text: `Dear ${r.name},\n\nWelcome to INCEPTA — The Beginning of the Brilliance (Organized by VYOMA & UniCS Forum, BIET Davangere)!\n\nYour payment is verified and your unique personal 3-Day Pass is attached (${qrFilename}).\n\nParticipant: ${r.name} (${r.email}) • ${roleLabel}\nTeam: ${ticket.teamName} (Team ID: ${ticket.code})\nUnique Pass ID: ${participantCode}\nDates & Time: ${EVENT_SCHEDULE_LABEL}\nVenue: ${ev?.venueName || 'SSM Culture Hall, BIET Davangere'}\nAssigned Hall/Seat: ${ticket.assignedRoom || ev?.venueName || 'Assigned at Check-In'} (${ticket.seatNumber || 'Assigned at Desk'})\nValidity: 08 Dec, 09 Dec & 10 Dec 2026 (2:00 PM – 4:00 PM daily)\n\nView pass online: ${PORTAL_URL}/tickets\nSupport: incepta@bietdvg.edu`,
      html,
      attachments: [
        ...getLogoAttachments(),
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
    issuedCerts.push({
      certId,
      recipientName: r.name,
      role: approvedTpl?.category || 'participation',
      teamName: ticket.teamName || '',
      teamCode: ticket.code || '',
      eventTitle: event?.title || 'INCEPTA 2026',
      issuedAt: new Date().toISOString(),
    });
  }
  return { sent, total: recipients.length, issuedCerts };
}

/**
 * 4. Send personalized E-Certificates to all participants on a ticket.
 */
async function buildPersonalizedCertificate(templateUrl, participantName, certId = '', verifyUrl = '', templateCategory = '') {
  const isSpecial = templateCategory === 'special';
  const nameYPct = isSpecial ? '58.5%' : '64.5%';
  const nameYFactor = isSpecial ? 0.415 : 0.355;
  if (!templateUrl || !participantName) return null;
  try {
    let mime = '';
    let bytes = null;
    if (templateUrl.startsWith('data:')) {
      const m = templateUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!m) return null;
      mime = m[1].toLowerCase();
      bytes = Buffer.from(m[2], 'base64');
    } else if (templateUrl.startsWith('https://')) {
      const r = await fetch(templateUrl, { signal: AbortSignal.timeout(10_000) });
      if (!r.ok) return null;
      mime = (r.headers.get('content-type') || '').toLowerCase();
      bytes = Buffer.from(await r.arrayBuffer());
    } else {
      return null;
    }

    if (mime.includes('pdf') || templateUrl.toLowerCase().endsWith('.pdf')) {
      try {
        const pdfImg = sharp(bytes, { density: 300 });
        const meta = await pdfImg.metadata();
        const width = meta.width || 1600;
        const height = meta.height || 1131;
        const baseFontSize = Math.max(22, Math.min(48, Math.round(width * 0.03)));
        const lenScale = participantName.length > 22 ? Math.max(0.68, 22 / participantName.length) : 1;
        const fontSize = Math.round(baseFontSize * lenScale);
        const safeText = escapeHtml(participantName);
        const safeCertId = certId ? escapeHtml(`Certificate ID: ${certId}`) : '';
        const idFontSize = Math.max(12, Math.min(20, Math.round(width * 0.012)));
        const svgOverlay = Buffer.from(
          `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">` +
            `<text x="50%" y="${nameYPct}" text-anchor="middle" dominant-baseline="central" ` +
            `font-family="'Times New Roman', Georgia, serif" font-weight="500" ` +
            `font-size="${fontSize}" fill="#332922">${safeText}</text>` +
            (safeCertId
              ? `<text x="50%" y="96.5%" text-anchor="middle" dominant-baseline="central" ` +
                `font-family="monospace" font-weight="600" ` +
                `font-size="${idFontSize}" fill="#4A4036">${safeCertId}</text>`
              : '') +
          `</svg>`
        );
        const compositeLayers = [{ input: svgOverlay, top: 0, left: 0 }];
        if (verifyUrl) {
          const qrSize = Math.max(75, Math.min(115, Math.round(width * 0.068)));
      const qrBuffer = await QRCode.toBuffer(verifyUrl, {
        width: qrSize,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#2B241F', light: '#00000000' },
      });
          const margin = Math.round(width * 0.085);
          compositeLayers.push({
            input: qrBuffer,
            top: Math.max(0, Math.round(height * 0.45)),
            left: Math.max(0, width - qrSize - margin),
          });
        }
        const pngBuffer = await pdfImg
          .composite(compositeLayers)
          .png({ compressionLevel: 9 })
          .toBuffer();
        return {
          buffer: pngBuffer,
          ext: 'png',
          contentType: 'image/png',
        };
      } catch {
        const pdfDoc = await PDFDocument.load(bytes);
        const page = pdfDoc.getPages()[0];
        if (!page) return null;
        const font = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
        const { width, height } = page.getSize();
        const basePdfFont = Math.max(16, Math.min(28, Math.round(width * 0.03)));
        const pdfScale = participantName.length > 22 ? Math.max(0.68, 22 / participantName.length) : 1;
        const fontSize = Math.round(basePdfFont * pdfScale);
        const textWidth = font.widthOfTextAtSize(participantName, fontSize);
        page.drawText(participantName, {
          x: Math.max(24, (width - textWidth) / 2),
          y: height * nameYFactor,
          size: fontSize,
          font,
          color: rgb(0.17, 0.14, 0.12),
        });
        if (certId) {
          const idLabel = `Certificate ID: ${certId}`;
          const idSize = Math.max(8, Math.min(12, Math.round(width * 0.012)));
          const idWidth = font.widthOfTextAtSize(idLabel, idSize);
          page.drawText(idLabel, {
            x: Math.max(24, (width - idWidth) / 2),
            y: height * 0.035,
            size: idSize,
            font,
            color: rgb(0.29, 0.25, 0.21),
          });
        }
        if (verifyUrl) {
          const qrBuffer = await QRCode.toBuffer(verifyUrl, {
            width: 120,
            margin: 1,
            color: { dark: '#2B241F', light: '#00000000' },
          });
          const qrImg = await pdfDoc.embedPng(qrBuffer);
          const qrSize = Math.max(48, Math.min(78, Math.round(width * 0.068)));
          page.drawImage(qrImg, {
            x: width - qrSize - Math.round(width * 0.085),
            y: Math.round(height * 0.43),
            width: qrSize,
            height: qrSize,
          });
        }
        return {
          buffer: Buffer.from(await pdfDoc.save()),
          ext: 'pdf',
          contentType: 'application/pdf',
        };
      }
    }

    // Lossless full-resolution PNG output for PNG/JPG templates
    const meta = await sharp(bytes).metadata();
    const width = meta.width || 1600;
    const height = meta.height || 1131;
    const baseFontSize = Math.max(22, Math.min(48, Math.round(width * 0.03)));
    const lenScale = participantName.length > 22 ? Math.max(0.68, 22 / participantName.length) : 1;
    const fontSize = Math.round(baseFontSize * lenScale);
    const safeText = escapeHtml(participantName);
    const safeCertId = certId ? escapeHtml(`Certificate ID: ${certId}`) : '';
    const idFontSize = Math.max(12, Math.min(20, Math.round(width * 0.012)));
    const svgOverlay = Buffer.from(
      `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">` +
        `<text x="50%" y="${nameYPct}" text-anchor="middle" dominant-baseline="central" ` +
        `font-family="'Times New Roman', Georgia, serif" font-weight="500" ` +
        `font-size="${fontSize}" fill="#332922">${safeText}</text>` +
        (safeCertId
          ? `<text x="50%" y="96.5%" text-anchor="middle" dominant-baseline="central" ` +
            `font-family="monospace" font-weight="600" ` +
            `font-size="${idFontSize}" fill="#4A4036">${safeCertId}</text>`
          : '') +
      `</svg>`
    );
    const compositeLayers = [{ input: svgOverlay, top: 0, left: 0 }];
    if (verifyUrl) {
      const qrSize = Math.max(75, Math.min(115, Math.round(width * 0.068)));
      const qrBuffer = await QRCode.toBuffer(verifyUrl, {
            width: qrSize,
            margin: 1,
            color: { dark: '#2B241F', light: '#00000000' },
          });
      const margin = Math.round(width * 0.085);
      compositeLayers.push({
        input: qrBuffer,
        top: Math.max(0, Math.round(height * 0.45)),
        left: Math.max(0, width - qrSize - margin),
      });
    }
    const pngBuffer = await sharp(bytes)
      .composite(compositeLayers)
      .png({ compressionLevel: 9 })
      .toBuffer();
    return {
      buffer: pngBuffer,
      ext: 'png',
      contentType: 'image/png',
    };
  } catch (err) {
    console.warn('[mailer] Certificate personalization failed:', err?.message || err);
    return null;
  }
}

export async function sendCertificatesForTicket(ev, ticket, templateOverride = null) {
  const recipients = getTicketRecipients(ticket);
  if (!recipients.length) return { sent: 0, total: 0 };

  const eventTitle = escapeHtml(ev?.title || ticket.eventTitle || 'INCEPTA');
  const teamName = escapeHtml(ticket.teamName);
  const eventDate = escapeHtml(EVENT_SCHEDULE_LABEL);

  const approvedReqs = (ev?.certificateRequests || []).filter(
    (req) => req.status === 'approved' && Array.isArray(req.teamCodes) && req.teamCodes.includes(ticket.code)
  );
  const matchedTplId = approvedReqs[0]?.templateId;
  const approvedTpl =
    templateOverride ||
    (matchedTplId && (ev?.certificateTemplates || []).find((t) => t.id === matchedTplId && t.status === 'approved')) ||
    (ev?.certificateTemplates || []).find((t) => t.status === 'approved') ||
    null;

  const isVolunteerCert = approvedTpl?.category === 'volunteer';
  const emailTitle = isVolunteerCert ? 'Certificate of Appreciation — Volunteer' : 'Certificate of Participation';
  const thankYouNote = isVolunteerCert
    ? `Thank you sincerely for your dedication, time, and tireless support as a volunteer in making <strong>${eventTitle}</strong> (${eventDate}) a grand success.`
    : `Thank you for being a valued part of <strong>${eventTitle}</strong> (${eventDate}) with team <strong>${teamName}</strong>. We truly appreciate your enthusiasm, creativity, and participation.`;

  let sent = 0;
  const issuedCerts = [];
  for (let i = 0; i < recipients.length; i++) {
    if (i > 0) {
      await new Promise((r) => setTimeout(r, 12000));
    }
    const r = recipients[i];
    const safeName = escapeHtml(r.name);
    const idHash = crypto.createHash('sha256').update(`${ticket.code}:${r.name}:${i + 1}`).digest();
    const certId = String((idHash.readUInt32BE(0) % 90000000) + 10000000);
    const verifyUrl = `${PORTAL_URL}/verify?code=${encodeURIComponent(certId)}`;
    const certFile = approvedTpl
      ? await buildPersonalizedCertificate(approvedTpl.templateUrl, r.name, certId, verifyUrl, approvedTpl.category || '')
      : null;

    const html = wrapOfficialLayout({
      preheader: `Your official INCEPTA E-Certificate (${certId}) is ready.`,
      eyebrow: 'OFFICIAL E-CERTIFICATE • VYOMA & UniCS',
      title: emailTitle,
      subtitle: 'INCEPTA — The Beginning of the Brilliance • BIET Davangere',
      bodyHtml: `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAF9F6;border:2px solid #D6CFC2;border-top:4px solid #9A3412;border-radius:12px;padding:28px 22px;text-align:center;">
          <tr>
            <td>
              <div style="font-size:11px;font-weight:700;letter-spacing:1.8px;color:#9A3412;text-transform:uppercase;">
                Bapuji Institute of Engineering &amp; Technology &bull; Davangere
              </div>
              <p style="margin:16px 0 6px;font-size:13px;color:#57534E;">This certificate is proudly presented to</p>
              <div style="font-family:Georgia,'Times New Roman',serif;font-size:28px;font-weight:700;color:#111827;border-bottom:2px solid #9A3412;display:inline-block;padding:4px 24px 8px;margin-bottom:14px;">
                ${safeName}
              </div>
              <p style="margin:0 auto 16px;font-size:14px;color:#292524;line-height:1.65;max-width:460px;">
                ${thankYouNote} Organized by <strong>VYOMA</strong> &amp; <strong>UniCS Forum</strong>, BIET Davangere.
              </p>
              <div style="margin:0 auto 14px;max-width:440px;background-color:#F3EFE8;border:1px solid #E5E0D8;border-radius:8px;padding:10px 14px;font-size:12px;color:#292524;line-height:1.5;">
                &#128206; <strong>Your official high-resolution E-Certificate (PNG) is attached to this email.</strong> Please download and save it for your records.
              </div>
              <div style="font-family:'SFMono-Regular',Consolas,monospace;font-size:11px;color:#57534E;padding-top:12px;border-top:1px solid #E5E0D8;">
                Certificate ID: <strong style="color:#111827;">${escapeHtml(certId)}</strong> &nbsp;|&nbsp; Verified by VYOMA &amp; UniCS
              </div>
            </td>
          </tr>
        </table>
        <table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:18px auto 0;">
          <tr>
            <td class="btn-col" style="background-color:#9A3412;border-radius:8px;">
              <a href="${PORTAL_URL}/verify?code=${encodeURIComponent(certId)}" class="btn-link" style="display:inline-block;padding:11px 22px;font-size:13px;font-weight:600;color:#FFFFFF;text-decoration:none;">Verify Certificate &rarr;</a>
            </td>
          </tr>
        </table>
      `,
    });

    const attachments = [...getLogoAttachments()];
    if (certFile) {
      const safeFile = r.name.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'Participant';
      attachments.push({
        filename: `${safeFile}_INCEPTA_Certificate.${certFile.ext}`,
        content: certFile.buffer,
        contentType: certFile.contentType,
      });
    }

    const res = await sendMail({
      to: r.email,
      subject: `INCEPTA E-Certificate — ${r.name} (${certId})`,
      text: `Congratulations ${r.name}!\n\nYou have been awarded an official E-Certificate for participating in ${ev?.title || 'INCEPTA'} (Team: ${ticket.teamName}), organized by VYOMA & UniCS Forum at BIET Davangere.\n\nCertificate ID: ${certId}\nDownload anytime: ${PORTAL_URL}/tickets\nSupport: incepta@bietdvg.edu`,
      html,
      attachments,
    });
    if (res.ok) sent++;
    issuedCerts.push({
      certId,
      recipientName: r.name,
      role: approvedTpl?.category || 'participation',
      teamName: ticket.teamName || '',
      teamCode: ticket.code || '',
      eventTitle: event?.title || 'INCEPTA 2026',
      issuedAt: new Date().toISOString(),
    });
  }
  return { sent, total: recipients.length, issuedCerts };
}

export async function sendBroadcastEmail({
  recipients,
  subject,
  message,
  eventTitle,
  onBatchSent,
}) {
  const list = Array.isArray(recipients) ? recipients : [];
  const cleanTitle = String(eventTitle || 'INCEPTA').trim();
  const cleanSubject = String(subject || '').trim();
  const cleanMessage = String(message || '').trim();
  const formattedBody = escapeHtml(cleanMessage).replace(/\r?\n/g, '<br />');

  const html = wrapOfficialLayout({
    preheader: cleanSubject,
    eyebrow: 'OFFICIAL ANNOUNCEMENT • VYOMA & UniCS',
    title: escapeHtml(cleanSubject),
    subtitle: `${escapeHtml(cleanTitle)} — BIET Davangere`,
    bodyHtml: `
      <div style="font-size:14px;line-height:1.7;color:#1F2937;background-color:#FAF9F6;border:1px solid #E5E0D8;border-radius:10px;padding:20px 22px;">
        ${formattedBody}
      </div>
      <table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:20px auto 0;">
        <tr>
          <td class="btn-col" style="background-color:#111827;border-radius:8px;">
            <a href="${PORTAL_URL}" class="btn-link" style="display:inline-block;padding:11px 20px;font-size:13px;font-weight:600;color:#FFFFFF;text-decoration:none;">Open INCEPTA Portal &rarr;</a>
          </td>
        </tr>
      </table>
    `,
  });

  const isVolunteerCert = approvedTpl?.category === 'volunteer';
  const emailTitle = isVolunteerCert ? 'Certificate of Appreciation — Volunteer' : 'Certificate of Participation';
  const thankYouNote = isVolunteerCert
    ? `Thank you sincerely for your dedication, time, and tireless support as a volunteer in making <strong>${eventTitle}</strong> (${eventDate}) a grand success.`
    : `Thank you for being a valued part of <strong>${eventTitle}</strong> (${eventDate}) with team <strong>${teamName}</strong>. We truly appreciate your enthusiasm, creativity, and participation.`;

  let sent = 0;
  const issuedCerts = [];
  const BATCH_SIZE = 5;
  const textBody = `${cleanMessage}\n\n---\n${cleanTitle} • VYOMA & UniCS Forum, BIET Davangere\nPortal: ${PORTAL_URL}\nSupport: incepta@bietdvg.edu`;
  const logoAttachments = getLogoAttachments();
  for (let i = 0; i < list.length; i += BATCH_SIZE) {
    const batch = list.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map((email) =>
        sendMail({
          to: email,
          subject: cleanSubject,
          text: textBody,
          html,
          attachments: logoAttachments,
        })
      )
    );
    const batchSent = [];
    for (let idx = 0; idx < results.length; idx++) {
      const r = results[idx];
      if (r.status === 'fulfilled' && r.value?.ok) {
        sent++;
        batchSent.push(batch[idx]);
      }
    }
    if (batchSent.length > 0 && typeof onBatchSent === 'function') {
      try {
        await onBatchSent(batchSent);
      } catch (err) {
        console.warn('[mailer] onBatchSent callback failed:', err?.message || err);
      }
    }
  }
  return { sent, total: list.length };
}
