const RSVP_DEADLINE_ISO = '2027-02-28T23:59:59+08:00';
const RSVP_DEADLINE_MS = new Date(RSVP_DEADLINE_ISO).getTime();

const ALLOWED_ORIGINS = ['From Singapore', 'Outside Singapore'];
const ALLOWED_ATTENDANCE = [
  'Joyfully Accepts',
  'Ceremony Only',
  'Reception Only',
  'Regretfully Declines'
];
const ALLOWED_ACCOMMODATION_TYPES = [
  'Hotel',
  'Residential',
  'Serviced Residence',
  'Still Planning',
  'N/A (Local Resident)'
];
const ALLOWED_RSVP_MODES = ['auto', 'force_open', 'force_closed'];

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function cleanText(value, maxLen) {
  if (typeof value !== 'string') return '';
  const normalized = value.trim().replace(/\r\n/g, '\n');
  return typeof maxLen === 'number' ? normalized.slice(0, maxLen) : normalized;
}

/**
 * Validates Facebook / Messenger display name, handle, or m.me link.
 * Mirrors client-side rules in script.js.
 */
function validateMessenger(value) {
  const trimmed = cleanText(value, 60);
  if (!trimmed) {
    return { valid: false, msg: 'Facebook / Messenger name or profile link is required.' };
  }
  if (trimmed.length > 60) {
    return { valid: false, msg: 'Facebook / Messenger name must be 60 characters or fewer.' };
  }

  const linkPattern = /^(?:https?:\/\/)?(?:www\.)?(?:facebook\.com|fb\.com|m\.me)\/([a-zA-Z0-9.\-_]{3,60})\/?$/i;
  const handlePattern = /^@[a-zA-Z0-9._]{3,60}$/;

  if (linkPattern.test(trimmed) || handlePattern.test(trimmed)) {
    return { valid: true, value: trimmed };
  }

  const namePattern = /^[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF\s.'\-]{2,60}$/;
  const letters = trimmed.match(/[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF]/g) || [];
  if (namePattern.test(trimmed) && letters.length >= 2) {
    return { valid: true, value: trimmed };
  }

  return {
    valid: false,
    msg: 'Please enter a valid Facebook display name or Messenger link (2–60 characters).'
  };
}

/**
 * Validates and normalizes an incoming RSVP submission payload.
 */
function validateRsvpPayload(body) {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Invalid request body.' };
  }

  const origin = cleanText(body.origin, 30);
  if (!ALLOWED_ORIGINS.includes(origin)) {
    return { valid: false, error: 'Please select whether you are joining from Singapore or outside Singapore.' };
  }

  const attendance = cleanText(body.attendance, 40);
  if (!ALLOWED_ATTENDANCE.includes(attendance)) {
    return { valid: false, error: 'Please select a valid attendance option.' };
  }

  const rawGuests = Array.isArray(body.guestNames) ? body.guestNames : [];
  const guestNames = rawGuests
    .map((name) => cleanText(name, 60))
    .filter(Boolean)
    .slice(0, 4);

  if (!guestNames.length) {
    return { valid: false, error: 'Please enter at least one guest full name.' };
  }

  const messengerResult = validateMessenger(body.messengerName);
  if (!messengerResult.valid) {
    return { valid: false, error: messengerResult.msg };
  }

  const email = cleanText(body.email, 80);
  if (email && !EMAIL_REGEX.test(email)) {
    return { valid: false, error: 'Please enter a valid email address or leave the field blank.' };
  }

  const isOutside = origin === 'Outside Singapore';
  const country = isOutside ? cleanText(body.country, 60) : 'Singapore';
  if (isOutside && !country) {
    return { valid: false, error: 'Please enter the country you are travelling from.' };
  }

  let accommodationType = isOutside
    ? cleanText(body.accommodationType, 40)
    : 'N/A (Local Resident)';

  if (!ALLOWED_ACCOMMODATION_TYPES.includes(accommodationType)) {
    accommodationType = isOutside ? 'Still Planning' : 'N/A (Local Resident)';
  }

  const needsLocation = isOutside && accommodationType !== 'Still Planning';
  const accommodationLocation = needsLocation ? cleanText(body.accommodationLocation, 80) : '';
  if (needsLocation && !accommodationLocation) {
    return { valid: false, error: 'Please enter your hotel name or accommodation address.' };
  }

  const accommodationNotes = isOutside ? cleanText(body.accommodationNotes, 500) : '';

  return {
    valid: true,
    data: {
      primary_name: guestNames[0],
      guest_names: guestNames,
      guest_count: guestNames.length,
      origin,
      country,
      accommodation_type: accommodationType,
      accommodation_location: accommodationLocation,
      accommodation_notes: accommodationNotes,
      messenger_name: messengerResult.value,
      email,
      attendance
    }
  };
}

/**
 * Validates a post-RSVP concern or correction message.
 */
function validateConcernPayload(body) {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Invalid request body.' };
  }

  const message = cleanText(body.message, 500);
  if (!message) {
    return { valid: false, error: 'Please enter your concern or update before submitting.' };
  }

  const rawRsvpId = cleanText(body.rsvpId, 40);
  const rsvpId = rawRsvpId && UUID_REGEX.test(rawRsvpId) ? rawRsvpId : null;

  const guestNames = Array.isArray(body.guestNames)
    ? body.guestNames.map((n) => cleanText(n, 60)).filter(Boolean).slice(0, 4)
    : [];

  return {
    valid: true,
    data: {
      rsvp_id: rsvpId,
      primary_name: cleanText(body.primaryName, 60) || guestNames[0] || '',
      guest_names: guestNames,
      messenger_name: cleanText(body.messengerName, 60),
      email: cleanText(body.email, 80),
      message
    }
  };
}

/**
 * Evaluates whether RSVP submissions are currently open based on settings + deadline.
 */
function computeRsvpOpen(mode, nowMs = Date.now()) {
  const normalizedMode = ALLOWED_RSVP_MODES.includes(mode) ? mode : 'auto';
  if (normalizedMode === 'force_open') return { isOpen: true, mode: normalizedMode };
  if (normalizedMode === 'force_closed') return { isOpen: false, mode: normalizedMode };
  return { isOpen: nowMs <= RSVP_DEADLINE_MS, mode: 'auto' };
}

module.exports = {
  RSVP_DEADLINE_ISO,
  RSVP_DEADLINE_MS,
  ALLOWED_ORIGINS,
  ALLOWED_ATTENDANCE,
  ALLOWED_ACCOMMODATION_TYPES,
  ALLOWED_RSVP_MODES,
  UUID_REGEX,
  cleanText,
  validateMessenger,
  validateRsvpPayload,
  validateConcernPayload,
  computeRsvpOpen
};
