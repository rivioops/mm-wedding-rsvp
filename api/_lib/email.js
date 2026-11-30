const nodemailer = require('nodemailer');
const { escapeHtml } = require('./http');

const SITE_URL = (process.env.SITE_URL || 'https://mm-wedding-rsvp.vercel.app').replace(/\/+$/, '');
const CEREMONY_MAP_URL = 'https://www.google.com/maps/search/?api=1&query=Church+of+St+Teresa+510+Kampong+Bahru+Road+Singapore+099446';
const RECEPTION_MAP_URL = 'https://maps.app.goo.gl/d1Ug2caPCuSnuKLt7';

function getAttendanceBadge(attendance) {
  if (attendance === 'Joyfully Accepts') {
    return {
      label: '&#10003;&nbsp; RSVP Confirmed &middot; Ceremony &amp; Reception',
      bg: '#ebf5ee',
      color: '#216137',
      border: '#cde6d5'
    };
  }
  if (attendance === 'Ceremony Only') {
    return {
      label: '&#10003;&nbsp; RSVP Confirmed &middot; Ceremony Only',
      bg: '#fdf5e4',
      color: '#87590a',
      border: '#eed9ae'
    };
  }
  if (attendance === 'Reception Only') {
    return {
      label: '&#10003;&nbsp; RSVP Confirmed &middot; Reception Only',
      bg: '#fdf5e4',
      color: '#87590a',
      border: '#eed9ae'
    };
  }
  return {
    label: 'Response Received',
    bg: '#faecee',
    color: '#932530',
    border: '#ecc7cc'
  };
}

