// Contrôle d'accès commun aux fonctions Exmar installées dans le projet du CRM :
// seul un compte Exmar approuvé (exmar.profiles.approved) peut les appeler.
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

export async function requireExmarMember(
  req: Request,
  cors: Record<string, string>,
): Promise<Response | null> {
  const deny = (status: number, error: string) =>
    new Response(JSON.stringify({ error }), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  const bearer = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!bearer) return deny(401, "Connexion requise");

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { db: { schema: "exmar" }, auth: { persistSession: false } },
  );
  const { data: { user }, error } = await admin.auth.getUser(bearer);
  if (error || !user) return deny(401, "Session invalide");

  const { data: profile } = await admin
    .from("profiles").select("approved").eq("id", user.id).maybeSingle();
  if (!profile?.approved) return deny(403, "Compte Exmar non validé");

  return null;
}
