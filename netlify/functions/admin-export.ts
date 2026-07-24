import type { Handler } from "@netlify/functions";
import { getPool } from "./_db";
import { requireFreshAuth, json } from "./_auth";

// Comma-separated owner emails allowed to export everything. Must be configured
// via env — there is no hard-coded fallback, so a missing config fails closed.
const OWNERS = (process.env.OWNER_EMAILS || "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export const handler: Handler = async (event) => {
  try {
    if (event.httpMethod !== "POST") {
      return json(405, { ok: false, error: "Method not allowed" });
    }
    if (OWNERS.length === 0) {
      return json(403, { ok: false, error: "Export is not enabled." });
    }

    const auth = await requireFreshAuth(event);
    if (!auth) return json(401, { ok: false, error: "Unauthorized" });
    if (!OWNERS.includes(auth.email.toLowerCase())) {
      return json(403, { ok: false, error: "Not authorized to export all accounts." });
    }

    const pool = getPool();
    const accounts = await pool.query(
      "select id, email, created_at from accounts order by created_at asc"
    );
    const profiles = await pool.query(
      "select user_id, profile_name, state_json, state_hash, updated_at from user_profiles"
    );

    // Attach each account's dataset by id for a self-contained backup.
    const byUser = new Map<string, any[]>();
    for (const row of profiles.rows) {
      const list = byUser.get(String(row.user_id)) || [];
      list.push(row);
      byUser.set(String(row.user_id), list);
    }

    const data = accounts.rows.map((a: any) => ({
      id: a.id,
      email: a.email,
      createdAt: a.created_at,
      profiles: (byUser.get(String(a.id)) || []).map((p) => ({
        profileName: p.profile_name,
        stateHash: p.state_hash,
        updatedAt: p.updated_at,
        state: p.state_json,
      })),
    }));

    return json(200, {
      ok: true,
      exportedAt: new Date().toISOString(),
      accountCount: accounts.rows.length,
      accounts: data,
    });
  } catch (e) {
    console.error("admin-export failed:", e);
    return json(500, { ok: false, error: "Server error" });
  }
};
