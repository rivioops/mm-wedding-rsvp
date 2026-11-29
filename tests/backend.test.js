const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');

const {
  validateMessenger,
  validateRsvpPayload,
  validateConcernPayload,
  computeRsvpOpen
} = require('../api/_lib/validation');
const {
  verifyPasscode,
  createSessionToken,
  verifySessionToken,
  requireAdmin
} = require('../api/_lib/auth');
const { computeDashboardStats } = require('../api/_lib/stats');
const { buildReceiptEmail, sendRsvpReceiptEmail } = require('../api/_lib/email');
const { escapeCsvCell } = require('../api/_lib/http');
const { createStatusHandler } = require('../api/status');
const { createRsvpHandler } = require('../api/rsvp');
const { createConcernsHandler } = require('../api/concerns');
const { createAdminRsvpsHandler } = require('../api/admin/rsvps');
const { createExportHandler, buildRsvpsCsv } = require('../api/admin/export');

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    body: '',
    setHeader(name, val) {
      headers[String(name).toLowerCase()] = val;
    },
    end(chunk) {
      this.body = chunk ? String(chunk) : '';
    },
    json() {
      return this.body ? JSON.parse(this.body) : null;
    }
  };
}

describe('Validation helpers', () => {
  it('validates Messenger handles, links, and realistic display names', () => {
    assert.equal(validateMessenger('m.me/mike.and.meg').valid, true);
    assert.equal(validateMessenger('@mikemeg2027').valid, true);
    assert.equal(validateMessenger('Juan Dela Cruz').valid, true);
    assert.equal(validateMessenger('12345').valid, false);
    assert.equal(validateMessenger('a').valid, false);
  });

  it('normalizes local Singapore RSVP payloads and caps guests at 4', () => {
    const result = validateRsvpPayload({
      origin: 'From Singapore',
      country: 'Should Be Ignored',
      accommodationType: 'Hotel',
      accommodationLocation: 'Ignored',
      guestNames: ['Maria Santos', 'Jose Santos', 'Ana Santos', 'Pedro Santos', 'Extra Fifth'],
      messengerName: 'Maria Santos',
      email: '',
      attendance: 'Joyfully Accepts'
    });

    assert.equal(result.valid, true);
    assert.equal(result.data.guest_count, 4);
    assert.equal(result.data.guest_names.length, 4);
    assert.equal(result.data.country, 'Singapore');
    assert.equal(result.data.accommodation_type, 'N/A (Local Resident)');
    assert.equal(result.data.accommodation_location, '');
  });

  it('enforces overseas country and hotel unless Still Planning', () => {
    const missingCountry = validateRsvpPayload({
      origin: 'Outside Singapore',
      guestNames: ['Guest One'],
      messengerName: 'Guest One',
      attendance: 'Reception Only'
    });
    assert.equal(missingCountry.valid, false);

    const missingHotel = validateRsvpPayload({
      origin: 'Outside Singapore',
      country: 'Philippines',
      accommodationType: 'Hotel',
      guestNames: ['Guest One'],
      messengerName: 'Guest One',
      attendance: 'Reception Only'
    });
    assert.equal(missingHotel.valid, false);

    const stillPlanning = validateRsvpPayload({
      origin: 'Outside Singapore',
      country: 'Philippines',
      accommodationType: 'Still Planning',
      guestNames: ['Guest One'],
      messengerName: 'Guest One',
      attendance: 'Reception Only'
    });
    assert.equal(stillPlanning.valid, true);
    assert.equal(stillPlanning.data.accommodation_location, '');
  });

  it('validates concerns and drops malformed UUID rsvpIds safely', () => {
    const res = validateConcernPayload({
      rsvpId: 'not-a-uuid',
      primaryName: 'Guest One',
      guestNames: ['Guest One'],
      message: 'Need vegetarian meal option.'
    });
    assert.equal(res.valid, true);
    assert.equal(res.data.rsvp_id, null);
    assert.equal(res.data.message, 'Need vegetarian meal option.');
  });

  it('computes open/closed state from settings override and deadline', () => {
    const beforeDeadline = new Date('2026-12-01T00:00:00Z').getTime();
    const afterDeadline = new Date('2027-03-05T00:00:00Z').getTime();

    assert.equal(computeRsvpOpen('auto', beforeDeadline).isOpen, true);
    assert.equal(computeRsvpOpen('auto', afterDeadline).isOpen, false);
    assert.equal(computeRsvpOpen('force_open', afterDeadline).isOpen, true);
    assert.equal(computeRsvpOpen('force_closed', beforeDeadline).isOpen, false);
  });
});

