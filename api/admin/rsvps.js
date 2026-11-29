const { getSupabaseAdmin } = require('../_lib/supabase');
const { requireAdmin } = require('../_lib/auth');
const { readJsonBody, sendJson } = require('../_lib/http');
const { computeDashboardStats } = require('../_lib/stats');
const {
  ALLOWED_ATTENDANCE,
  ALLOWED_RSVP_MODES,
  RSVP_DEADLINE_ISO,
  UUID_REGEX,
  cleanText,
  validateRsvpPayload,
  computeRsvpOpen
} = require('../_lib/validation');

function getUrlQueryParam(req, name) {
  if (req.query && req.query[name] != null) return String(req.query[name]);
  try {
    const url = new URL(req.url, 'http://localhost');
    return url.searchParams.get(name) || '';
  } catch (_) {
    return '';
  }
}

function createAdminRsvpsHandler(deps = {}) {
  const getDb = deps.getSupabaseAdmin || getSupabaseAdmin;
  const authCheck = deps.requireAdmin || requireAdmin;

  return async function handler(req, res) {
    const session = authCheck(req, res);
    if (!session) return;

    let supabase;
    try {
      supabase = getDb();
    } catch (err) {
      return sendJson(res, err.statusCode || 500, { ok: false, error: err.message });
    }

    if (req.method === 'GET') {
      try {
        const [rsvpRes, concernRes, settingRes] = await Promise.all([
          supabase.from('rsvps').select('*').order('created_at', { ascending: false }),
          supabase.from('rsvp_concerns').select('*').order('created_at', { ascending: false }),
          supabase.from('app_settings').select('value').eq('key', 'rsvp_mode').maybeSingle()
        ]);

        if (rsvpRes.error) {
          console.error('[api/admin/rsvps] Fetch rsvps error:', rsvpRes.error);
          return sendJson(res, 500, { ok: false, error: 'Failed to load RSVP entries.' });
        }
        if (concernRes.error) {
          console.error('[api/admin/rsvps] Fetch concerns error:', concernRes.error);
          return sendJson(res, 500, { ok: false, error: 'Failed to load concerns.' });
        }

        const rsvps = rsvpRes.data || [];
        const concerns = concernRes.data || [];
        const mode = (settingRes && !settingRes.error && settingRes.data && settingRes.data.value) || 'auto';
        const rsvpStatus = computeRsvpOpen(mode);

        const concernsByRsvpId = new Map();
        for (const c of concerns) {
          if (!c.rsvp_id) continue;
          if (!concernsByRsvpId.has(c.rsvp_id)) {
            concernsByRsvpId.set(c.rsvp_id, []);
          }
          concernsByRsvpId.get(c.rsvp_id).push(c);
        }

        const enrichedRsvps = rsvps.map((row) => ({
          ...row,
          concerns: concernsByRsvpId.get(row.id) || []
        }));

        const stats = computeDashboardStats(rsvps, concerns);

        return sendJson(res, 200, {
          ok: true,
          stats,
          rsvpStatus: {
            ...rsvpStatus,
            deadline: RSVP_DEADLINE_ISO
          },
          rsvps: enrichedRsvps,
          concerns
        });
      } catch (err) {
        console.error('[api/admin/rsvps] GET error:', err);
        return sendJson(res, 500, { ok: false, error: 'Unexpected error loading admin data.' });
      }
    }

    if (req.method === 'PATCH') {
      let body;
      try {
        body = await readJsonBody(req);
      } catch (_) {
        return sendJson(res, 400, { ok: false, error: 'Invalid JSON request body.' });
      }

      const action = cleanText(body.action, 40) || 'update_rsvp';

      if (action === 'set_rsvp_mode') {
        const mode = cleanText(body.mode, 30);
        if (!ALLOWED_RSVP_MODES.includes(mode)) {
          return sendJson(res, 400, { ok: false, error: 'Invalid RSVP mode.' });
        }

        const { error } = await supabase
          .from('app_settings')
          .upsert({ key: 'rsvp_mode', value: mode }, { onConflict: 'key' });

        if (error) {
          console.error('[api/admin/rsvps] Mode update error:', error);
          return sendJson(res, 500, { ok: false, error: 'Failed to update RSVP status mode.' });
        }

        const rsvpStatus = computeRsvpOpen(mode);
        return sendJson(res, 200, {
          ok: true,
          rsvpStatus: {
            ...rsvpStatus,
            deadline: RSVP_DEADLINE_ISO
          }
        });
      }

      if (action === 'update_concern') {
        const id = cleanText(body.id, 40);
        if (!UUID_REGEX.test(id)) {
          return sendJson(res, 400, { ok: false, error: 'Invalid concern ID.' });
        }

        const updates = {};
        if (body.status !== undefined) {
          const status = cleanText(body.status, 20);
          if (status !== 'open' && status !== 'resolved') {
            return sendJson(res, 400, { ok: false, error: 'Concern status must be "open" or "resolved".' });
          }
          updates.status = status;
        }
        if (body.adminNote !== undefined) {
          updates.admin_note = cleanText(body.adminNote, 500);
        }

        if (!Object.keys(updates).length) {
          return sendJson(res, 400, { ok: false, error: 'No valid concern fields provided.' });
        }

        const { data, error } = await supabase
          .from('rsvp_concerns')
          .update(updates)
          .eq('id', id)
          .select('*')
          .single();

        if (error) {
          console.error('[api/admin/rsvps] Update concern error:', error);
          return sendJson(res, 500, { ok: false, error: 'Failed to update concern.' });
        }
        return sendJson(res, 200, { ok: true, concern: data });
      }

      if (action === 'update_rsvp') {
        const id = cleanText(body.id, 40);
        if (!UUID_REGEX.test(id)) {
          return sendJson(res, 400, { ok: false, error: 'Invalid RSVP ID.' });
        }

        const updates = {};

        // Full entry edit if guestNames/origin provided
        if (body.fullEdit) {
          const check = validateRsvpPayload(body);
          if (!check.valid) {
            return sendJson(res, 400, { ok: false, error: check.error });
          }
          Object.assign(updates, check.data);
        } else if (body.attendance !== undefined) {
          const attendance = cleanText(body.attendance, 40);
          if (!ALLOWED_ATTENDANCE.includes(attendance)) {
            return sendJson(res, 400, { ok: false, error: 'Invalid attendance value.' });
          }
          updates.attendance = attendance;
        }

        if (body.adminNotes !== undefined) {
          updates.admin_notes = cleanText(body.adminNotes, 1000);
        }

        if (!Object.keys(updates).length) {
          return sendJson(res, 400, { ok: false, error: 'No valid RSVP fields provided.' });
        }

        const { data, error } = await supabase
          .from('rsvps')
          .update(updates)
          .eq('id', id)
          .select('*')
          .single();

        if (error) {
          console.error('[api/admin/rsvps] Update RSVP error:', error);
          return sendJson(res, 500, { ok: false, error: 'Failed to update RSVP entry.' });
        }
        return sendJson(res, 200, { ok: true, rsvp: data });
      }

      return sendJson(res, 400, { ok: false, error: 'Unsupported PATCH action.' });
    }

    if (req.method === 'DELETE') {
      let body = {};
      try {
        body = await readJsonBody(req);
      } catch (_) {
        body = {};
      }

      const id = cleanText(body.id || getUrlQueryParam(req, 'id'), 40);
      const type = cleanText(body.type || getUrlQueryParam(req, 'type') || 'rsvp', 20);

      if (!UUID_REGEX.test(id)) {
        return sendJson(res, 400, { ok: false, error: 'Invalid record ID.' });
      }

      const table = type === 'concern' ? 'rsvp_concerns' : 'rsvps';
      const { error } = await supabase.from(table).delete().eq('id', id);

      if (error) {
        console.error(`[api/admin/rsvps] Delete ${table} error:`, error);
        return sendJson(res, 500, { ok: false, error: 'Failed to delete record.' });
      }

      return sendJson(res, 200, { ok: true, deletedId: id, type });
    }

    return sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
  };
}

const handler = createAdminRsvpsHandler();
handler.createAdminRsvpsHandler = createAdminRsvpsHandler;

module.exports = handler;
