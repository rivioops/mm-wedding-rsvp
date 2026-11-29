const {
  verifyPasscode,
  createSessionToken,
  setSessionCookie,
  getAuthenticatedAdmin
} = require('../_lib/auth');
const { readJsonBody, sendJson } = require('../_lib/http');

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    const session = getAuthenticatedAdmin(req);
    return sendJson(res, 200, {
      ok: true,
      authenticated: Boolean(session)
    });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
  }

  if (!process.env.ADMIN_PASSCODE) {
    return sendJson(res, 500, {
      ok: false,
      error: 'Server configuration incomplete: ADMIN_PASSCODE is not configured.'
    });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (_) {
    return sendJson(res, 400, { ok: false, error: 'Invalid JSON request body.' });
  }

  const passcode = typeof body.passcode === 'string' ? body.passcode : '';
  if (!verifyPasscode(passcode)) {
    return sendJson(res, 401, { ok: false, error: 'Incorrect passcode. Please try again.' });
  }

  const token = createSessionToken();
  setSessionCookie(req, res, token);
  return sendJson(res, 200, { ok: true, authenticated: true });
};
