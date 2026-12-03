import nodemailer from 'nodemailer';
import QRCode from 'qrcode';

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = Number(process.env.SMTP_PORT || 465);
const SMTP_USER = (process.env.SMTP_USER || 'incepta@bietdvg.edu').trim();
const SMTP_PASS = (process.env.SMTP_PASS || '').replace(/\s+/g, '').trim();
const EMAIL_FROM = process.env.EMAIL_FROM || `INCEPTA • Vyoma <${SMTP_USER}>`;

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

/**
 * Send a single email via Google Workspace SMTP (primary) or Resend API (fallback).
 */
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

/**
 * Collect unique participant { name, email, role } entries for a ticket.
 */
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
  return sendMail({
    to: email,
    subject: `${otp} is your INCEPTA • Vyoma verification code`,
    text: `Your INCEPTA verification code is ${otp}. It expires in 10 minutes. Do not share this code with anyone.`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;background:#07070A;color:#F4E9E4;padding:32px;border-radius:16px;max-width:520px;margin:0 auto;border:1px solid #2A2229;">
        <p style="font-family:monospace;font-size:11px;letter-spacing:2px;color:#E8C4B0;text-transform:uppercase;margin:0;">INCEPTA • VYOMA • BIET DAVANGERE</p>
        <h2 style="margin:10px 0 12px;color:#F2D9A6;">Email Verification Code</h2>
        <p style="font-size:14px;color:#B89AA2;line-height:1.6;">Use the 6-digit code below to verify your email address and complete your INCEPTA registration:</p>
        <div style="margin:20px 0;padding:16px;background:#101015;border:1px solid #E8C4B0;border-radius:12px;text-align:center;font-family:monospace;font-size:30px;font-weight:700;letter-spacing:8px;color:#F2D9A6;">
          ${safeOtp}
        </div>
        <p style="font-size:12px;color:#B89AA2;">This code expires in <strong>10 minutes</strong>. If you did not request this, you can safely ignore this email.</p>
      </div>
    `,
  });
}

/**
 * 2. Send team registration confirmation email to leader & all members.
 */
export async function sendTeamRegistrationEmail(ev, ticket) {
  const recipients = getTicketRecipients(ticket);
  if (!recipients.length) return { sent: 0 };

  const eventTitle = escapeHtml(ev?.title || ticket.eventTitle || 'INCEPTA');
  const teamName = escapeHtml(ticket.teamName);
  const code = escapeHtml(ticket.code);
  const membersList = (ticket.members || []).map(escapeHtml).join(', ');
  const isConfirmed = ticket.status === 'confirmed';
  const fee = ticket.visitorType === 'outsider' ? ev?.outsiderFee || 0 : ev?.studentFee || 0;

  let sent = 0;
  for (const r of recipients) {
    const safeName = escapeHtml(r.name);
    const statusLine = isConfirmed
      ? 'Status: CONFIRMED'
      : `Status: PENDING PAYMENT VERIFICATION (Fee: ₹${fee})`;
    const res = await sendMail({
      to: r.email,
      subject: `[INCEPTA] Team Registration Recorded — ${ticket.teamName} (${ticket.code})`,
      text: `Hello ${r.name},\n\nYour team "${ticket.teamName}" has registered for ${ev?.title || 'INCEPTA'}.\nPass Code: ${ticket.code}\nMembers: ${(ticket.members || []).join(', ')}\n${statusLine}\n\nOnce payment is verified by our Treasurer, your individual 3-Day QR Passes will be emailed to each team member.\n\n— Team Vyoma, BIET Davangere`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;background:#07070A;color:#F4E9E4;padding:32px;border-radius:16px;max-width:580px;margin:0 auto;border:1px solid #2A2229;">
          <p style="font-family:monospace;font-size:11px;letter-spacing:2px;color:#E8C4B0;text-transform:uppercase;margin:0;">INCEPTA • VYOMA • BIET DAVANGERE</p>
          <h2 style="margin:10px 0 8px;color:#F2D9A6;">Team Registration Recorded</h2>
          <p style="font-size:14px;color:#F4E9E4;">Hello <strong>${safeName}</strong>,</p>
          <p style="font-size:14px;color:#B89AA2;line-height:1.6;">
            Your team <strong style="color:#F4E9E4;">${teamName}</strong> has been registered for <strong style="color:#F2D9A6;">${eventTitle}</strong>.
          </p>
          <div style="margin:18px 0;padding:16px;background:#101015;border:1px solid #2A2229;border-radius:12px;">
            <p style="margin:4px 0;font-size:13px;"><strong>Team Code:</strong> <span style="font-family:monospace;color:#F2D9A6;">${code}</span></p>
            <p style="margin:4px 0;font-size:13px;"><strong>Team Members:</strong> ${membersList}</p>
            <p style="margin:4px 0;font-size:13px;"><strong>Event Date:</strong> ${escapeHtml(ev?.date || 'TBA')}</p>
            <p style="margin:4px 0;font-size:13px;"><strong>Venue:</strong> ${escapeHtml(ev?.venueName || 'BIET Davangere')}</p>
            <p style="margin:8px 0 0;font-size:13px;color:${isConfirmed ? '#34D399' : '#FBBF24'};"><strong>${escapeHtml(statusLine)}</strong></p>
          </div>
          <p style="font-size:12px;color:#B89AA2;line-height:1.6;">
            ${isConfirmed
              ? 'Your registration is confirmed! Your individual 3-Day QR Pass will follow shortly.'
              : 'Once your UPI payment is confirmed by our Treasurer, individual 3-Day QR Passes will automatically be emailed to every team member.'}
          </p>
        </div>
      `,
    });
    if (res.ok) sent++;
  }
  return { sent, total: recipients.length };
}

