import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "https://monthly-flo-website.vercel.app",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Vary": "Origin",
  "Content-Type": "application/json",
};

const respond = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return respond({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return respond({ error: "Authentication required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return respond({ error: "Account deletion is temporarily unavailable" }, 500);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const token = authHeader.slice(7).trim();
  const { data, error: authError } = await admin.auth.getUser(token);
  if (authError || !data.user) return respond({ error: "Invalid or expired session" }, 401);

  // Revoke all refresh-token sessions before deleting the account.
  // Existing access JWTs remain valid until expiry, but the user's rows
  // are deleted by their auth.users foreign-key cascades.
  const { error: revokeError } = await admin.auth.admin.signOut(token, "global");
  if (revokeError) return respond({ error: "Could not securely revoke account sessions. Please try again." }, 500);

  const { error: deleteError } = await admin.auth.admin.deleteUser(data.user.id);
  if (deleteError) return respond({ error: "Could not delete account" }, 500);

  return respond({ success: true }, 200);
});
