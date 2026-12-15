export const SUPABASE_URL = "https://yecgydiwszpivlbquaqi.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_nhiGmZi39ID3YqnLMAvHCg_k6FZNlEt";

export const isSupabaseConfigured =
  SUPABASE_URL.startsWith("https://") &&
  SUPABASE_ANON_KEY.length > 20;
