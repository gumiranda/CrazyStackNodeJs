import { AsyncLocalStorage } from "async_hooks";
import { Pool, defaults, types } from "pg";
import { env } from "../../config";

// The columns are TIMESTAMP (no time zone): always write and read them as UTC, so the
// stored instant does not depend on the time zone of the server.
defaults.parseInputDatesAsUTC = true;
types.setTypeParser(
  types.builtins.TIMESTAMP,
  (value: string) => new Date(`${value.replace(" ", "T")}Z`)
);

// `ssl` can be turned off for a local database with `?sslmode=disable` in DATABASE_URL.
export const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: true,
});

/** Client of the transaction running in the current async flow (one per request). */
const transactionClient = new AsyncLocalStorage<any>();

export async function connect(): Promise<any> {
  const client = transactionClient.getStore();
  if (client) {
    // Whoever opened the transaction releases the client.
    return {
      query: (...args: any[]) => client.query(...args),
      release: () => undefined,
    };
  }
  return pool.connect();
}

const SERIALIZATION_FAILURE = "40001";
const DEADLOCK = "40P01";
const MAX_ATTEMPTS = 10;

/**
 * Same behavior as the MongoDB transactions: everything is read from one snapshot, and when
 * another transaction changes the same records first, `work` runs again from the beginning.
 */
export async function runInPostgresTransaction<T>(work: () => Promise<T>): Promise<T> {
  if (transactionClient.getStore()) {
    return work();
  }
  for (let attempt = 1; ; attempt++) {
    try {
      return await runOnce(work);
    } catch (error: any) {
      const lostTheRace = [SERIALIZATION_FAILURE, DEADLOCK].includes(error?.code);
      if (!lostTheRace || attempt === MAX_ATTEMPTS) {
        throw error;
      }
    }
  }
}

async function runOnce<T>(work: () => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
    const result = await transactionClient.run(client, work);
    await client.query("COMMIT");
    client.release();
    return result;
  } catch (error) {
    // A client that cannot roll back is destroyed instead of going back to the pool.
    await client.query("ROLLBACK").then(
      () => client.release(),
      (rollbackError: Error) => client.release(rollbackError)
    );
    throw error;
  }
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
