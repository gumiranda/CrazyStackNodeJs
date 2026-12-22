/**
 * Runs after jest-isolated-env.js. The addresses are fixed on purpose, the ones of
 * docker-compose.test.yml: nothing that the shell or a `.env` file exports is used.
 */
Object.assign(process.env, {
  RABBITMQ_URL: "amqp://guest:guest@127.0.0.1:56721",
  KAFKA_HOST: "127.0.0.1:56920",
  KAFKA_SSL: "false",
  REDIS_URL: "127.0.0.1",
  REDIS_PORT: "56790",
  REDIS_TLS: "false",
  DATABASE_URL: "postgres://postgres:test@127.0.0.1:56432/crazystack_test?sslmode=disable",
});
