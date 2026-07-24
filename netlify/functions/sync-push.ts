import type { Handler } from "@netlify/functions";
import { getPool } from "./_db";
import { requireFreshAuth, json } from "./_auth";

const PROFILE_NAME = "default";
const MAX_BODY_BYTES = 4_000_000; // ~4MB cap on a single state payload

export const handler: Handler = async (event) => {
  try {
    if (event.httpMethod !== "POST") return json(405, { ok: false, error: "Method not allowed" });

    const auth = await requireFreshAuth(event);
    if (!auth) return json(401, { ok: false, error: "Unauthorized" });

    const body = event.body || "{}";
    if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) {
      return json(413, { ok: false, error: "State is too large to sync." });
    }

    const { state, hash } = JSON.parse(body);
    // Basic shape validation: state must be a plain object, not an array/scalar.
    if (!state || typeof state !== "object" || Array.isArray(state)) {
      return json(400, { ok: false, error: "Invalid state payload." });
    }

    await getPool().query(
      `
      insert into user_profiles (user_id, profile_name, state_json, state_hash, updated_at)
      values ($1, $2, $3::jsonb, $4, now())
      on conflict (user_id, profile_name)
      do update set
        state_json = excluded.state_json,
        state_hash = excluded.state_hash,
        updated_at = now()
      `,
      [auth.userId, PROFILE_NAME, JSON.stringify(state), hash ? String(hash) : null]
    );

    return json(200, { ok: true });
  } catch (e) {
    console.error("sync-push failed:", e);
    return json(500, { ok: false, error: "Server error" });
  }
};
