import { z } from "zod";

/** Key that Woovi publishes to verify `x-webhook-signature` in production. It is public. */
const WOOVI_PUBLIC_KEY =
  "LS0tLS1CRUdJTiBQVUJMSUMgS0VZLS0tLS0KTUlHZk1BMEdDU3FHU0liM0RRRUJBUVVBQTRHTkFEQ0JpUUtCZ1FDLytOdElranpldnZxRCtJM01NdjNiTFhEdApwdnhCalk0QnNSclNkY2EzcnRBd01jUllZdnhTbmQ3amFnVkxwY3RNaU94UU84aWVVQ0tMU1dIcHNNQWpPL3paCldNS2Jxb0c4TU5waS91M2ZwNnp6MG1jSENPU3FZc1BVVUcxOWJ1VzhiaXM1WloySVpnQk9iV1NwVHZKMGNuajYKSEtCQUE4MkpsbitsR3dTMU13SURBUUFCCi0tLS0tRU5EIFBVQkxJQyBLRVktLS0tLQo=";

const isTimeZone = (timeZone: string): boolean => {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch (error) {
    return false;
  }
};

export const envSchema = z.object({
  mongoUri: z
    .string()
    .url({ message: "MONGO_URL_PROD inválida" })
    .default("mongodb://127.0.0.1:56328"),
  jwtSecret: z.string().default("secret"),
  jwtRefreshSecret: z.string().default("secret-refresh"),
  /** A stolen access token works until it expires; the session is renewed without a login. */
  jwtExpiresIn: z
    .string()
    .regex(/^\d+[smhd]$/, { message: "JWT_EXPIRES_IN inválido" })
    .default("1h"),
  appUrl: z.string().url({ message: "APP_URL inválida" }).default("http://localhost:3000"),
  resendApiKey: z.string().optional(),
  redisPort: z.coerce.number().default(6379),
  redisUrl: z.string().optional(),
  redisPassword: z.string().optional(),
  redisTls: z.enum(["true", "false"]).default("true"),
  cloudflareAccountId: z.string().default(""),
  bucketName: z.string().default(""),
  awsAccessKeyId: z.string().default(""),
  awsSecretAccessKey: z.string().default(""),
  port: z.coerce.number().default(8080),
  /** "true" behind a proxy: the address of the client comes in X-Forwarded-For. */
  trustProxy: z.enum(["true", "false"]).default("false"),
  environment: z
    .enum(["development", "test", "production"], {
      errorMap: () => ({ message: "O ambiente deve ser development, test ou production" }),
    })
    .default("development"),
  /** Zone of the business hours of the salons, whatever the zone of the server. */
  businessTimezone: z
    .string()
    .refine(isTimeZone, { message: "BUSINESS_TIMEZONE inválido" })
    .default("America/Sao_Paulo"),
  uploadProvider: z.enum(["cloudflare_r2"]).default("cloudflare_r2"),
  googleMapsKey: z.string().default(""),
  kafkaUsername: z.string().default(""),
  kafkaPassword: z.string().default(""),
  kafkaHost: z.string().default("127.0.0.1:9092"),
  kafkaClientId: z.string().default("crazystack"),
  kafkaSsl: z.enum(["true", "false"]).default("true"),
  pagarmeKeySecret: z.string().default(""),
  pagarmeKeyPublic: z.string().default(""),
  wooviKey: z.string().default(""),
  wooviWebhookKey: z.string().default(""),
  wooviPublicKey: z.string().default(WOOVI_PUBLIC_KEY),
  stripeKey: z.string().default(""),
  stripeKeySecret: z.string().default(""),
  database: z.enum(["postgres", "mongodb", "prisma"]).default("mongodb"),
  rabbitMqUrl: z.string().default("amqp://127.0.0.1:5672"),
  databaseUrl: z.string().default(""),
  messageBroker: z.enum(["kafka", "rabbitmq"]).default("rabbitmq"),
});

export type EnvInfer = z.infer<typeof envSchema>;
type Source = Record<string, string | undefined>;

const PLACEHOLDER = /^(secret|YOUR_.*|SEUS_BAGULHO)$/i;
const MINIMUM_SECRET_LENGTH = 16;

