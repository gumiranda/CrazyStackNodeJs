import { wooviWebhook } from "./paymentSchema";
import { addTransactionAdapter } from "../transaction/transactionAdapter";
import { wooviAuthWebhook } from "../../middlewares/wooviAuth";

async function webhooks(fastify: any) {
  // The signature covers the bytes received, not the parsed body. Only for these routes.
  const parseJson = fastify.getDefaultJsonParser("error", "error");
  fastify.addContentTypeParser(
    "application/json",
    { parseAs: "buffer" },
    (request: any, body: Buffer, done: any) => {
      request.rawBody = body;
      parseJson(request, body.toString("utf8"), done);
    }
  );
  fastify.addHook("preHandler", wooviAuthWebhook());
  fastify.post("/webhooks/add", wooviWebhook, addTransactionAdapter());
}
export { webhooks };