function buildReceiptEmail(rsvp) {
  const attendance = rsvp.attendance || 'Joyfully Accepts';
  const isDeclining = attendance === 'Regretfully Declines';
  const includeCeremony = attendance === 'Joyfully Accepts' || attendance === 'Ceremony Only';
  const includeReception = attendance === 'Joyfully Accepts' || attendance === 'Reception Only';

  const guestNames = Array.isArray(rsvp.guest_names) && rsvp.guest_names.length
    ? rsvp.guest_names
    : [rsvp.primary_name || 'Guest'];
  const guestCount = Number(rsvp.guest_count) || guestNames.length;
  const guestsList = guestNames.join(', ');
  const partyLabel = guestCount === 1 ? '1 Guest' : `${guestCount} Guests`;

  const subject = isDeclining
    ? 'Mike & Meg — Response Received (22 May 2027)'
    : 'Mike & Meg — RSVP Confirmation (22 May 2027)';

  const preheader = isDeclining
    ? 'Thank you for letting Mike & Meg know and for your warm wishes.'
    : 'Your RSVP for Mike & Meg’s wedding on 22 May 2027 in Singapore is confirmed.';

  const heading = isDeclining
    ? 'With Warmest Gratitude'
    : 'We Can’t Wait to Celebrate With You';

  const intro = isDeclining
    ? `Thank you for letting us know, ${guestsList}. While we will truly miss having you with us in Singapore on 22 May 2027, we are deeply grateful for your love, prayers, and warm wishes.`
    : `Thank you for confirming your attendance, ${guestsList}. Your seat is warmly reserved as we celebrate this special milestone together on 22 May 2027 in Singapore.`;

  const badge = getAttendanceBadge(attendance);
  const sealUrl = `${SITE_URL}/assets/media/monogram-wax-seal.png`;

  const travelRows = rsvp.origin === 'Outside Singapore'
    ? `
      <tr>
        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#825760;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:0.6px;text-transform:uppercase;vertical-align:top;">Travelling From</td>
        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#43111b;font-family:Georgia,'Times New Roman',serif;font-size:14px;text-align:right;font-weight:600;">${escapeHtml(rsvp.country)}</td>
      </tr>
      <tr>
        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#825760;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:0.6px;text-transform:uppercase;vertical-align:top;">Accommodation</td>
        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#43111b;font-family:Georgia,'Times New Roman',serif;font-size:14px;text-align:right;">${escapeHtml(rsvp.accommodation_type || '')}${rsvp.accommodation_location ? ` &mdash; ${escapeHtml(rsvp.accommodation_location)}` : ''}</td>
      </tr>${rsvp.accommodation_notes ? `
      <tr>
        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#825760;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:0.6px;text-transform:uppercase;vertical-align:top;">Travel Notes</td>
        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#532630;font-family:Georgia,'Times New Roman',serif;font-size:13px;text-align:right;line-height:1.5;">${escapeHtml(rsvp.accommodation_notes)}</td>
      </tr>` : ''}`
    : `
      <tr>
        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#825760;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:0.6px;text-transform:uppercase;vertical-align:top;">Joining From</td>
        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#43111b;font-family:Georgia,'Times New Roman',serif;font-size:14px;text-align:right;">Singapore</td>
      </tr>`;

  const ceremonyCard = includeCeremony
    ? `
      <tr>
        <td style="padding:14px 16px;${includeReception ? 'border-bottom:1px solid #eadcc9;' : ''}">
          <p style="margin:0 0 3px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#8b1e2f;font-weight:700;">Ceremony &bull; 2:00 P.M.</p>
          <p style="margin:0 0 4px;font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:700;color:#43111b;">Church of St Teresa</p>
          <p style="margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-size:13px;line-height:1.5;color:#532630;">510 Kampong Bahru Road, Singapore 099446</p>
          <a href="${CEREMONY_MAP_URL}" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;font-weight:600;color:#521420;text-decoration:underline;">View Location &nearr;</a>
        </td>
      </tr>`
    : '';

  const receptionCard = includeReception
    ? `
      <tr>
        <td style="padding:14px 16px;">
          <p style="margin:0 0 3px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#8b1e2f;font-weight:700;">Reception &bull; Following Ceremony</p>
          <p style="margin:0 0 4px;font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:700;color:#43111b;">JW Marriott NCO Club, Britannia Level 3</p>
          <p style="margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-size:13px;line-height:1.5;color:#532630;">32 Beach Road, Singapore 189764</p>
          <a href="${RECEPTION_MAP_URL}" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;font-weight:600;color:#521420;text-decoration:underline;">View Location &nearr;</a>
        </td>
      </tr>`
    : '';

  const scheduleSection = isDeclining
    ? ''
    : `
      <p style="margin:26px 0 10px;font-family:Georgia,'Times New Roman',serif;font-size:11px;letter-spacing:2.4px;text-transform:uppercase;color:#825760;text-align:center;">Save the Date &bull; 22 May 2027</p>
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#faf4e8;border:1px solid #e8dac6;border-radius:12px;border-collapse:separate;">
        ${ceremonyCard}
        ${receptionCard}
      </table>

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:16px;background-color:#fcf7ee;border-left:3px solid #d4af37;border-radius:0 8px 8px 0;">
        <tr>
          <td style="padding:11px 14px;font-family:Georgia,'Times New Roman',serif;font-size:13px;line-height:1.55;color:#532630;">
            <strong style="color:#43111b;">Gentle Reminder:</strong> Covered, modest attire is kindly requested inside Church of St Teresa, and white or ivory shades are reserved for the bride.
          </td>
        </tr>
      </table>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:28px 12px;background-color:#f6efe2;font-family:Georgia,'Times New Roman',serif;color:#43111b;-webkit-font-smoothing:antialiased;">
  <!-- Hidden Inbox Preheader -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preheader)}</div>

  <!-- Double-Framed Luxury Stationery Wrapper -->
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;margin:0 auto;background-color:#f3eadb;border:1px solid #dfc27d;border-radius:20px;padding:7px;">
    <tr>
      <td>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#fffdf9;border:1px solid #d4af37;border-radius:14px;overflow:hidden;">

          <!-- Velvet Burgundy Hero Header (Matches Invitation Cover & Admin Guestbook) -->
          <tr>
            <td style="background-color:#4b101b;background-image:linear-gradient(160deg,#681827 0%,#4b101b 55%,#350911 100%);padding:34px 28px 30px;text-align:center;border-bottom:2px solid #d4af37;">
              <img src="${escapeHtml(sealUrl)}" alt="Mike &amp; Meg" width="56" height="56" style="display:block;width:56px;height:56px;margin:0 auto 14px;border:0;" />
              <p style="margin:0 0 6px;font-family:Georgia,'Times New Roman',serif;font-size:11px;letter-spacing:3.2px;text-transform:uppercase;color:#dfc27d;">The Wedding Of</p>
              <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:38px;font-weight:400;color:#fcf7ee;letter-spacing:0.6px;line-height:1.12;">Mike &amp; Meg</h1>
              <p style="margin:10px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:12px;letter-spacing:2.4px;text-transform:uppercase;color:#e8d8c0;">22 May 2027 &nbsp;&#10022;&nbsp; Singapore</p>
            </td>
          </tr>

          <!-- Main Stationery Content -->
          <tr>
            <td style="padding:32px 28px 28px;background-color:#fffdf9;">
              <!-- Status Pill (Matched to Admin Guestbook) -->
              <div style="text-align:center;margin-bottom:18px;">
                <span style="display:inline-block;padding:6px 15px;border-radius:999px;background-color:${badge.bg};color:${badge.color};border:1px solid ${badge.border};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;font-weight:600;letter-spacing:0.3px;">
                  ${badge.label}
                </span>
              </div>

              <h2 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:400;color:#3d0c14;text-align:center;line-height:1.25;">${escapeHtml(heading)}</h2>
              <p style="margin:0 0 26px;font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1.68;color:#532630;text-align:center;">${escapeHtml(intro)}</p>

              <!-- Reservation Summary Card -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#faf4e8;border:1px solid #e8dac6;border-radius:12px;">
                <tr>
                  <td style="padding:18px 20px 10px;">
                    <p style="margin:0 0 10px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:1.8px;text-transform:uppercase;color:#825760;font-weight:700;">Your RSVP Summary</p>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
                      <tr>
                        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#825760;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:0.6px;text-transform:uppercase;vertical-align:top;">Guest(s)</td>
                        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#43111b;font-family:Georgia,'Times New Roman',serif;font-size:14px;text-align:right;font-weight:700;">
                          ${escapeHtml(guestsList)}<br />
                          <span style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;font-weight:500;color:#825760;">${escapeHtml(partyLabel)}</span>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#825760;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:0.6px;text-transform:uppercase;vertical-align:top;">Response</td>
                        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#521420;font-family:Georgia,'Times New Roman',serif;font-size:14px;text-align:right;font-weight:700;">${escapeHtml(attendance)}</td>
                      </tr>
                      <tr>
                        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#825760;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;letter-spacing:0.6px;text-transform:uppercase;vertical-align:top;">Messenger</td>
                        <td style="padding:11px 0;border-top:1px solid #eadcc9;color:#43111b;font-family:Georgia,'Times New Roman',serif;font-size:14px;text-align:right;">${escapeHtml(rsvp.messenger_name || '')}</td>
                      </tr>
                      ${travelRows}
                    </table>
                  </td>
                </tr>
              </table>

              ${scheduleSection}

              <!-- CTA Button -->
              <div style="text-align:center;margin-top:28px;">
                <a href="${escapeHtml(SITE_URL)}" style="display:inline-block;padding:13px 28px;background-color:#521420;background-image:linear-gradient(135deg,#5c1624 0%,#3d0c14 100%);color:#fcf7ee;text-decoration:none;font-family:Georgia,'Times New Roman',serif;font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;border:1px solid #dfc27d;border-radius:999px;">
                  View Invitation &amp; Attire Guide
                </a>
              </div>

              <!-- Sign-off -->
              <div style="text-align:center;margin-top:26px;">
                <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-style:italic;font-size:14px;color:#825760;">With love,</p>
                <p style="margin:4px 0 0;font-family:Georgia,'Times New Roman',serif;font-size:20px;color:#43111b;letter-spacing:0.4px;">Mike &amp; Meg</p>
              </div>
            </td>
          </tr>

          <!-- Quiet Stationery Footer -->
          <tr>
            <td style="background-color:#faf4e8;padding:18px 24px;text-align:center;border-top:1px solid #e8dac6;">
              <p style="margin:0 0 5px;font-family:Georgia,'Times New Roman',serif;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#825760;">Mike &amp; Meg &nbsp;&bull;&nbsp; 22.05.2027 &nbsp;&bull;&nbsp; Singapore</p>
              <p style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:11px;color:#9b757d;">Need to update your RSVP? Simply message Mike &amp; Meg on Facebook Messenger.</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    'THE WEDDING OF MIKE & MEG — 22 MAY 2027 • SINGAPORE',
    '',
    heading,
    intro,
    '',
    'YOUR RSVP SUMMARY',
    `Guest(s): ${guestsList} (${partyLabel})`,
    `Response: ${attendance}`,
    `Messenger Contact: ${rsvp.messenger_name || ''}`,
    rsvp.origin === 'Outside Singapore' ? `Travelling From: ${rsvp.country}` : 'Joining From: Singapore',
    rsvp.origin === 'Outside Singapore' && rsvp.accommodation_type
      ? `Accommodation: ${rsvp.accommodation_type}${rsvp.accommodation_location ? ' — ' + rsvp.accommodation_location : ''}`
      : '',
    '',
    includeCeremony ? `Ceremony (2:00 P.M.): Church of St Teresa, 510 Kampong Bahru Road, Singapore 099446 (${CEREMONY_MAP_URL})` : '',
    includeReception ? `Reception (Following Ceremony): JW Marriott NCO Club, Britannia Level 3, 32 Beach Road, Singapore 189764 (${RECEPTION_MAP_URL})` : '',
    isDeclining ? '' : 'Gentle Reminder: Covered, modest attire is kindly requested inside Church of St Teresa, and white or ivory shades are reserved for the bride.',
    '',
    `View Invitation & Attire Guide: ${SITE_URL}`,
    '',
    'With love,',
    'Mike & Meg'
  ].filter(Boolean).join('\n');

  return { subject, html, text };
}

/**
 * Sends RSVP confirmation email via Nodemailer SMTP (Gmail App Password by default).
 * Never throws so the RSVP DB write stays intact.
 */
async function sendRsvpReceiptEmail(rsvp, deps = {}) {
  if (!rsvp || !rsvp.email) {
    return { status: 'not_provided', sent: false };
  }

  const smtpUser = (process.env.SMTP_USER || '').trim();
  const rawPass = process.env.SMTP_PASS || '';
  if (!smtpUser || !rawPass) {
    console.warn('[email] SMTP credentials not configured (SMTP_USER and SMTP_PASS).');
    return { status: 'failed', sent: false };
  }

  const { subject, html, text } = buildReceiptEmail(rsvp);
  const createTransport = deps.createTransport || nodemailer.createTransport.bind(nodemailer);

  try {
    const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
    const port = Number(process.env.SMTP_PORT || 465);
    const pass = host.includes('gmail.com') ? rawPass.replace(/\s+/g, '') : rawPass;

    const transporter = createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user: smtpUser,
        pass
      }
    });

    const from = process.env.EMAIL_FROM || `Mike & Meg Wedding <${smtpUser}>`;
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

module.exports = {
  buildReceiptEmail,
  sendRsvpReceiptEmail
};
