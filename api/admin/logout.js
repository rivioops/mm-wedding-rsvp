const { clearSessionCookie } = require('../_lib/auth');
const { sendJson } = require('../_lib/http');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
  }

  clearSessionCookie(req, res);
  return sendJson(res, 200, { ok: true, authenticated: false });
};
