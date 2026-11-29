const nodemailer = require('nodemailer');
const { Resend } = require('resend');
const { escapeHtml } = require('./http');

const SITE_URL = (process.env.SITE_URL || 'https://mm-wedding-rsvp.vercel.app').replace(/\/+$/, '');

function buildReceiptEmail(rsvp) {
  const isDeclining = rsvp.attendance === 'Regretfully Declines';
  const guestsList = (rsvp.guest_names || []).join(', ');
  const subject = isDeclining
    ? 'Mike & Meg — Response Received (22 May 2027)'
    : 'Mike & Meg — RSVP Confirmation (22 May 2027)';

  const heading = isDeclining ? 'Warmest Thanks' : 'Your Seat Is Reserved';
  const intro = isDeclining
    ? `Thank you for letting us know, ${guestsList}. We will miss celebrating with you in Singapore on 22 May 2027 and are so grateful for your love and warm wishes.`
    : `Thank you for confirming your attendance, ${guestsList}! We can’t wait to celebrate this joyful milestone with you on 22 May 2027 in Singapore.`;

  const travelBlock = rsvp.origin === 'Outside Singapore'
    ? `
      <tr>
        <td style="padding:10px 0;border-top:1px solid #eadcc9;color:#7a4952;font-size:13px;">Travelling From</td>
        <td style="padding:10px 0;border-top:1px solid #eadcc9;color:#4a121c;font-size:14px;text-align:right;font-weight:600;">${escapeHtml(rsvp.country)}</td>
      </tr>
      <tr>
        <td style="padding:10px 0;border-top:1px solid #eadcc9;color:#7a4952;font-size:13px;">Accommodation</td>
        <td style="padding:10px 0;border-top:1px solid #eadcc9;color:#4a121c;font-size:14px;text-align:right;">${escapeHtml(rsvp.accommodation_type)}${rsvp.accommodation_location ? ` &mdash; ${escapeHtml(rsvp.accommodation_location)}` : ''}</td>
      </tr>`
    : '';

  const scheduleBlock = isDeclining
    ? ''
    : `
      <div style="margin:24px 0;padding:18px 20px;background-color:#faf5ef;border:1px solid #e5d2b3;border-radius:10px;">
        <p style="margin:0 0 10px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#8b1e2f;font-weight:700;">Wedding Day Details</p>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.5;color:#4a121c;">
          <strong>Ceremony (2:00 PM)</strong><br />
          Church of St Teresa, 510 Kampong Bahru Rd, Singapore 099446
        </p>
        <p style="margin:0;font-size:14px;line-height:1.5;color:#4a121c;">
          <strong>Reception (5:30 PM)</strong><br />
          JW Marriott Hotel Singapore South Beach, NCO Club &mdash; Britannia Level 3, 30 Beach Road, Singapore 189763
        </p>
      </div>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:24px 12px;background-color:#fcf7ee;font-family:Georgia,'Times New Roman',serif;color:#4a121c;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background-color:#ffffff;border:1px solid #d4af37;border-radius:12px;overflow:hidden;box-shadow:0 8px 24px rgba(61,12,20,0.08);">
    <tr>
      <td style="background:linear-gradient(135deg,#3d0c14 0%,#681827 100%);padding:30px 28px;text-align:center;border-bottom:2px solid #d4af37;">
        <p style="margin:0 0 6px;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#dfc27d;">The Wedding Of</p>
        <h1 style="margin:0;font-size:34px;font-weight:400;color:#fcf7ee;letter-spacing:0.5px;">Mike &amp; Meg</h1>
        <p style="margin:8px 0 0;font-size:12px;letter-spacing:2.5px;text-transform:uppercase;color:#e8d8c0;">22 May 2027 &bull; Singapore</p>
      </td>
    </tr>
    <tr>
      <td style="padding:30px 28px;">
        <h2 style="margin:0 0 12px;font-size:22px;font-weight:600;color:#521420;text-align:center;">${escapeHtml(heading)}</h2>
        <p style="margin:0 0 22px;font-size:15px;line-height:1.65;color:#4a121c;text-align:center;">${escapeHtml(intro)}</p>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
          <tr>
            <td style="padding:10px 0;border-top:1px solid #eadcc9;color:#7a4952;font-size:13px;">Guest Name(s)</td>
            <td style="padding:10px 0;border-top:1px solid #eadcc9;color:#4a121c;font-size:14px;text-align:right;font-weight:600;">${escapeHtml(guestsList)} (${rsvp.guest_count})</td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-top:1px solid #eadcc9;color:#7a4952;font-size:13px;">Response</td>
            <td style="padding:10px 0;border-top:1px solid #eadcc9;color:#521420;font-size:14px;text-align:right;font-weight:700;">${escapeHtml(rsvp.attendance)}</td>
          </tr>
          <tr>
            <td style="padding:10px 0;border-top:1px solid #eadcc9;color:#7a4952;font-size:13px;">Messenger Contact</td>
            <td style="padding:10px 0;border-top:1px solid #eadcc9;color:#4a121c;font-size:14px;text-align:right;">${escapeHtml(rsvp.messenger_name)}</td>
          </tr>
          ${travelBlock}
        </table>

        ${scheduleBlock}

        <div style="text-align:center;margin-top:26px;">
          <a href="${escapeHtml(SITE_URL)}" style="display:inline-block;padding:12px 26px;background-color:#521420;color:#fcf7ee;text-decoration:none;font-size:13px;letter-spacing:1.6px;text-transform:uppercase;border:1px solid #d4af37;border-radius:999px;">View Invitation &amp; Attire Guide</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="background-color:#faf5ef;padding:16px 24px;text-align:center;border-top:1px solid #eadcc9;font-size:12px;color:#7a4952;">
        Mike &amp; Meg &bull; 22.05.2027 &bull; Singapore
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    'MIKE & MEG — 22 MAY 2027 • SINGAPORE',
    '',
    heading,
    intro,
    '',
    `Guest Name(s): ${guestsList} (${rsvp.guest_count})`,
    `Response: ${rsvp.attendance}`,
    `Messenger Contact: ${rsvp.messenger_name}`,
    rsvp.origin === 'Outside Singapore' ? `Travelling From: ${rsvp.country}` : '',
    isDeclining ? '' : 'Ceremony (2:00 PM): Church of St Teresa, 510 Kampong Bahru Rd, Singapore 099446',
    isDeclining ? '' : 'Reception (5:30 PM): JW Marriott NCO Club, Britannia Level 3, 30 Beach Road, Singapore 189763',
    '',
    `Invitation link: ${SITE_URL}`
  ].filter(Boolean).join('\n');

  return { subject, html, text };
}

/**
 * Sends RSVP confirmation email via Resend or SMTP depending on configured env vars.
 * Never throws so the RSVP DB write stays intact.
 */
async function sendRsvpReceiptEmail(rsvp) {
  if (!rsvp || !rsvp.email) {
    return { status: 'not_provided', sent: false };
  }

  const { subject, html, text } = buildReceiptEmail(rsvp);

  // Provider 1: Resend
  if (process.env.RESEND_API_KEY) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const from = process.env.EMAIL_FROM || 'Mike & Meg Wedding <onboarding@resend.dev>';
      const result = await resend.emails.send({
        from,
        to: [rsvp.email],
        subject,
        html,
        text
      });

      if (result && result.error) {
        console.error('[email] Resend error:', result.error);
        return { status: 'failed', sent: false };
      }
      return { status: 'sent', sent: true, provider: 'resend' };
    } catch (err) {
      console.error('[email] Resend exception:', err.message);
      return { status: 'failed', sent: false };
    }
  }

  // Provider 2: Nodemailer SMTP (Gmail App Password or custom SMTP)
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const port = Number(process.env.SMTP_PORT || 465);
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port,
        secure: port === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS
        }
      });

      const from = process.env.EMAIL_FROM || `Mike & Meg Wedding <${process.env.SMTP_USER}>`;
      await transporter.sendMail({
        from,
        to: rsvp.email,
        subject,
        html,
        text
      });
      return { status: 'sent', sent: true, provider: 'smtp' };
    } catch (err) {
      console.error('[email] SMTP exception:', err.message);
      return { status: 'failed', sent: false };
    }
  }

  console.warn('[email] No email provider credentials configured (RESEND_API_KEY or SMTP_USER/SMTP_PASS).');
  return { status: 'failed', sent: false };
}

module.exports = {
  buildReceiptEmail,
  sendRsvpReceiptEmail
};
