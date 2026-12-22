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

/** Slows down who guesses a password or a code, without blocking the real owner of the e-mail. */
const rateLimit = {
  max: 10,
  timeWindow: "10 minutes",
  hook: "preHandler",
  keyGenerator: ({ ip, body }: any) => `${ip}:${String(body?.email).toLowerCase()}`,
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
