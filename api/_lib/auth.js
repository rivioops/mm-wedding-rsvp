const crypto = require('crypto');

const COOKIE_NAME = 'mm_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSigningSecret() {
  const secret = process.env.SESSION_SECRET || process.env.ADMIN_PASSCODE;
  if (!secret) {
    throw new Error('Server configuration incomplete: ADMIN_PASSCODE or SESSION_SECRET must be configured.');
  }
  return secret;
}

/**
 * Timing-safe comparison for passcode verification.
 */
function verifyPasscode(candidate) {
  const expected = process.env.ADMIN_PASSCODE;
  if (!expected || typeof candidate !== 'string') return false;

  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

/**
 * Creates a signed HMAC session token for admin requests.
 */
function createSessionToken(nowSeconds = Math.floor(Date.now() / 1000)) {
  const payload = {
    role: 'admin',
    iat: nowSeconds,
    exp: nowSeconds + SESSION_TTL_SECONDS
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  return `${encoded}.${signature}`;
}

/**
 * Verifies an HMAC-signed session token and checks expiry.
 */
function verifySessionToken(token, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!token || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  let expectedSig;
  try {
    expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(encoded)
      .digest('base64url');
  } catch (_) {
    return null;
  }

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || payload.role !== 'admin' || typeof payload.exp !== 'number') {
      return null;
    }
    if (nowSeconds > payload.exp) {
      return null;
    }
    return payload;
  } catch (_) {
    return null;
  }
}

/**
 * Parses HTTP Cookie header into key-value pairs.
 */
function parseCookies(cookieHeader) {
  const cookies = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return cookies;

  cookieHeader.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx === -1) return;
    const key = pair.slice(0, idx).trim();
    const rawVal = pair.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch (_) {
      cookies[key] = rawVal;
    }
  });
  return cookies;
}

function isSecureRequest(req) {
  const proto = req && req.headers && req.headers['x-forwarded-proto'];
  if (proto) return proto === 'https';
  return process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
}

function setSessionCookie(req, res, token) {
  const attrs = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${SESSION_TTL_SECONDS}`
  ];
  if (isSecureRequest(req)) {
    attrs.push('Secure');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(req, res) {
  const attrs = [
    `${COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0'
  ];
  if (isSecureRequest(req)) {
    attrs.push('Secure');
  }
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function getAuthenticatedAdmin(req) {
  const cookies = parseCookies(req && req.headers && req.headers.cookie);
  const token = cookies[COOKIE_NAME];
  return verifySessionToken(token);
}

/**
 * Enforces admin authentication on protected routes.
 */
function requireAdmin(req, res) {
  const session = getAuthenticatedAdmin(req);
  if (!session) {
    res.statusCode = 401;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ ok: false, error: 'Unauthorized. Please sign in.' }));
    return null;
  }
  return session;
}

module.exports = {
  COOKIE_NAME,
  SESSION_TTL_SECONDS,
  verifyPasscode,
  createSessionToken,
  verifySessionToken,
  parseCookies,
  setSessionCookie,
  clearSessionCookie,
  getAuthenticatedAdmin,
  requireAdmin
};
