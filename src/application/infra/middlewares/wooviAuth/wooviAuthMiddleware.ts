import { createHash, timingSafeEqual, verify } from "crypto";
import {
  HttpRequest,
  HttpResponse,
  ok,
  serverError,
  unauthorized,
} from "@/application/helpers";
import { Middleware } from "@/application/infra/contracts";

const digest = (value: string) => createHash("sha256").update(value).digest();
const isSameSecret = (received: string, expected: string) =>
  timingSafeEqual(digest(received), digest(expected));

/**
 * https://developers.woovi.com/docs/webhook/seguranca/webhook-signature-validation
 *
 * `x-webhook-signature` proves that Woovi sent exactly this body. Woovi signs the webhooks
 * of every merchant with the same key, so it does not prove that the event is of OUR
 * account: that is what the `authorization` registered in our webhook is for.
 */
export class WooviAuthMiddleware implements Middleware {
  constructor(
    private readonly publicKeyBase64: string,
    private readonly webhookSecret: string
  ) {}

  async handle(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    try {
      const signature = httpRequest?.headers?.["x-webhook-signature"];
      const authorization = httpRequest?.headers?.["x-openpix-authorization"];
      const { rawBody } = httpRequest ?? {};
      if (
        !this.webhookSecret ||
        !rawBody ||
        typeof signature !== "string" ||
        typeof authorization !== "string"
      ) {
        return unauthorized();
      }
      const isSignedByWoovi = verify(
        "RSA-SHA256",
        rawBody,
        Buffer.from(this.publicKeyBase64, "base64").toString(),
        Buffer.from(signature, "base64")
      );
      return isSignedByWoovi && isSameSecret(authorization, this.webhookSecret)
        ? ok({})
        : unauthorized();
    } catch (error) {
      return serverError(error);
    }
  }
}
