import { refreshtokenLogged } from "@/application/infra/middlewares";
import { logoutAdapter, refreshAdapter, whoAmIAdapter } from "./accountAdapter";
import { logoutPostSchema, refreshGetSchema, whoAmIGetSchema } from "./accountSchema";

async function account(fastify: any, options: any) {
  fastify.addHook("preHandler", refreshtokenLogged());
  fastify.get("/account/refresh", refreshGetSchema, refreshAdapter());
  fastify.post("/account/logout", logoutPostSchema, logoutAdapter());
  fastify.get("/account/whoami", whoAmIGetSchema, whoAmIAdapter());
}
export { account };
