const { getSupabaseAdmin } = require('./_lib/supabase');
const { readJsonBody, sendJson } = require('./_lib/http');
const { validateConcernPayload } = require('./_lib/validation');

function createConcernsHandler(deps = {}) {
  const getDb = deps.getSupabaseAdmin || getSupabaseAdmin;

  return async function handler(req, res) {
    if (req.method !== 'POST') {
      return sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch (_) {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON request body.' });
    }

    const validation = validateConcernPayload(body);
    if (!validation.valid) {
      return sendJson(res, 400, { ok: false, error: validation.error });
    }

    let supabase;
    try {
      supabase = getDb();
    } catch (err) {
      return sendJson(res, err.statusCode || 500, { ok: false, error: err.message });
    }

    try {
      const payload = {
        ...validation.data,
        status: 'open'
      };

      let result = await supabase
        .from('rsvp_concerns')
        .insert(payload)
        .select('id, created_at')
        .single();

      // If rsvp_id references a non-existent/deleted record, retry without FK so the message is never lost
      if (result.error && payload.rsvp_id && result.error.code === '23503') {
        result = await supabase
          .from('rsvp_concerns')
          .insert({ ...payload, rsvp_id: null })
          .select('id, created_at')
          .single();
      }

      if (result.error) {
        console.error('[api/concerns] Supabase insert error:', result.error);
        return sendJson(res, 500, { ok: false, error: 'Unable to record your message right now. Please try again.' });
      }

      return sendJson(res, 201, {
        ok: true,
        concernId: result.data.id,
        submittedAt: result.data.created_at
      });
    } catch (err) {
      console.error('[api/concerns] Unexpected error:', err);
      return sendJson(res, 500, { ok: false, error: 'Unexpected server error while sending your message.' });
    }
  };
}

const handler = createConcernsHandler();
handler.createConcernsHandler = createConcernsHandler;

module.exports = handler;
