import type { Handler } from "@netlify/functions";
import { getPool } from "./_db";
import { randomToken, hashToken, json, rateLimitOk, clientIp } from "./_auth";
import { sendResetEmail } from "./_email";

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

export const handler: Handler = async (event) => {
  try {
    if (event.httpMethod !== "POST") return json(405, { ok: false, error: "Method not allowed" });

    const { email } = JSON.parse(event.body || "{}");
    const em = String(email || "").trim().toLowerCase();
    if (!em) return json(400, { ok: false, error: "Email is required." });

    // Throttle reset requests to prevent email bombing / enumeration attempts.
    if (
      !(await rateLimitOk(`reset:ip:${clientIp(event)}`, 10, 3600)) ||
      !(await rateLimitOk(`reset:em:${em}`, 5, 3600))
    ) {
      return json(200, { ok: true }); // same generic response, silently throttled
    }

    const pool = getPool();
    const res = await pool.query("select id from accounts where email = $1", [em]);
    const account = res.rows[0];

    // Only send when the account exists, but always respond the same way so we
    // don't leak which emails are registered.
    if (account) {
      const token = randomToken();
      const expires = new Date(Date.now() + RESET_TTL_MS).toISOString();
      await pool.query(
        "update accounts set reset_token_hash = $1, reset_expires = $2 where id = $3",
        [hashToken(token), expires, account.id]
      );

      const base = (process.env.URL || process.env.DEPLOY_PRIME_URL || "").replace(/\/$/, "");
      const link = `${base}/?reset=${token}`;
      await sendResetEmail(em, link);
    }

    return json(200, { ok: true });
  } catch (e) {
    console.error("auth-request-reset failed:", e);
    return json(500, { ok: false, error: "Server error" });
  }
};
