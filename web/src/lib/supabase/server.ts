import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const CREDENTIALS_BUCKET = "credentials";

let cachedClient: SupabaseClient | null = null;

/**
 * Returns a server-only Supabase client using the service role key.
 * Never import this module from Client Components.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (cachedClient) return cachedClient;

  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.");
  }

  cachedClient = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedClient;
}
