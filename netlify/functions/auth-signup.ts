import type { Handler } from "@netlify/functions";
import { getPool } from "./_db";
import { hashPassword, signToken, json, rateLimitOk, clientIp } from "./_auth";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const handler: Handler = async (event) => {
  try {
    if (event.httpMethod !== "POST") return json(405, { ok: false, error: "Method not allowed" });

    const { email, password } = JSON.parse(event.body || "{}");
    const em = String(email || "").trim().toLowerCase();
    // Normalize so every stored password is clean (no leading/trailing spaces).
    const pw = String(password || "").trim();

    if (!EMAIL_RE.test(em)) return json(400, { ok: false, error: "Enter a valid email address." });
    if (pw.length < 6) return json(400, { ok: false, error: "Password must be at least 6 characters." });

    if (!(await rateLimitOk(`signup:ip:${clientIp(event)}`, 10, 3600))) {
      return json(429, { ok: false, error: "Too many sign-up attempts. Please wait a while." });
    }

    const pool = getPool();
    const existing = await pool.query("select id from accounts where email = $1", [em]);
    if (existing.rows.length) return json(409, { ok: false, error: "An account with this email already exists." });

    const res = await pool.query(
      "insert into accounts (email, password_hash) values ($1, $2) returning id",
      [em, hashPassword(pw)]
    );
    const id = res.rows[0].id as string;
    const token = signToken({ sub: id, email: em });

    return json(200, { ok: true, token, email: em });
  } catch (e) {
    console.error("auth-signup failed:", e);
    return json(500, { ok: false, error: "Server error" });
  }
};
