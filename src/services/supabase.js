const { createClient } = require('@supabase/supabase-js');
const { supabase: cfg } = require('../config/env');

const supabase = createClient(cfg.url, cfg.serviceKey, {
  auth: { persistSession: false },
  global: { fetch: (...args) => fetch(...args) }
});

module.exports = supabase;
