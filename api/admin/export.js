const { getSupabaseAdmin } = require('../_lib/supabase');
const { requireAdmin } = require('../_lib/auth');
const { escapeCsvCell, sendJson } = require('../_lib/http');

function buildRsvpsCsv(rsvps = []) {
  const headers = [
    'Submitted At (SGT)',
    'Primary Guest',
    'Party Size',
    'All Guest Names',
    'Attendance',
    'Origin',
    'Country',
    'Accommodation Type',
    'Hotel / Address',
    'Travel Notes',
    'Messenger Contact',
    'Email',
    'Receipt Status',
    'Admin Notes'
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const r of rsvps) {
    const createdSgt = r.created_at
      ? new Date(r.created_at).toLocaleString('en-SG', {
          timeZone: 'Asia/Singapore',
          year: 'numeric',
          month: 'short',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        })
      : '';

    const guestNames = Array.isArray(r.guest_names) ? r.guest_names.join('; ') : r.primary_name || '';
    const line = [
      createdSgt,
      r.primary_name || '',
      r.guest_count || 1,
      guestNames,
      r.attendance || '',
      r.origin || '',
      r.country || '',
      r.accommodation_type || '',
      r.accommodation_location || '',
      r.accommodation_notes || '',
      r.messenger_name || '',
      r.email || '',
      r.email_status || '',
      r.admin_notes || ''
    ].map(escapeCsvCell).join(',');

    rows.push(line);
  }

  return '\uFEFF' + rows.join('\r\n');
}

function createExportHandler(deps = {}) {
  const getDb = deps.getSupabaseAdmin || getSupabaseAdmin;
  const authCheck = deps.requireAdmin || requireAdmin;

  return async function handler(req, res) {
    if (req.method !== 'GET') {
      return sendJson(res, 405, { ok: false, error: 'Method not allowed.' });
    }

    const session = authCheck(req, res);
    if (!session) return;

    try {
      const supabase = getDb();
      const { data, error } = await supabase
        .from('rsvps')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error('[api/admin/export] Query error:', error);
        return sendJson(res, 500, { ok: false, error: 'Failed to export RSVPs.' });
      }

      const csv = buildRsvpsCsv(data || []);
      const dateStamp = new Date().toISOString().slice(0, 10);

      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="mike-meg-rsvps-${dateStamp}.csv"`);
      res.end(csv);
    } catch (err) {
      return sendJson(res, err.statusCode || 500, { ok: false, error: err.message });
    }
  };
}

const handler = createExportHandler();
handler.createExportHandler = createExportHandler;
handler.buildRsvpsCsv = buildRsvpsCsv;

module.exports = handler;