describe('Admin authentication & session cookies', () => {
  const prevPass = process.env.ADMIN_PASSCODE;
  const prevSecret = process.env.SESSION_SECRET;

  beforeEach(() => {
    process.env.ADMIN_PASSCODE = 'May22Wedding!';
    process.env.SESSION_SECRET = 'super-secret-test-key-123';
  });

  afterEach(() => {
    process.env.ADMIN_PASSCODE = prevPass;
    process.env.SESSION_SECRET = prevSecret;
  });

  it('verifies passcode timing-safely', () => {
    assert.equal(verifyPasscode('May22Wedding!'), true);
    assert.equal(verifyPasscode('wrong-pass'), false);
    assert.equal(verifyPasscode(''), false);
  });

  it('signs and verifies HMAC session tokens and rejects expired or tampered tokens', () => {
    const now = 1_700_000_000;
    const token = createSessionToken(now);
    assert.ok(verifySessionToken(token, now + 60));
    assert.equal(verifySessionToken(token, now + 60 * 60 * 24 * 8), null);
    assert.equal(verifySessionToken(`${token}tampered`, now + 60), null);
  });

  it('rejects unauthenticated requests with 401 and allows authenticated cookies', () => {
    const res401 = createMockRes();
    const denied = requireAdmin({ headers: {} }, res401);
    assert.equal(denied, null);
    assert.equal(res401.statusCode, 401);

    const token = createSessionToken();
    const resOk = createMockRes();
    const allowed = requireAdmin(
      { headers: { cookie: `mm_admin_session=${encodeURIComponent(token)}` } },
      resOk
    );
    assert.equal(allowed.role, 'admin');
  });
});

