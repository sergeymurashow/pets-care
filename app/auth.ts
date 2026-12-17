import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, isVercelDeployment, requiresRemoteDatabase } from "./db";

const tokenLifetime = 15 * 60;
const sessionLifetime = 7 * 24 * 60 * 60;
const emailCooldown = 60;

type EmailAuth = {
  mode: "email";
  origin: string;
  secure: boolean;
  secret: string;
  apiKey: string;
  from: string;
  emails: Set<string>;
};

function normalizeEmail(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)) return;
  return email;
}

function authConfig(): EmailAuth | { mode: "local" | "unavailable" } {
  const env = process.env;
  const { PETSCARE_APP_URL, PETSCARE_TEST_EMAILS, PETSCARE_SESSION_SECRET, RESEND_API_KEY, PETSCARE_EMAIL_FROM, PETSCARE_LEGACY_OWNER_EMAIL } = env;
  const remoteDatabase = requiresRemoteDatabase();
  const requiresAuth = remoteDatabase || [
    PETSCARE_APP_URL, PETSCARE_TEST_EMAILS, PETSCARE_SESSION_SECRET, RESEND_API_KEY,
    PETSCARE_EMAIL_FROM, PETSCARE_LEGACY_OWNER_EMAIL,
  ].some((value) => value !== undefined);
  if (!requiresAuth) return { mode: "local" };
  if (remoteDatabase && (!env.TURSO_DATABASE_URL?.trim() || !env.TURSO_AUTH_TOKEN?.trim())) {
    return { mode: "unavailable" };
  }

  const secret = PETSCARE_SESSION_SECRET?.trim();
  const apiKey = RESEND_API_KEY?.trim();
  const from = PETSCARE_EMAIL_FROM?.trim();
  const emails = PETSCARE_TEST_EMAILS?.split(",").map(normalizeEmail);
  if (!secret || Buffer.byteLength(secret) < 32 || !apiKey || !/^re_[A-Za-z0-9_-]+$/.test(apiKey) || !from ||
      !emails?.length || !emails.every((email): email is string => email !== undefined)) {
    return { mode: "unavailable" };
  }

  const fromAddress = from.match(/^[^<>\r\n]+<([^<>\r\n]+)>$/)?.[1] ?? from;
  if (!normalizeEmail(fromAddress)) return { mode: "unavailable" };

  const configuredUrl = PETSCARE_APP_URL?.trim() ?? (env.VERCEL_URL ? `https://${env.VERCEL_URL}` : "");
  try {
    const url = new URL(configuredUrl);
    const secure = url.protocol === "https:";
    const localHttp = !isVercelDeployment() && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if ((!secure && !localHttp) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
      return { mode: "unavailable" };
    }
    return { mode: "email", origin: url.origin, secure, secret, apiKey, from, emails: new Set(emails) };
  } catch {
    return { mode: "unavailable" };
  }
}

export function authMode() {
  return authConfig().mode;
}

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function sessionCookie(config: EmailAuth) {
  return config.secure ? "__Host-petscare_session" : "petscare_session";
}

function sessionSignature(config: EmailAuth, payload: string) {
  return createHmac("sha256", config.secret).update(`petscare-session:${config.origin}:${payload}`).digest("base64url");
}

export async function currentOwner(): Promise<string | undefined> {
  const config = authConfig();
  if (config.mode === "local") return "local";
  if (config.mode !== "email") return;

  const session = (await cookies()).get(sessionCookie(config))?.value;
  const parts = session?.match(/^([A-Za-z0-9_-]{1,340})\.(\d{1,12})\.([A-Za-z0-9_-]{43})$/);
  if (!parts) return;
  const [, encodedEmail, expires, signature] = parts;
  if (Number(expires) <= nowSeconds()) return;

  const expected = sessionSignature(config, `${encodedEmail}.${expires}`);
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return;

  const email = Buffer.from(encodedEmail, "base64url").toString("utf8");
  if (config.emails.has(email)) return email;
}

export async function requireOwner(): Promise<string> {
  return (await currentOwner()) ?? redirect("/login");
}

export function isLoginToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function authRedirect(path: string) {
  return new Response(null, {
    status: 303,
    headers: { Location: path, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

function rejectForeignOrigin(request: Request, config: EmailAuth) {
  if (request.headers.get("origin") !== config.origin) {
    return new Response(null, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
}

async function readForm(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/x-www-form-urlencoded") return;
  return request.formData().catch(() => undefined);
}

async function setSessionCookie(config: EmailAuth, value: string, maxAge: number) {
  (await cookies()).set(sessionCookie(config), value, {
    httpOnly: true,
    secure: config.secure,
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export async function requestLogin(request: Request) {
  const config = authConfig();
  if (config.mode !== "email") return authRedirect("/login");
  const denied = rejectForeignOrigin(request, config);
  if (denied) return denied;

  const email = normalizeEmail((await readForm(request))?.get("email"));
  if (!email || !config.emails.has(email)) return authRedirect("/login?status=sent");

  const now = nowSeconds();
  const token = randomBytes(32).toString("base64url");
  const database = await db();
  const issued = await database.transaction(async (tx) => {
    const allowed = await tx.get(`
      INSERT INTO auth_login_limits(email, next_send_at) VALUES (?, ?)
      ON CONFLICT(email) DO UPDATE SET next_send_at=excluded.next_send_at
      WHERE auth_login_limits.next_send_at <= ? RETURNING email
    `, email, now + emailCooldown, now);
    if (!allowed) return false;

    await tx.run("DELETE FROM auth_tokens WHERE expires_at <= ?", now);
    await tx.run("DELETE FROM auth_login_limits WHERE next_send_at <= ?", now);
    await tx.run("INSERT INTO auth_tokens(token_hash, email, expires_at) VALUES (?, ?, ?)", tokenHash(token), email, now + tokenLifetime);
    return true;
  });
  if (!issued) return authRedirect("/login?status=sent");

  const link = new URL("/auth/verify", config.origin);
  link.searchParams.set("token", token);
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: config.from,
        to: [email],
        subject: "Вход в PetsCare",
        text: `Откройте ссылку и подтвердите вход в PetsCare. Ссылка действует 15 минут.\n\n${link.href}\n\nЕсли вы не запрашивали вход, проигнорируйте это письмо.`,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) console.error("PetsCare: Resend rejected login email", response.status);
  } catch {
    console.error("PetsCare: Resend login email request failed");
  }

  return authRedirect("/login?status=sent");
}

export async function confirmLogin(request: Request) {
  const config = authConfig();
  if (config.mode !== "email") return authRedirect("/login");
  const denied = rejectForeignOrigin(request, config);
  if (denied) return denied;

  const token = (await readForm(request))?.get("token");
  if (!isLoginToken(token)) return authRedirect("/login?status=invalid");

  const database = await db();
  const now = nowSeconds();
  const owner = await database.get<{ email: string }>(
    "DELETE FROM auth_tokens WHERE token_hash = ? AND expires_at > ? RETURNING email", tokenHash(token), now,
  );
  if (typeof owner?.email !== "string" || !config.emails.has(owner.email)) return authRedirect("/login?status=invalid");

  const payload = `${Buffer.from(owner.email).toString("base64url")}.${now + sessionLifetime}`;
  await setSessionCookie(config, `${payload}.${sessionSignature(config, payload)}`, sessionLifetime);
  return authRedirect("/");
}

export async function logout(request: Request) {
  const config = authConfig();
  if (config.mode !== "email") return authRedirect("/login");
  const denied = rejectForeignOrigin(request, config);
  if (denied) return denied;

  await setSessionCookie(config, "", 0);
  return authRedirect("/login");
}
