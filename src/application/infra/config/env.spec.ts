import { parseEnv } from "./env";

const production = {
  NODE_ENV: "production",
  JWT_SECRET: "a-long-access-secret",
  JWT_REFRESH_SECRET: "a-long-refresh-secret",
  APP_URL: "https://app.example.com",
  RESEND_API_KEY: "re_any",
  WOOVI_KEY: "any_key",
  WOOVI_WEBHOOK_SECRET: "any_webhook_secret",
  MONGO_URL_PROD: "mongodb://db.example.com/app",
  RABBITMQ_URL: "amqp://broker.example.com",
};

describe("parseEnv", () => {
  test("should run in development without any variable", () => {
    expect(parseEnv({})).toMatchObject({
      environment: "development",
      database: "mongodb",
      messageBroker: "rabbitmq",
    });
  });
  test("should accept a complete production environment", () => {
    expect(parseEnv(production)).toMatchObject({ jwtSecret: production.JWT_SECRET });
  });
  test.each(Object.keys(production).filter((name) => name !== "NODE_ENV"))(
    "should not start in production without %s, or with a placeholder",
    (name) => {
      for (const value of [undefined, "", "secret", "YOUR_PAYMENT", "SEUS_BAGULHO"]) {
        expect(() => parseEnv({ ...production, [name]: value })).toThrow(
          /Environment variables missing|inválida/
        );
      }
    }
  );
  test("should require only what the chosen database and broker use", () => {
    const { MONGO_URL_PROD, RABBITMQ_URL, ...rest } = production;
    const other = { ...rest, DATABASE: "postgres", MESSAGE_BROKER: "kafka" };
    expect(() => parseEnv(other)).toThrow(
      "Environment variables missing in production: DATABASE_URL, KAFKA_HOST, KAFKA_CLIENT_ID, KAFKA_USERNAME, KAFKA_PASSWORD"
    );
  });
  test("should refuse weak or repeated JWT secrets in production", () => {
    expect(() => parseEnv({ ...production, JWT_SECRET: "short" })).toThrow(
      "at least 16 characters"
    );
    expect(() =>
      parseEnv({ ...production, JWT_SECRET: production.JWT_REFRESH_SECRET })
    ).toThrow("must be different");
  });
  test("should never show a value in the error", () => {
    const secret = "very-private-value";
    try {
      parseEnv({ ...production, WOOVI_KEY: "", RABBITMQ_URL: secret });
      throw new Error("should have failed");
    } catch (error: any) {
      expect(error.message).toContain("WOOVI_KEY");
      expect(error.message).not.toContain(secret);
    }
  });
});
