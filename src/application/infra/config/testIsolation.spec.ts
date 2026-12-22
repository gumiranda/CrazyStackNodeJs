import { spawnSync } from "child_process";
import { env } from "@/application/infra";
import { resetPostgres } from "@/application/helpers/mocks/scenario";

const PRODUCTION = {
  MONGO_URL_PROD: "mongodb+srv://user:password@cluster.example.com/production",
  DATABASE_URL: "postgres://user:password@db.example.com/production",
  RABBITMQ_URL: "amqps://user:password@mq.example.com",
  KAFKA_HOST: "kafka.example.com:9092",
  REDIS_URL: "redis.example.com",
  DATABASE: "postgres",
  NODE_ENV: "production",
  WOOVI_KEY: "live-key",
  SECRET_STRIPE_KEY: "live-key",
  CLOUDFLARE_R2_BUCKET_NAME: "live-bucket",
  PGHOST: "db.example.com",
};
const MEMORY = "mongodb://127.0.0.1:4000/?replicaSet=testset";

/** The suite calls `deleteMany({})`: it must never reach a database that is not its own. */
describe("Isolation of the tests", () => {
  /** What jest does before each file, in the shell of someone with production exported. */
  const prepare = (mongoUrl?: string) =>
    spawnSync(
      process.execPath,
      ["-e", "require('./jest-isolated-env.js');console.log(JSON.stringify(process.env))"],
      {
        env: { ...PRODUCTION, ...(mongoUrl ? { MONGO_URL: mongoUrl } : {}) } as any,
        encoding: "utf8",
      }
    );

  test.each([
    ["no database", undefined],
    ["a remote database", PRODUCTION.MONGO_URL_PROD],
    ["the local database of the developer", "mongodb://127.0.0.1:27017/crazystack"],
    ["a remote replica set", "mongodb://db.example.com/?replicaSet=testset"],
  ])("should not start with %s", (_, url) => {
    const { status, stderr } = prepare(url);
    expect(status).not.toBe(0);
    expect(stderr).toContain("Tests only run against the in-memory MongoDB");
  });
  test("should replace every address and key that the shell exports", () => {
    const { status, stdout } = prepare(MEMORY);
    expect(status).toBe(0);
    expect(stdout).not.toMatch(/example\.com|live-|production/);
    const { MONGO_URL, MONGO_URL_PROD } = JSON.parse(stdout);
    expect(MONGO_URL_PROD).toBe(MONGO_URL);
    expect(MONGO_URL).toMatch(/^mongodb:\/\/127\.0\.0\.1:4000\/test_[0-9a-f-]{36}\?/);
  });
  test("should give each file its own database", () => {
    const names = [prepare(MEMORY), prepare(MEMORY)].map(
      ({ stdout }) => JSON.parse(stdout).MONGO_URL
    );
    expect(names[0]).not.toBe(names[1]);
    expect(env.mongoUri).toMatch(/^mongodb:\/\/127\.0\.0\.1:\d+\/test_/);
  });
  test("should only erase the PostgreSQL of docker-compose.test.yml", async () => {
    const original = env.databaseUrl;
    for (const url of [
      PRODUCTION.DATABASE_URL,
      "postgres://postgres:test@127.0.0.1:5432/crazystack_test",
      "postgres://postgres:test@127.0.0.1:56432/crazystack",
      "postgres://127.0.0.1:56432/crazystack_test@db.example.com/production",
    ]) {
      env.databaseUrl = url;
      await expect(resetPostgres()).rejects.toThrow("can be erased");
    }
    env.databaseUrl = original;
  });
});
