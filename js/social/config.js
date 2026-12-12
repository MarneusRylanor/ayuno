// Supabase project for the social layer («El Gran Consejo»).
// The publishable key is public by design: Row Level Security protects the data.
// Never put the service_role / secret key or the database password here.
export const SUPABASE_URL = 'https://ykfxbhhwvboofbzkmgpe.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_C1202bQoXTNNeuJX4ZhjNw_GyAjw59N';

// Cloudflare Turnstile site key (public). Empty = CAPTCHA off. Fill it in only together with
// Supabase → Authentication → Attack Protection → CAPTCHA; the secret key goes there, never here.
export const TURNSTILE_SITE_KEY = '';

export const isConfigured = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
