import { readdirSync, readFileSync } from "fs";
import { resolve } from "path";
import { randomUUID } from "crypto";
import { Client } from "pg";
import { env } from "@/application/infra/config/env";

/**
 * What the README tells to run in an installation that already exists: the block
 * INTEGRIDADE of scripts.sql, over the old tables and their records. It runs in a database
 * of its own, so it does not disturb the acceptance tests. The database goes away with
 * the container of docker-compose.test.yml, which has no volume.
 */
const [oldSchema, integrity] = readFileSync("scripts.sql", "utf8").split(
  /^(?=-- INTEGRIDADE)/m
);
const FIRST_VERSION_OF_THE_RULE = `
  CREATE EXTENSION IF NOT EXISTS btree_gist;
  ALTER TABLE appointment ADD CONSTRAINT "one_active_appointment_per_slot"
  EXCLUDE USING gist ("professionalId" WITH =, tsrange("initDate", "endDate") WITH &&)
  WHERE ("active" AND NOT "cancelled")`;

describe("Update of a PostgreSQL that already exists", () => {
  const url = new URL(env.databaseUrl);
  let db: Client;
  let ids: Record<string, string>;
  beforeAll(async () => {
    if (url.host !== "127.0.0.1:56432") {
      throw new Error("Only the server of docker-compose.test.yml can be used");
    }
    const database = `migration_${randomUUID().replace(/-/g, "")}`;
    const admin = new Client({ connectionString: url.toString() });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${database}`);
    await admin.end();
    url.pathname = `/${database}`;
    db = new Client({ connectionString: url.toString() });
    await db.connect();
  });
  afterAll(() => db.end());

  const insert = async (table: string, data: any): Promise<string> => {
    const keys = Object.keys(data);
    const { rows } = await db.query(
      `INSERT INTO "${table}" (${keys.map((key) => `"${key}"`)})
       VALUES (${keys.map((_, index) => `$${index + 1}`)}) RETURNING "_id"`,
      Object.values(data)
    );
    return rows[0]._id;
  };
  const appointment = (init: string, end: string, data: any = {}) =>
    insert("appointment", {
      requestId: ids.request,
      serviceId: ids.service,
      ownerId: ids.owner,
      clientId: ids.client,
      professionalId: ids.user,
      createdById: ids.user,
      status: 1,
      initDate: `2043-02-23 ${init}`,
      endDate: `2043-02-23 ${end}`,
      ...data,
    });
  const rules = async () => {
    const { rows } = await db.query(
      `SELECT pg_get_constraintdef(oid) AS rule FROM pg_constraint
       WHERE conname = 'one_active_appointment_per_slot'`
    );
    return rows.map(({ rule }) => rule);
  };

  test("should keep the records, replace the old rule and accept to be repeated", async () => {
    await db.query(oldSchema);
    await db.query(FIRST_VERSION_OF_THE_RULE);
    const user = randomUUID();
    await insert("users", {
      _id: user,
      name: "Old",
      email: "old@example.com",
      password: "hash",
      role: "owner",
      createdById: user,
    });
    const by = { createdById: user, name: "Old" };
    const owner = await insert("owner", { ...by, minimumTimeForReSchedule: 30 });
    const client = await insert("client", { ...by, userId: user, ownerId: owner });
    const category = await insert("category", by);
    const service = await insert("service", {
      ...by,
      price: 50,
      comission: 50,
      duration: 60,
      categoryId: category,
    });
    const request = await insert("request", {
      createdById: user,
      message: "Olá",
      serviceId: service,
      ownerId: owner,
      clientId: client,
      clientUserId: user,
      professionalId: user,
      createdForId: user,
      status: 0,
      initDate: "2043-02-23 12:00",
      endDate: "2043-02-23 13:00",
      duration: 60,
    });
    ids = { user, owner, client, service, request };
    const old = await appointment("12:00", "13:00");

    await db.query(integrity);
    await db.query(integrity);

    const { rows } = await db.query("SELECT * FROM appointment");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ _id: old, busyUntil: null, serviceIds: null });
    expect((await db.query("SELECT 1 FROM request")).rowCount).toBe(1);
    expect(await rules()).toEqual([expect.stringContaining("busyUntil")]);
  });
  test("should have a column for each field that the API writes", async () => {
    const { rows } = await db.query(
      "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'"
    );
    const columns = new Set(rows.map((row) => `${row.table_name}.${row.column_name}`));
    const entities = (readdirSync("src/slices", { recursive: true }) as string[]).filter(
      (file) => file.endsWith("Entity.ts")
    );
    expect(entities.length).toBeGreaterThan(25);
    const missing = entities.flatMap((file) => {
      const [[name, Entity]] = Object.entries<any>(require(resolve("src/slices", file)))
        // Some files export helpers too
        .filter(([key]) => key.endsWith("Entity"));
      const table = name === "UserEntity" ? "users" : name.replace("Entity", "");
      return Object.keys(new Entity({}))
        .map((field) => `${table[0].toLowerCase()}${table.slice(1)}.${field}`)
        .filter((column) => !columns.has(column));
    });
    expect(missing).toEqual([]);
  });
  test("should count the time to clean, and still protect the old records", async () => {
    const taken = { code: "23P01" };
    await expect(appointment("12:30", "13:30")).rejects.toMatchObject(taken);
    await appointment("14:00", "15:00", { busyUntil: "2043-02-23 15:30" });
    await expect(appointment("15:00", "16:00")).rejects.toMatchObject(taken);
    await appointment("15:30", "16:30");
  });
  test("should store the same request only once while it waits", async () => {
    const { rows } = await db.query("SELECT * FROM request");
    const { _id, ...request } = { ...rows[0], pendingKey: "key" };
    const first = await insert("request", request);
    await expect(insert("request", request)).rejects.toMatchObject({ code: "23505" });
    await db.query('UPDATE request SET status = 4 WHERE "_id" = $1', [first]);
    await insert("request", request);
  });
});
