import { adaptMiddleware } from "@/application/adapters";
import { env } from "@/application/infra/config";
import { Middleware } from "@/application/infra/contracts";
import { WooviAuthMiddleware } from "./wooviAuthMiddleware";

export const makeWooviAuthMiddleware = (): Middleware => {
  return new WooviAuthMiddleware(env.wooviPublicKey, env.wooviWebhookKey);
};

export const wooviAuthWebhook = () => adaptMiddleware(makeWooviAuthMiddleware());
