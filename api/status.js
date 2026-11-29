const { getSupabaseAdmin } = require('./_lib/supabase');
const { sendJson } = require('./_lib/http');
const { RSVP_DEADLINE_ISO, computeRsvpOpen } = require('./_lib/validation');

function createStatusHandler(deps = {}) {
  const getDb = deps.getSupabaseAdmin || getSupabaseAdmin;

  return async function handler(req, res) {
    if (req.method !== 'GET') {
      return sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    }

    let mode = 'auto';
    try {
      const supabase = getDb();
      const { data, error } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'rsvp_mode')
        .maybeSingle();

      if (!error && data && data.value) {
        mode = data.value;
      }
    } catch (_) {
      // Fallback to deadline-based status if database env vars are not yet configured
      mode = 'auto';
    }

    const status = computeRsvpOpen(mode);
    return sendJson(res, 200, {
      ok: true,
      isOpen: status.isOpen,
      mode: status.mode,
      deadline: RSVP_DEADLINE_ISO
    });
  };
}

const handler = createStatusHandler();
handler.createStatusHandler = createStatusHandler;

module.exports = handler;
