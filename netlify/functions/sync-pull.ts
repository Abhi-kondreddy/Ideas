import type { Handler } from "@netlify/functions";
import { getPool } from "./_db";
import { requireFreshAuth, json } from "./_auth";

const PROFILE_NAME = "default";

export const handler: Handler = async (event) => {
  try {
    if (event.httpMethod !== "POST") return json(405, { ok: false, error: "Method not allowed" });

    const auth = await requireFreshAuth(event);
    if (!auth) return json(401, { ok: false, error: "Unauthorized" });

    const res = await getPool().query(
      `
      select state_json, state_hash, updated_at
      from user_profiles
      where user_id = $1 and profile_name = $2
      limit 1
      `,
      [auth.userId, PROFILE_NAME]
    );

    if (!res.rows.length) return json(200, { ok: true, found: false });

    const row = res.rows[0];
    return json(200, {
      ok: true,
      found: true,
      state: row.state_json,
      hash: row.state_hash,
      updatedAt: row.updated_at,
    });
  } catch (e) {
    console.error("sync-pull failed:", e);
    return json(500, { ok: false, error: "Server error" });
  }
};
