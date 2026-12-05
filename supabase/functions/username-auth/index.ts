import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigins = new Set(["https://monthly-flo-website.vercel.app", "http://localhost:4173", "http://127.0.0.1:4173"]);
const headersFor = (origin: string | null) => ({
  "Access-Control-Allow-Origin": allowedOrigins.has(origin ?? "") ? origin! : "https://monthly-flo-website.vercel.app",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Vary": "Origin",
  "Content-Type": "application/json",
});
const json = (body: unknown, status: number, headers: Record<string, string>) => new Response(JSON.stringify(body), { status, headers });
const normalizeUsername = (value: unknown) => typeof value === "string" ? value.trim().toLowerCase() : "";
const normalizeCode = (value: unknown) => typeof value === "string" ? value.trim().toUpperCase().replace(/^JB-/, "").replace(/[^A-F0-9]/g, "") : "";
function randomHex(bytes: number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), b => b.toString(16).padStart(2, "0")).join("");
}
async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}
function makeCode() {
  return "JB-" + randomHex(24).toUpperCase().match(/.{1,6}/g)!.join("-");
}
async function isLeakedPassword(password: string): Promise<boolean> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(password));
  const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  // K-anonymity: only the first five hash characters are sent to the public range API.
  const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
    headers: { "Add-Padding": "true" },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("PASSWORD_CHECK_UNAVAILABLE");
  const ranges = await response.text();
  return ranges.split(/\r?\n/).some(line => {
    const [candidate, count] = line.trim().split(":");
    return candidate?.toUpperCase() === suffix && Number(count) > 0;
  });
}
function passwordPolicyError(password: string) {
  if (password.length < 12 || password.length > 72) return "Use a password between 12 and 72 characters.";
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return "Include an uppercase letter, a lowercase letter, a number, and a symbol.";
  }
  return "";
}
async function validatePassword(password: string) {
  const policyError = passwordPolicyError(password);
  if (policyError) return { error: policyError, unavailable: false };
  try {
    if (await isLeakedPassword(password)) return { error: "This password appears in known data breaches. Choose a different password you have never used elsewhere.", unavailable: false };
    return { error: "", unavailable: false };
  } catch {
    return { error: "Password safety checking is temporarily unavailable. Please try again shortly.", unavailable: true };
  }
}
async function rateAllowed(admin: ReturnType<typeof createClient>, req: Request, action: string, max: number) {
  const clientIp = req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const keyHash = await sha256(clientIp + "|" + action);
  const { data, error } = await admin.rpc("consume_public_auth_rate_limit", { p_key_hash: keyHash, p_action: action, p_max: max, p_window_seconds: 900 });
  return !error && data === true;
}

Deno.serve(async (req: Request) => {
  const headers = headersFor(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, headers);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return json({ error: "Authentication is temporarily unavailable." }, 500, headers);
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });

  try {
    const body = await req.json();
    const action = body?.action;
    if (action === "signup") {
      if (!(await rateAllowed(admin, req, "signup", 8))) return json({ error: "Too many attempts. Please try again in 15 minutes." }, 429, headers);
      const username = normalizeUsername(body.username);
      const password = typeof body.password === "string" ? body.password : "";
      if (!/^[a-z0-9_]{3,20}$/.test(username)) return json({ error: "Choose a username with 3–20 letters, numbers, or underscores." }, 400, headers);
      const passwordCheck = await validatePassword(password);
      if (passwordCheck.error) return json({ error: passwordCheck.error }, passwordCheck.unavailable ? 503 : 400, headers);
      const recoveryCode = makeCode();
      const salt = randomHex(16);
      const recoveryHash = await sha256(salt + normalizeCode(recoveryCode));
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email: username + "@accounts.jaebloom.invalid",
        password,
        email_confirm: true,
        user_metadata: { username, auth_method: "username" },
      });
      if (createError || !created.user) return json({ error: "That username may already be taken. Try another." }, 409, headers);
      const { error: profileError } = await admin.from("username_accounts").insert({ user_id: created.user.id, username, recovery_salt: salt, recovery_hash: recoveryHash });
      if (profileError) {
        await admin.auth.admin.deleteUser(created.user.id);
        return json({ error: profileError.code === "23505" ? "That username is already taken." : "Could not create the account. Please try again." }, 409, headers);
      }
      return json({ success: true, username, recoveryCode }, 201, headers);
    }

    if (action === "recover") {
      if (!(await rateAllowed(admin, req, "recover", 12))) return json({ error: "Too many attempts. Please try again in 15 minutes." }, 429, headers);
      const username = normalizeUsername(body.username);
      const code = normalizeCode(body.recoveryCode);
      const password = typeof body.newPassword === "string" ? body.newPassword : "";
      if (!/^[a-z0-9_]{3,20}$/.test(username) || code.length !== 48) {
        return json({ error: "Username, recovery code, or new password is invalid." }, 400, headers);
      }
      const passwordCheck = await validatePassword(password);
      if (passwordCheck.error) return json({ error: passwordCheck.error }, passwordCheck.unavailable ? 503 : 400, headers);
      const { data: profile } = await admin.from("username_accounts").select("user_id,recovery_salt,recovery_hash").eq("username", username).maybeSingle();
      const candidate = profile?.recovery_salt && profile?.recovery_hash ? await sha256(profile.recovery_salt + code) : "";
      if (!profile || !profile.recovery_hash || candidate !== profile.recovery_hash) {
        return json({ error: "Username or recovery code is incorrect, or the code has already been used." }, 400, headers);
      }
      const { data: consumed, error: consumeError } = await admin.from("username_accounts")
        .update({ recovery_hash: null, recovery_salt: null })
        .eq("user_id", profile.user_id).eq("recovery_hash", profile.recovery_hash)
        .select("user_id").maybeSingle();
      if (consumeError || !consumed) return json({ error: "Username or recovery code is incorrect, or the code has already been used." }, 400, headers);
      const { error: updateError } = await admin.auth.admin.updateUserById(profile.user_id, { password });
      if (updateError) {
        await admin.from("username_accounts").update({ recovery_salt: profile.recovery_salt, recovery_hash: profile.recovery_hash }).eq("user_id", profile.user_id).is("recovery_hash", null);
        return json({ error: "Could not update the password. Please try again with your recovery code." }, 500, headers);
      }
      return json({ success: true }, 200, headers);
    }

    if (action === "rotate-recovery-code") {
      const authHeader = req.headers.get("Authorization") || ""; const token = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
      if (!token) return json({ error: "Sign in to generate a new recovery code." }, 401, headers);
      const { data: auth, error: authError } = await admin.auth.getUser(token);
      if (authError || !auth.user) return json({ error: "Your session has expired. Sign in again." }, 401, headers);
      const code = makeCode();
      const salt = randomHex(16);
      const hash = await sha256(salt + normalizeCode(code));
      const { error } = await admin.from("username_accounts").update({ recovery_salt: salt, recovery_hash: hash }).eq("user_id", auth.user.id);
      if (error) return json({ error: "Could not generate a new recovery code." }, 500, headers);
      return json({ success: true, recoveryCode: code }, 200, headers);
    }
    return json({ error: "Unknown action." }, 400, headers);
  } catch {
    return json({ error: "Could not complete the request. Please try again." }, 400, headers);
  }
});
