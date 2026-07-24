import { randomBytes, scryptSync, timingSafeEqual, createHash } from "crypto";
import jwt from "jsonwebtoken";
import type { HandlerEvent } from "@netlify/functions";
import { getPool } from "./_db";

const SCRYPT_KEYLEN = 64;
const TOKEN_TTL = "30d";

// Password hashing with a per-user random salt (stored as "salt:hash").
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = (stored || "").split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(password, salt, SCRYPT_KEYLEN);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export interface TokenClaims {
  sub: string; // account id
  email: string;
}

export function signToken(claims: TokenClaims): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not configured");
  return jwt.sign(claims, secret, { expiresIn: TOKEN_TTL });
}

export function verifyToken(token: string): (TokenClaims & { iat?: number }) | null {
  const secret = process.env.JWT_SECRET;
  if (!secret) return null;
  try {
    const decoded = jwt.verify(token, secret) as jwt.JwtPayload;
    if (!decoded || typeof decoded.sub !== "string" || typeof decoded.email !== "string") return null;
    return { sub: decoded.sub, email: decoded.email, iat: decoded.iat };
  } catch {
    return null;
  }
}

// Extracts and verifies the bearer token; returns the account identity or null.
export function requireAuth(event: HandlerEvent): { userId: string; email: string } | null {
  const header = event.headers["authorization"] || event.headers["Authorization"];
  if (!header || !header.startsWith("Bearer ")) return null;
  const claims = verifyToken(header.slice(7).trim());
  if (!claims) return null;
  return { userId: claims.sub, email: claims.email };
}

// Like requireAuth, but also rejects tokens issued before the account's last
// password change (server-side revocation on password reset/change). Falls back
// to allowing the token if the password_changed_at column isn't present yet.
export async function requireFreshAuth(
  event: HandlerEvent
): Promise<{ userId: string; email: string } | null> {
  const header = event.headers["authorization"] || event.headers["Authorization"];
  if (!header || !header.startsWith("Bearer ")) return null;
  const claims = verifyToken(header.slice(7).trim());
  if (!claims) return null;
  try {
    const res = await getPool().query(
      "select extract(epoch from password_changed_at) as pwc from accounts where id = $1",
      [claims.sub]
    );
    const pwc = Number(res.rows[0]?.pwc || 0);
    // 10s grace absorbs clock skew between the DB and function runtimes so a
    // freshly-issued token isn't rejected on its first authed call.
    if (claims.iat && pwc && claims.iat < Math.floor(pwc) - 10) return null;
  } catch {
    /* column not migrated yet — don't lock users out */
  }
  return { userId: claims.sub, email: claims.email };
}

// Simple DB-backed fixed-window rate limiter. Returns true when the request is
// allowed, false when the caller has exceeded `max` within `windowSec`.
export async function rateLimitOk(key: string, max: number, windowSec: number): Promise<boolean> {
  try {
    const res = await getPool().query(
      `insert into auth_attempts (key, count, window_start)
       values ($1, 1, now())
       on conflict (key) do update set
         count = case when auth_attempts.window_start < now() - ($2 || ' seconds')::interval
                      then 1 else auth_attempts.count + 1 end,
         window_start = case when auth_attempts.window_start < now() - ($2 || ' seconds')::interval
                             then now() else auth_attempts.window_start end
       returning count`,
      [key, String(windowSec)]
    );
    return Number(res.rows[0]?.count ?? 1) <= max;
  } catch {
    // If the table isn't migrated, fail open rather than blocking all auth.
    return true;
  }
}

// Best-effort client identifier for rate-limit keys.
export function clientIp(event: HandlerEvent): string {
  const xff = event.headers["x-forwarded-for"] || event.headers["X-Forwarded-For"];
  if (xff) return String(xff).split(",")[0].trim();
  return (
    (event.headers["x-nf-client-connection-ip"] as string) ||
    (event.headers["client-ip"] as string) ||
    "unknown"
  );
}

// Opaque reset tokens: a random value emailed to the user; only its SHA-256
// hash is stored, so a database leak can't be used to reset accounts.
export function randomToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function json(statusCode: number, body: unknown) {
  return {
    statusCode,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}
