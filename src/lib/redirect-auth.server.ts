// Server-only helpers for the /redirect admin login.
// Credentials come from env vars ADMIN_USERNAME / ADMIN_PASSWORD (set these in
// Cloudflare to change them without touching code). The fallbacks below are the
// ones originally requested.
const DEFAULT_USERNAME = "Backend";
const DEFAULT_PASSWORD = "console";

export const SESSION_COOKIE = "redirect_admin";
export const SESSION_SECONDS = 60 * 60 * 24 * 7; // 7 days

const enc = new TextEncoder();

function creds() {
  return {
    username: process.env["ADMIN_USERNAME"] || DEFAULT_USERNAME,
    password: process.env["ADMIN_PASSWORD"] || DEFAULT_PASSWORD,
  };
}

function toHex(buf: ArrayBuffer) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sign(payload: string) {
  // Key mixes a random server-side secret (stored in KV) with the password, so changing the
  // password immediately invalidates every existing session.
  const { getSessionSecret } = await import("./redirect-store.server");
  const secret = `${await getSessionSecret()}:${creds().password}`;
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", key, enc.encode(payload)));
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function checkCredentials(username: string, password: string) {
  const c = creds();
  const userOk = safeEqual(username, c.username);
  const passOk = safeEqual(password, c.password);
  return userOk && passOk;
}

export async function createSessionToken() {
  const exp = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  return `${exp}.${await sign(exp)}`;
}

export async function verifySessionToken(token: string | undefined) {
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig) return false;
  if (Number(exp) < Date.now() / 1000) return false;
  return safeEqual(sig, await sign(exp));
}
