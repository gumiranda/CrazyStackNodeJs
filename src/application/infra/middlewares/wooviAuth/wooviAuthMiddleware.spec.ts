import { createSign, generateKeyPairSync } from "crypto";
import { ok, unauthorized } from "@/application/helpers";
import { WooviAuthMiddleware } from "./wooviAuthMiddleware";

const makeKeys = () =>
  generateKeyPairSync("rsa", {
    modulusLength: 2048,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });
const woovi = makeKeys();
const secret = "secret registered in our webhook";
const body = JSON.stringify({
  event: "OPENPIX:CHARGE_COMPLETED",
  charge: { value: 2990 },
});
const signBody = (text = body, key = woovi.privateKey) =>
  createSign("RSA-SHA256").update(text).sign(key, "base64");

const makeRequest = (headers: any = {}, rawBody: string | null = body): any => ({
  headers: {
    "x-webhook-signature": signBody(),
    "x-openpix-authorization": secret,
    ...headers,
  },
  ...(rawBody === null ? {} : { rawBody: Buffer.from(rawBody) }),
});

describe("WooviAuthMiddleware", () => {
  const publicKey = Buffer.from(woovi.publicKey).toString("base64");
  const testInstance = new WooviAuthMiddleware(publicKey, secret);

  test("should accept what Woovi signed for our webhook", async () => {
    await expect(testInstance.handle(makeRequest())).resolves.toEqual(ok({}));
  });
  test.each([
    ["an arbitrary signature", makeRequest({ "x-webhook-signature": "nope" })],
    ["no signature", makeRequest({ "x-webhook-signature": undefined })],
    [
      "a signature of someone else",
      makeRequest({ "x-webhook-signature": signBody(body, makeKeys().privateKey) }),
    ],
    ["a body changed after the signature", makeRequest({}, body.replace("2990", "9999"))],
    ["no body", makeRequest({}, null)],
    [
      "an event of another merchant, signed with the same key",
      makeRequest({ "x-openpix-authorization": "secret of another merchant" }),
    ],
    ["no authorization", makeRequest({ "x-openpix-authorization": undefined })],
    ["repeated headers", makeRequest({ "x-openpix-authorization": [secret, secret] })],
  ])("should refuse %s", async (_, request) => {
    await expect(testInstance.handle(request)).resolves.toEqual(unauthorized());
  });
  test("should refuse everything while the secret is not configured", async () => {
    const notConfigured = new WooviAuthMiddleware(publicKey, "");
    const request = makeRequest({ "x-openpix-authorization": "" });
    await expect(notConfigured.handle(request)).resolves.toEqual(unauthorized());
  });
});
