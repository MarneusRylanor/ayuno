// Supabase project for the social layer («Consejo de la Vela»).
// The anon (publishable) key is public by design: Row Level Security protects the data.
// Never put the service_role key or the database password here.
export const SUPABASE_URL = '';
export const SUPABASE_ANON_KEY = '';

export const isConfigured = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