const mapEnv = (source: Source) => ({
  uploadProvider: source.UPLOAD_PROVIDER,
  cloudflareAccountId: source.CLOUDFLARE_R2_ACCOUNT_ID,
  bucketName: source.CLOUDFLARE_R2_BUCKET_NAME,
  awsAccessKeyId: source.CLOUDFLARE_R2_ACCESS_KEY_ID,
  awsSecretAccessKey: source.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
  mongoUri: source.MONGO_URL_PROD,
  jwtSecret: source.JWT_SECRET,
  jwtRefreshSecret: source.JWT_REFRESH_SECRET,
  jwtExpiresIn: source.JWT_EXPIRES_IN,
  appUrl: source.APP_URL,
  resendApiKey: source.RESEND_API_KEY,
  port: source.PORT,
  trustProxy: source.TRUST_PROXY,
  environment: source.NODE_ENV,
  businessTimezone: source.BUSINESS_TIMEZONE,
  redisPort: source.REDIS_PORT,
  redisUrl: source.REDIS_URL,
  redisPassword: source.REDIS_PASSWORD,
  redisTls: source.REDIS_TLS,
  googleMapsKey: source.GOOGLE_MAPS_API_KEY,
  kafkaUsername: source.KAFKA_USERNAME,
  kafkaPassword: source.KAFKA_PASSWORD,
  kafkaHost: source.KAFKA_HOST,
  kafkaClientId: source.KAFKA_CLIENT_ID,
  kafkaSsl: source.KAFKA_SSL,
  pagarmeKeySecret: source.PAGARME_SECRET_KEY,
  pagarmeKeyPublic: source.PAGARME_PUBLIC_KEY,
  wooviKey: source.WOOVI_KEY,
  wooviWebhookKey: source.WOOVI_WEBHOOK_SECRET,
  wooviPublicKey: source.WOOVI_WEBHOOK_PUBLIC_KEY,
  stripeKey: source.PUBLIC_STRIPE_KEY,
  stripeKeySecret: source.SECRET_STRIPE_KEY,
  database: source.DATABASE,
  rabbitMqUrl: source.RABBITMQ_URL,
  messageBroker: source.MESSAGE_BROKER,
  databaseUrl: source.DATABASE_URL,
});

/** What the API cannot run without in production, for the database and broker in use. */
const requiredInProduction = ({ database, messageBroker }: EnvInfer) => [
  "JWT_SECRET",
  "JWT_REFRESH_SECRET",
  "APP_URL",
  "RESEND_API_KEY",
  "WOOVI_KEY",
  "WOOVI_WEBHOOK_SECRET",
  database === "mongodb" ? "MONGO_URL_PROD" : "DATABASE_URL",
  ...(messageBroker === "rabbitmq"
    ? ["RABBITMQ_URL"]
    : ["KAFKA_HOST", "KAFKA_CLIENT_ID", "KAFKA_USERNAME", "KAFKA_PASSWORD"]),
];

/** Fails at boot, naming the variables and never their values. */
export const parseEnv = (source: Source): EnvInfer => {
  // `NAME=` in a .env file means "not set", not an empty value
  const filled = Object.fromEntries(Object.entries(source).filter(([, value]) => value));
  const parsed = envSchema.parse(mapEnv(filled));
  if (parsed.environment !== "production") {
    return parsed;
  }
  const missing = requiredInProduction(parsed).filter(
    (name) => !filled[name] || PLACEHOLDER.test(filled[name] as string)
  );
  if (missing.length > 0) {
    throw new Error(`Environment variables missing in production: ${missing.join(", ")}`);
  }
  if (
    [parsed.jwtSecret, parsed.jwtRefreshSecret].some(
      (secret) => secret.length < MINIMUM_SECRET_LENGTH
    )
  ) {
    throw new Error(
      `JWT_SECRET and JWT_REFRESH_SECRET need at least ${MINIMUM_SECRET_LENGTH} characters`
    );
  }
  if (parsed.jwtSecret === parsed.jwtRefreshSecret) {
    throw new Error("JWT_SECRET and JWT_REFRESH_SECRET must be different");
  }
  return parsed;
};

export const env: EnvInfer = parseEnv(process.env);
