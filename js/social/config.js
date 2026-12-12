// Supabase project for the social layer («Consejo de la Vela»).
// The publishable key is public by design: Row Level Security protects the data.
// Never put the service_role / secret key or the database password here.
export const SUPABASE_URL = 'https://ykfxbhhwvboofbzkmgpe.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_C1202bQoXTNNeuJX4ZhjNw_GyAjw59N';

export const isConfigured = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
