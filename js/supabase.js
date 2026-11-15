// The publishable key is meant to be public: row level security in supabase_schema.sql
// is what keeps each person's data private.
const supabaseUrl = 'https://bkgltvuhciyoyzsfisyr.supabase.co';
const supabasePublishableKey = 'sb_publishable_yzIXbMF5cNDJO1CH0_xHmg_lmtCfvlN';

export const supabaseClient = window.supabase.createClient(supabaseUrl, supabasePublishableKey);
