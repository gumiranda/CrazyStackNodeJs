import { Pool } from "pg";
import { env } from "../../config";

// `ssl` can be turned off for a local database with `?sslmode=disable` in DATABASE_URL.
export const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: true,
});

export async function connect(): Promise<any> {
  return pool.connect();
}

export async function closePool() {
  if (pool.ended) {
    return;
  }
  await pool.end();
}

// pg already discards the broken idle client: the pool opens a new one on the next query.
pool.on("error", (err) => {
  console.error("Unexpected error on idle PostgreSQL client:", err.message);
});
