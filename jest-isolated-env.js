/**
 * Runs before each test file. The suite calls `deleteMany({})`, so it must never reach a
 * database of the developer: the `.env` file is not loaded and every address that the
 * shell may export is replaced by a local one.
 */
const { randomUUID } = require("crypto");

const url = new URL(process.env.MONGO_URL ?? "mongodb://missing");
const isMemoryServer =
  url.hostname === "127.0.0.1" && url.searchParams.get("replicaSet") === "testset";
if (!isMemoryServer) {
  throw new Error("Tests only run against the in-memory MongoDB started by jest");
}
url.pathname = `/test_${randomUUID()}`;

Object.assign(process.env, {
  NODE_ENV: "test",
  DATABASE: "mongodb",
  MONGO_URL: url.toString(),
  MONGO_URL_PROD: url.toString(),
  DATABASE_URL: "postgres://127.0.0.1:1/none",
  RABBITMQ_URL: "amqp://127.0.0.1:1",
  KAFKA_HOST: "127.0.0.1:1",
  REDIS_URL: "127.0.0.1",
  REDIS_PORT: "1",
  MESSAGE_BROKER: "rabbitmq",
  FUSORARIOBR: "inactive",
  RESEND_API_KEY: "re_test",
});
for (const name of Object.keys(process.env)) {
  if (/^(PG|CLOUDFLARE_|WOOVI_|PAGARME_|GOOGLE_)|STRIPE/.test(name)) {
    delete process.env[name];
  }
}