/**
 * 3. Send individual 3-Day Pass emails (with embedded QR PNG) to every participant on a ticket.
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
    width: 320,
    margin: 2,
    color: { dark: '#07070A', light: '#FFFFFF' },
  });

  const eventTitle = escapeHtml(ev?.title || ticket.eventTitle || 'INCEPTA');
  const teamName = escapeHtml(ticket.teamName);
  const code = escapeHtml(ticket.code);
  const room = escapeHtml(ticket.assignedRoom || 'Assigned at Check-In');
  const seat = escapeHtml(ticket.seatNumber || 'TBA');

  let sent = 0;
  for (const r of recipients) {
    const safeName = escapeHtml(r.name);
    const roleLabel = r.isLeader ? 'Team Leader' : 'Team Member';
    const res = await sendMail({
      to: r.email,
      subject: `[3-Day Pass] ${ev?.title || 'INCEPTA'} — ${r.name} (${ticket.code})`,
      text: `Hello ${r.name},\n\nPayment verified! Here is your official 3-Day Event Pass for ${ev?.title || 'INCEPTA'}.\n\nParticipant: ${r.name} (${roleLabel})\nTeam: ${ticket.teamName}\nPass Code: ${ticket.code}\nValidity: Day 1, Day 2 & Day 3 Check-Ins\nVenue: ${ev?.venueName || 'BIET Davangere'}\n\nShow the attached QR code at the registration desk on all 3 days.\n\n— Team Vyoma, BIET Davangere`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;background:#07070A;color:#F4E9E4;padding:28px;border-radius:16px;max-width:580px;margin:0 auto;border:1px solid #E8C4B0;">
          <p style="font-family:monospace;font-size:11px;letter-spacing:2px;color:#E8C4B0;text-transform:uppercase;margin:0;">OFFICIAL 3-DAY PARTICIPANT PASS • BIET DAVANGERE</p>
          <h1 style="margin:8px 0 4px;color:#F2D9A6;font-size:26px;">${eventTitle}</h1>
          <p style="margin:0 0 18px;font-size:13px;color:#34D399;font-weight:600;">✓ Payment Confirmed • Valid for Day 1, Day 2 &amp; Day 3</p>

          <div style="background:#101015;border:1px solid #2A2229;border-radius:14px;padding:20px;text-align:center;">
            <p style="margin:0;font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#B89AA2;">Participant (${roleLabel})</p>
            <h2 style="margin:4px 0 12px;color:#FFFFFF;font-size:22px;">${safeName}</h2>
            <img src="cid:incepta-pass-qr" alt="INCEPTA Pass QR" width="210" height="210" style="border-radius:12px;border:4px solid #E8C4B0;background:#FFFFFF;" />
            <div style="margin-top:14px;font-family:monospace;font-size:20px;font-weight:700;letter-spacing:3px;color:#F2D9A6;">
              ${code}
            </div>
          </div>

          <div style="margin-top:16px;padding:16px;background:#101015;border:1px solid #2A2229;border-radius:12px;font-size:13px;line-height:1.7;">
            <div><strong>Team:</strong> ${teamName}</div>
            <div><strong>Venue:</strong> ${escapeHtml(ev?.venueName || 'BIET Davangere')}</div>
            <div><strong>Room / Seat:</strong> ${room} • ${seat}</div>
            <div><strong>3-Day Access:</strong> Day 1 Check-In • Day 2 Check-In • Day 3 Check-In</div>
          </div>

          <p style="margin-top:16px;font-size:12px;color:#B89AA2;">
            Please present this QR code at the Volunteer Desk on all 3 days for attendance, kit collection, and meal redemption.
          </p>
        </div>
      `,
      attachments: [
        {
          filename: `INCEPTA-Pass-${ticket.code}.png`,
          content: qrBuffer,
          cid: 'incepta-pass-qr',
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
    const res = await sendMail({
      to: r.email,
      subject: `[E-Certificate] ${ev?.title || 'INCEPTA'} — ${r.name}`,
      text: `Congratulations ${r.name}!\n\nYou have been awarded an E-Certificate for participating in ${ev?.title || 'INCEPTA'} (Team: ${ticket.teamName}) at BIET Davangere.\nCertificate ID: ${certId}\n\nYou can also view and download your high-resolution certificate anytime from your INCEPTA My Pass portal.\n\n— Team Vyoma, BIET Davangere`,
      html: `
        <div style="font-family:Georgia,serif;background:#07070A;color:#F4E9E4;padding:32px;border-radius:16px;max-width:640px;margin:0 auto;border:2px solid #E8C4B0;text-align:center;">
          <p style="font-family:monospace;font-size:11px;letter-spacing:3px;color:#E8C4B0;text-transform:uppercase;margin:0;">BAPUJI INSTITUTE OF ENGINEERING &amp; TECHNOLOGY • DAVANGERE</p>
          <p style="font-family:monospace;font-size:11px;letter-spacing:2px;color:#B89AA2;margin:6px 0 20px;">INCEPTA • CONDUCTED BY TEAM VYOMA</p>
          <h1 style="margin:0;color:#F2D9A6;font-size:30px;letter-spacing:1px;">Certificate of Participation</h1>
          <p style="font-family:Inter,Arial,sans-serif;font-size:13px;color:#B89AA2;margin:18px 0 6px;">This is proudly presented to</p>
          <div style="font-size:28px;font-weight:700;color:#FFFFFF;border-bottom:1px solid #E8C4B0;display:inline-block;padding:4px 28px 8px;margin-bottom:14px;">
            ${safeName}
          </div>
          <p style="font-family:Inter,Arial,sans-serif;font-size:14px;color:#F4E9E4;line-height:1.7;max-width:500px;margin:0 auto 20px;">
            of team <strong style="color:#F2D9A6;">${teamName}</strong> for active participation in <strong style="color:#E8C4B0;">${eventTitle}</strong> (${eventDate}).
          </p>
          <div style="font-family:monospace;font-size:11px;color:#B89AA2;margin-top:20px;padding-top:14px;border-top:1px solid #2A2229;">
            Certificate ID: <strong style="color:#F2D9A6;">${escapeHtml(certId)}</strong> &nbsp;|&nbsp; Issued by Team Vyoma
          </div>
        </div>
      `,
    });
    if (res.ok) sent++;
  }
  return { sent, total: recipients.length };
}
