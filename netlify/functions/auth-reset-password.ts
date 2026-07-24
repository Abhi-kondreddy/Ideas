import type { Handler } from "@netlify/functions";
import { getPool } from "./_db";
import { hashToken, hashPassword, json, rateLimitOk, clientIp } from "./_auth";

export const handler: Handler = async (event) => {
  try {
    if (event.httpMethod !== "POST") return json(405, { ok: false, error: "Method not allowed" });

    const { token, password } = JSON.parse(event.body || "{}");
    const tk = String(token || "").trim();
    const pw = String(password || "");

    if (!tk) return json(400, { ok: false, error: "Missing reset token." });
    if (pw.length < 6) return json(400, { ok: false, error: "Password must be at least 6 characters." });

    if (!(await rateLimitOk(`resetpw:ip:${clientIp(event)}`, 20, 3600))) {
      return json(429, { ok: false, error: "Too many attempts. Please wait a while." });
    }

    const pool = getPool();
    const res = await pool.query(
      "select id from accounts where reset_token_hash = $1 and reset_expires > now()",
      [hashToken(tk)]
    );
    const account = res.rows[0];
    if (!account) return json(400, { ok: false, error: "This reset link is invalid or has expired." });

    await pool.query(
      "update accounts set password_hash = $1, password_changed_at = now(), reset_token_hash = null, reset_expires = null where id = $2",
      [hashPassword(pw), account.id]
    );

    return json(200, { ok: true });
  } catch (e) {
    console.error("auth-reset-password failed:", e);
    return json(500, { ok: false, error: "Server error" });
  }
};
