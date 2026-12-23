import {
  signupAdapter,
  loginAdapter,
  verifyEmailAdapter,
  resendVerificationAdapter,
} from "./authAdapter";
import {
  signupPostSchema,
  loginPostSchema,
  verifyEmailSchema,
  resendEmailSchema,
} from "./authSchema";
import { WebSocketAdapter } from "@/application/infra/messaging";
import { makeAuthMiddleware } from "@/application/infra/middlewares";
import { makeLoadMapRouteFactory } from "@/slices/mapRoute/useCases";

const TOO_MANY = "Muitas tentativas. Tente novamente em alguns minutos.";
/** Slows down who guesses a password or a code, without blocking the real owner of the e-mail. */
const rateLimit = {
  max: 10,
  timeWindow: "10 minutes",
  hook: "preHandler",
  keyGenerator: ({ ip, body }: any) => `${ip}:${String(body?.email).toLowerCase()}`,
};
/** The limit above is of each e-mail: this one stops a list of them from the same address. */
const ADDRESS_LIMIT = {
  max: 100,
  timeWindow: "10 minutes",
  keyGenerator: ({ ip }: any) => ip,
};
const limited = (schema: any) => ({ ...schema, config: { rateLimit } });

async function auth(fastify: any, options: any) {
  const loadMapRoute = makeLoadMapRouteFactory();
  const webSocketAdapter = new WebSocketAdapter(
    fastify,
    makeAuthMiddleware(["client", "owner", "admin", "professional"]),
    async (_id) =>
      (
        await loadMapRoute({
          fields: { _id },
          options: { projection: { createdById: 1 } },
        })
      )?.createdById ?? null
  );
  const checkAddress = fastify.createRateLimit(ADDRESS_LIMIT);
  fastify.addHook("preValidation", async (request: any, reply: any) => {
    if (request.method !== "POST") return;
    const { isExceeded, ttlInSeconds } = await checkAddress(request);
    if (isExceeded) {
      return reply
        .code(429)
        .header("retry-after", ttlInSeconds)
        .send({ statusCode: 429, error: "Too Many Requests", message: TOO_MANY });
    }
  });
  fastify.post("/auth/signup", limited(signupPostSchema), signupAdapter());
  fastify.post("/auth/verify-email", limited(verifyEmailSchema), verifyEmailAdapter());
  fastify.post(
    "/auth/resend-email",
    limited(resendEmailSchema),
    resendVerificationAdapter()
  );
  fastify.post("/auth/login", limited(loginPostSchema), loginAdapter());
  fastify.get(
    "/socket",
    { websocket: true },
    webSocketAdapter.handleConnection.bind(webSocketAdapter)
  );
}
export { auth };
