import type { Handler } from "@netlify/functions";
import { getPool } from "./_db";
import { requireFreshAuth, verifyPassword, hashPassword, signToken, json } from "./_auth";

export const handler: Handler = async (event) => {
  try {
    if (event.httpMethod !== "POST") return json(405, { ok: false, error: "Method not allowed" });

    const auth = await requireFreshAuth(event);
    if (!auth) return json(401, { ok: false, error: "Unauthorized" });

    const { currentPassword, newPassword } = JSON.parse(event.body || "{}");
    const current = String(currentPassword || "");
    const pw = String(newPassword || "").trim();
    if (pw.length < 6) return json(400, { ok: false, error: "Password must be at least 6 characters." });

    const pool = getPool();
    const res = await pool.query("select password_hash from accounts where id = $1", [auth.userId]);
    const row = res.rows[0];
    // Require proof of the current password before changing it.
    if (!row || !(verifyPassword(current, row.password_hash) || verifyPassword(current.trim(), row.password_hash))) {
      return json(400, { ok: false, error: "Current password is incorrect." });
    }

    // Bumping password_changed_at revokes previously-issued tokens.
    await pool.query(
      "update accounts set password_hash = $1, password_changed_at = now() where id = $2",
      [hashPassword(pw), auth.userId]
    );

    // Issue a fresh token so the current session isn't invalidated by the
    // password_changed_at bump we just made.
    const token = signToken({ sub: auth.userId, email: auth.email });
    return json(200, { ok: true, token, email: auth.email });
  } catch (e) {
    console.error("auth-change-password failed:", e);
    return json(500, { ok: false, error: "Server error" });
  }
};