describe('Stats, CSV export & email formatting', () => {
  it('computes accurate party vs individual headcounts', () => {
    const stats = computeDashboardStats(
      [
        { guest_count: 3, attendance: 'Joyfully Accepts', origin: 'From Singapore' },
        { guest_count: 2, attendance: 'Ceremony Only', origin: 'Outside Singapore' },
        { guest_count: 1, attendance: 'Reception Only', origin: 'Outside Singapore' },
        { guest_count: 2, attendance: 'Regretfully Declines', origin: 'From Singapore' }
      ],
      [{ status: 'open' }, { status: 'resolved' }]
    );

    assert.equal(stats.totalParties, 4);
    assert.equal(stats.attendingParties, 3);
    assert.equal(stats.decliningParties, 1);
    assert.equal(stats.totalGuestsResponded, 8);
    assert.equal(stats.attendingGuests, 6);
    assert.equal(stats.ceremonyGuests, 5);
    assert.equal(stats.receptionGuests, 4);
    assert.equal(stats.declinedGuests, 2);
    assert.equal(stats.overseasParties, 2);
    assert.equal(stats.overseasGuests, 3);
    assert.equal(stats.openConcerns, 1);
  });

  it('neutralizes spreadsheet formula injection in CSV export and escapes HTML in receipt emails', () => {
    assert.equal(escapeCsvCell('=HYPERLINK("bad")'), `"'=HYPERLINK(""bad"")"`);
    const csv = buildRsvpsCsv([
      {
        created_at: '2026-11-29T12:00:00Z',
        primary_name: '=Alice',
        guest_count: 2,
        guest_names: ['=Alice', 'Bob'],
        attendance: 'Joyfully Accepts',
        origin: 'From Singapore',
        country: 'Singapore'
      }
    ]);
    assert.ok(csv.startsWith('\uFEFF'));
    assert.ok(csv.includes("'=Alice"));

    const email = buildReceiptEmail({
      guest_names: ['<script>alert(1)</script>'],
      guest_count: 1,
      attendance: 'Joyfully Accepts',
      origin: 'From Singapore',
      messenger_name: 'Guest & Co'
    });
    assert.equal(email.html.includes('<script>'), false);
    assert.ok(email.html.includes('&lt;script&gt;'));
    assert.ok(email.html.includes('Church of St Teresa'));
  });

  it('sends confirmation receipt via Gmail SMTP and handles transport errors gracefully', async () => {
    const prevHost = process.env.SMTP_HOST;
    const prevPort = process.env.SMTP_PORT;
    const prevUser = process.env.SMTP_USER;
    const prevPass = process.env.SMTP_PASS;

    process.env.SMTP_HOST = 'smtp.gmail.com';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_USER = 'mikeandmeg2027@gmail.com';
    process.env.SMTP_PASS = 'abcd efgh ijkl mnop';

    try {
      let transportConfig = null;
      let mailedPayload = null;
      const okRes = await sendRsvpReceiptEmail(
        {
          guest_names: ['Elena Cruz'],
          guest_count: 1,
          attendance: 'Joyfully Accepts',
          origin: 'From Singapore',
          messenger_name: 'Elena Cruz',
          email: 'elena@example.com'
        },
        {
          createTransport: (cfg) => {
            transportConfig = cfg;
            return {
              sendMail: async (msg) => {
                mailedPayload = msg;
                return { messageId: 'ok-1' };
              }
            };
          }
        }
      );

      assert.equal(okRes.status, 'sent');
      assert.equal(okRes.provider, 'smtp');
      assert.equal(transportConfig.host, 'smtp.gmail.com');
      assert.equal(transportConfig.port, 465);
      assert.equal(transportConfig.secure, true);
      assert.equal(transportConfig.auth.pass, 'abcdefghijklmnop');
      assert.equal(mailedPayload.to, 'elena@example.com');

      const failRes = await sendRsvpReceiptEmail(
        {
          guest_names: ['Elena Cruz'],
          guest_count: 1,
          attendance: 'Joyfully Accepts',
          origin: 'From Singapore',
          messenger_name: 'Elena Cruz',
          email: 'elena@example.com'
        },
        {
          createTransport: () => ({
            sendMail: async () => {
              throw new Error('Invalid login');
            }
          })
        }
      );
      assert.equal(failRes.status, 'failed');
      assert.equal(failRes.sent, false);
    } finally {
      process.env.SMTP_HOST = prevHost;
      process.env.SMTP_PORT = prevPort;
      process.env.SMTP_USER = prevUser;
      process.env.SMTP_PASS = prevPass;
    }
  });
});

