const { createClient } = require('@supabase/supabase-js');

let cachedClient = null;

/**
 * Returns a server-side Supabase client configured with the service role key.
 * @returns {import('@supabase/supabase-js').SupabaseClient}
 */
function getSupabaseAdmin() {
  if (cachedClient) return cachedClient;

  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    const err = new Error('Server configuration incomplete: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
    err.statusCode = 500;
    throw err;
  }

  cachedClient = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });

  return cachedClient;
}

module.exports = { getSupabaseAdmin };
