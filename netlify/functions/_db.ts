import { Pool } from "pg";

// Reuse a single pool across warm function invocations. In a serverless
// environment each warm instance keeps its own pool, so keep it tiny to avoid
// exhausting Postgres/Neon connection limits under concurrency.
let pool: Pool | null = null;

function sslConfig() {
  // Verify TLS by default (Neon and most providers use publicly-trusted CAs).
  // A custom CA can be supplied via env; verification can only be disabled by
  // an explicit opt-in, never silently.
  const ca = process.env.DATABASE_CA || process.env.PGSSLROOTCERT;
  if (process.env.DATABASE_SSL_INSECURE === "true") {
    return { rejectUnauthorized: false };
  }
  if (ca) return { ca, rejectUnauthorized: true };
  return { rejectUnauthorized: true };
}

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL,
      ssl: sslConfig(),
      max: 1,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });
  }
  return pool;
}