describe('API Route Handlers (Mocked DB & Auth)', () => {
  it('POST /api/rsvp blocks submission when admin set mode to force_closed', async () => {
    const fakeDb = {
      from(table) {
        assert.equal(table, 'app_settings');
        return {
          select() {
            return {
              eq() {
                return {
                  maybeSingle: async () => ({ data: { value: 'force_closed' }, error: null })
                };
              }
            };
          }
        };
      }
    };

    const handler = createRsvpHandler({ getSupabaseAdmin: () => fakeDb });
    const req = {
      method: 'POST',
      body: {
        origin: 'From Singapore',
        guestNames: ['Elena Cruz'],
        messengerName: 'Elena Cruz',
        attendance: 'Joyfully Accepts'
      }
    };
    const res = createMockRes();
    await handler(req, res);

    assert.equal(res.statusCode, 403);
    assert.equal(res.json().ok, false);
  });

  it('POST /api/rsvp inserts record, sends receipt email, updates email_status, and returns 201', async () => {
    const updates = [];
    const insertedRow = {
      id: '11111111-1111-4111-8111-111111111111',
      primary_name: 'Elena Cruz',
      guest_names: ['Elena Cruz', 'Marco Cruz'],
      guest_count: 2,
      origin: 'Outside Singapore',
      country: 'Philippines',
      accommodation_type: 'Hotel',
      accommodation_location: 'JW Marriott',
      accommodation_notes: 'Arriving May 21',
      messenger_name: 'm.me/elena',
      email: 'elena@example.com',
      email_status: 'failed',
      attendance: 'Joyfully Accepts',
      created_at: '2026-11-29T12:00:00Z'
    };

    const fakeDb = {
      from(table) {
        if (table === 'app_settings') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { value: 'auto' }, error: null })
              })
            })
          };
        }
        if (table === 'rsvps') {
          return {
            insert: () => ({
              select: () => ({
                single: async () => ({ data: insertedRow, error: null })
              })
            }),
            update: (patch) => {
              updates.push(patch);
              return { eq: async () => ({ error: null }) };
            }
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }
    };

    const handler = createRsvpHandler({
      getSupabaseAdmin: () => fakeDb,
      sendRsvpReceiptEmail: async () => ({ status: 'sent', sent: true })
    });
    const req = {
      method: 'POST',
      body: {
        origin: 'Outside Singapore',
        country: 'Philippines',
        accommodationType: 'Hotel',
        accommodationLocation: 'JW Marriott',
        accommodationNotes: 'Arriving May 21',
        guestNames: ['Elena Cruz', 'Marco Cruz'],
        messengerName: 'm.me/elena',
        email: 'elena@example.com',
        attendance: 'Joyfully Accepts'
      }
    };
    const res = createMockRes();
    await handler(req, res);

    assert.equal(res.statusCode, 201);
    const json = res.json();
    assert.equal(json.ok, true);
    assert.equal(json.rsvpId, insertedRow.id);
    assert.equal(json.emailSent, true);
    assert.deepEqual(updates, [{ email_status: 'sent' }]);
  });

  it('POST /api/concerns falls back to null rsvp_id when FK fails', async () => {
    const insertPayloads = [];
    const fakeDb = {
      from() {
        return {
          insert(payload) {
            insertPayloads.push(payload);
            return {
              select: () => ({
                single: async () => {
                  if (insertPayloads.length === 1) {
                    return { data: null, error: { code: '23503', message: 'FK error' } };
                  }
                  return { data: { id: '22222222-2222-4222-8222-222222222222', created_at: '2026-11-29T12:05:00Z' }, error: null };
                }
              })
            };
          }
        };
      }
    };

    const handler = createConcernsHandler({ getSupabaseAdmin: () => fakeDb });
    const req = {
      method: 'POST',
      body: {
        rsvpId: '11111111-1111-4111-8111-111111111111',
        primaryName: 'Elena Cruz',
        guestNames: ['Elena Cruz'],
        message: 'Changing hotel to Raffles'
      }
    };
    const res = createMockRes();
    await handler(req, res);

    assert.equal(res.statusCode, 201);
    assert.equal(insertPayloads.length, 2);
    assert.equal(insertPayloads[0].rsvp_id, '11111111-1111-4111-8111-111111111111');
    assert.equal(insertPayloads[1].rsvp_id, null);
  });

  it('GET /api/admin/rsvps and /api/admin/export enforce auth and return enriched dashboard data & CSV', async () => {
    const fakeDb = {
      from(table) {
        if (table === 'rsvps') {
          return {
            select: () => ({
              order: async () => ({
                data: [
                  {
                    id: '11111111-1111-4111-8111-111111111111',
                    primary_name: 'Elena Cruz',
                    guest_names: ['Elena Cruz', 'Marco Cruz'],
                    guest_count: 2,
                    origin: 'From Singapore',
                    country: 'Singapore',
                    attendance: 'Joyfully Accepts',
                    messenger_name: 'Elena Cruz',
                    email: '',
                    email_status: 'not_provided',
                    created_at: '2026-11-29T12:00:00Z'
                  }
                ],
                error: null
              })
            })
          };
        }
        if (table === 'rsvp_concerns') {
          return {
            select: () => ({
              order: async () => ({
                data: [
                  {
                    id: '22222222-2222-4222-8222-222222222222',
                    rsvp_id: '11111111-1111-4111-8111-111111111111',
                    message: 'Plus-one note',
                    status: 'open'
                  }
                ],
                error: null
              })
            })
          };
        }
        if (table === 'app_settings') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { value: 'auto' }, error: null })
              })
            })
          };
        }
      }
    };

    const rsvpHandler = createAdminRsvpsHandler({
      getSupabaseAdmin: () => fakeDb,
      requireAdmin: () => ({ role: 'admin' })
    });
    const resList = createMockRes();
    await rsvpHandler({ method: 'GET' }, resList);
    assert.equal(resList.statusCode, 200);
    const listBody = resList.json();
    assert.equal(listBody.stats.ceremonyGuests, 2);
    assert.equal(listBody.rsvps[0].concerns.length, 1);

    const exportHandler = createExportHandler({
      getSupabaseAdmin: () => fakeDb,
      requireAdmin: () => ({ role: 'admin' })
    });
    const resCsv = createMockRes();
    await exportHandler({ method: 'GET' }, resCsv);
    assert.equal(resCsv.statusCode, 200);
    assert.equal(resCsv.headers['content-type'], 'text/csv; charset=utf-8');
    assert.ok(resCsv.body.includes('Elena Cruz; Marco Cruz'));
  });

  it('GET /api/status returns graceful deadline fallback', async () => {
    const handler = createStatusHandler({
      getSupabaseAdmin: () => {
        throw new Error('Missing env');
      }
    });
    const res = createMockRes();
    await handler({ method: 'GET' }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().ok, true);
    assert.equal(res.json().mode, 'auto');
  });

  it('PATCH & DELETE /api/admin/rsvps update modes, concerns, rsvps, and delete records', async () => {
    const ops = [];
    const fakeDb = {
      from(table) {
        return {
          upsert(data) {
            ops.push(['upsert', table, data]);
            return Promise.resolve({ error: null });
          },
          update(data) {
            ops.push(['update', table, data]);
            return {
              eq() {
                return {
                  select: () => ({
                    single: async () => ({ data: { id: '11111111-1111-4111-8111-111111111111', ...data }, error: null })
                  })
                };
              }
            };
          },
          delete() {
            return {
              eq(col, val) {
                ops.push(['delete', table, col, val]);
                return Promise.resolve({ error: null });
              }
            };
          }
        };
      }
    };

    const handler = createAdminRsvpsHandler({
      getSupabaseAdmin: () => fakeDb,
      requireAdmin: () => ({ role: 'admin' })
    });

    const resMode = createMockRes();
    await handler({ method: 'PATCH', body: { action: 'set_rsvp_mode', mode: 'force_closed' } }, resMode);
    assert.equal(resMode.statusCode, 200);
    assert.equal(resMode.json().rsvpStatus.isOpen, false);

    const resConcern = createMockRes();
    await handler(
      {
        method: 'PATCH',
        body: { action: 'update_concern', id: '22222222-2222-4222-8222-222222222222', status: 'resolved', adminNote: 'Handled on Messenger' }
      },
      resConcern
    );
    assert.equal(resConcern.statusCode, 200);
    assert.equal(resConcern.json().concern.status, 'resolved');

    const resDelete = createMockRes();
    await handler(
      { method: 'DELETE', body: { id: '11111111-1111-4111-8111-111111111111', type: 'rsvp' } },
      resDelete
    );
    assert.equal(resDelete.statusCode, 200);
    assert.equal(ops.length, 3);
  });
});
