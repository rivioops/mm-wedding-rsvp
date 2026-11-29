const { getSupabaseAdmin } = require('./_lib/supabase');
const { readJsonBody, sendJson } = require('./_lib/http');
const { validateRsvpPayload, computeRsvpOpen } = require('./_lib/validation');
const { sendRsvpReceiptEmail } = require('./_lib/email');

function createRsvpHandler(deps = {}) {
  const getDb = deps.getSupabaseAdmin || getSupabaseAdmin;
  const sendEmail = deps.sendRsvpReceiptEmail || sendRsvpReceiptEmail;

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

    const validation = validateRsvpPayload(body);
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
      // Enforce deadline / manual admin closure
      const { data: setting } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'rsvp_mode')
        .maybeSingle();

      const rsvpStatus = computeRsvpOpen(setting && setting.value);
      if (!rsvpStatus.isOpen) {
        return sendJson(res, 403, {
          ok: false,
          error: 'RSVPs are currently closed. Please reach out to Mike & Meg directly for urgent updates.'
        });
      }

      const payload = {
        ...validation.data,
        email_status: validation.data.email ? 'failed' : 'not_provided'
      };

      const { data: inserted, error: insertError } = await supabase
        .from('rsvps')
        .insert(payload)
        .select('*')
        .single();

      if (insertError) {
        console.error('[api/rsvp] Supabase insert error:', insertError);
        return sendJson(res, 500, { ok: false, error: 'Unable to save your RSVP right now. Please try again.' });
      }

      let emailStatus = inserted.email ? 'failed' : 'not_provided';
      if (inserted.email) {
        const emailResult = await sendEmail(inserted);
        emailStatus = emailResult.status;

        if (emailStatus !== inserted.email_status) {
          await supabase
            .from('rsvps')
            .update({ email_status: emailStatus })
            .eq('id', inserted.id);
        }
      }

      return sendJson(res, 201, {
        ok: true,
        rsvpId: inserted.id,
        emailStatus,
        emailSent: emailStatus === 'sent',
        entry: {
          id: inserted.id,
          primaryName: inserted.primary_name,
          guestNames: inserted.guest_names,
          messengerName: inserted.messenger_name,
          email: inserted.email,
          attendance: inserted.attendance,
          submittedAt: inserted.created_at
        }
      });
    } catch (err) {
      console.error('[api/rsvp] Unexpected error:', err);
      return sendJson(res, 500, { ok: false, error: 'Unexpected server error while saving your RSVP.' });
    }
  };
}

const handler = createRsvpHandler();
handler.createRsvpHandler = createRsvpHandler;

module.exports = handler;
