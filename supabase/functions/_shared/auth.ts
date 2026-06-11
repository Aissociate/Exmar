import { createClient, SupabaseClient, User } from "npm:@supabase/supabase-js@2.57.4";

export interface AuthResult {
  user: User;
  admin: SupabaseClient;
}

/**
 * Valide le JWT utilisateur du header Authorization et retourne
 * l'utilisateur authentifié + un client admin (service role).
 * Retourne null si le token est absent ou invalide (la clé anon
 * n'est pas un token utilisateur et est donc rejetée).
 */
export async function requireUser(req: Request): Promise<AuthResult | null> {
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice("Bearer ".length);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    throw new Error("Missing Supabase environment variables");
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) {
    return null;
  }

  return { user: data.user, admin };
}
