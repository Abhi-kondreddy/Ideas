import type { Handler } from "@netlify/functions";
import { getPool } from "./_db";
import { verifyPassword, signToken, json, rateLimitOk, clientIp } from "./_auth";

export const handler: Handler = async (event) => {
  try {
    if (event.httpMethod !== "POST") return json(405, { ok: false, error: "Method not allowed" });

    const { email, password } = JSON.parse(event.body || "{}");
    const em = String(email || "").trim().toLowerCase();
    const pw = String(password || "");

    if (!em || !pw) return json(400, { ok: false, error: "Email and password are required." });

    // Throttle brute-force by both IP and email.
    const ip = clientIp(event);
    const allowed =
      (await rateLimitOk(`login:ip:${ip}`, 20, 300)) &&
      (await rateLimitOk(`login:em:${em}`, 8, 300));
    if (!allowed) {
      return json(429, { ok: false, error: "Too many attempts. Please wait a few minutes." });
    }

    const pool = getPool();
    const res = await pool.query("select id, password_hash from accounts where email = $1", [em]);
    const row = res.rows[0];

    // Accept the password with or without surrounding whitespace, so stray
    // spaces from on-screen keyboards (or older records) don't lock users out.
    const ok = row && (verifyPassword(pw, row.password_hash) || verifyPassword(pw.trim(), row.password_hash));

    // Same generic message whether the email is unknown or the password is wrong.
    if (!ok) {
      return json(401, { ok: false, error: "Incorrect email or password." });
    }

    const token = signToken({ sub: row.id as string, email: em });
    return json(200, { ok: true, token, email: em });
  } catch (e) {
    console.error("auth-login failed:", e);
    return json(500, { ok: false, error: "Server error" });
  }
};
