import { createServer, IncomingMessage, Server, ServerResponse } from "http";
import { AddressInfo } from "net";
import Stripe from "stripe";
import { PaymentUnavailableError } from "@/application/errors";
import { errorResponse } from "@/application/helpers";
import { PagarmePaymentGateway } from "./PagarmeAdapter";
import { StripePaymentGateway } from "./StripeAdapter";
import { WooviPaymentGateway } from "./WooviAdapter";

/** Gateways with their real clients, pointed to a port of this machine. */
const makeGateways = (port: number): Record<string, any> => {
  const url = `http://127.0.0.1:${port}`;
  const woovi: any = new WooviPaymentGateway("key-woovi");
  woovi.api.defaults.baseURL = url;
  const pagarme: any = new PagarmePaymentGateway("key-pagarme");
  pagarme.api.defaults.baseURL = url;
  const stripe: any = new StripePaymentGateway("sk_test_key");
  stripe.stripe = new Stripe("sk_test_key", {
    host: "127.0.0.1",
    port,
    protocol: "http",
    maxNetworkRetries: 0,
    timeout: 1000,
  });
  return { woovi, pagarme, stripe };
};
const operations: Array<[string, any]> = [
  ["createCharge", { correlationID: "c1", value: 2990, createdById: "u1" }],
  ["getCharge", "c1"],
  ["deleteCharge", "c1"],
  ["createCustomer", { name: "n", email: "e@example.com" }],
  ["getCustomer", "c1"],
  ["createSubscription", { customer: { id: "c1" }, priceId: "p1" }],
  ["getSubscription", "s1"],
];
const cases = ["woovi", "pagarme", "stripe"].flatMap((gateway) =>
  operations.map(([operation, input]) => [gateway, operation, input])
);

describe("Failures of the payment gateways", () => {
  let server: Server;
  let requests: IncomingMessage[];
  let answer: (response: ServerResponse, request: IncomingMessage) => void;
  let gateways: Record<string, any>;
  beforeAll(async () => {
    server = createServer((request, response) => {
      requests.push(request);
      request.resume().on("end", () => answer(response, request));
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    gateways = makeGateways((server.address() as AddressInfo).port);
  });
  afterAll(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  beforeEach(() => {
    requests = [];
  });
  const reply = (status: number, body: any) => (response: ServerResponse) => {
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
  };

  test.each(cases)("%s.%s with the network blocked", async (gateway, operation, input) => {
    const blocked = makeGateways(1)[gateway];
    const error = await blocked[operation](input).catch((e: any) => e);
    expect(error).toBeInstanceOf(PaymentUnavailableError);
    const { statusCode, data } = errorResponse(error);
    expect(statusCode).toBe(503);
    // Nothing of the connection or of the credentials in the answer
    expect({ ...data, message: data.message }).toEqual({
      name: "PaymentUnavailableError",
      message: "Payment provider unavailable, try again",
    });
    expect(error.stack).not.toMatch(/key/);
  });
  test.each(cases)("%s.%s with a broken answer", async (gateway, operation, input) => {
    answer = reply(502, { error: { message: "bad gateway" } });
    await expect(gateways[gateway][operation](input)).rejects.toThrow(
      PaymentUnavailableError
    );
  });
  test("should hand over what the gateway refused", async () => {
    answer = reply(400, { error: "Há outro cliente com esses dados" });
    await expect(gateways.woovi.createCustomer({})).resolves.toEqual({
      error: "Há outro cliente com esses dados",
    });
    answer = reply(402, { error: { type: "card_error", message: "declined" } });
    await expect(gateways.stripe.createCharge({ value: 1 })).resolves.toEqual({
      error: "Payment refused by the gateway",
    });
  });
  test("a charge sent again to Stripe should carry the same identifier", async () => {
    const charge = { correlationID: "c1", value: 2990, createdById: "u1" };
    // The payment is created and the connection drops before the answer
    answer = (response) => response.destroy();
    await expect(gateways.stripe.createCharge(charge)).rejects.toThrow();
    answer = reply(200, { id: "pi_1" });
    await expect(gateways.stripe.createCharge(charge)).resolves.toMatchObject({
      charge: { id: "pi_1" },
    });
    const keys = requests.map(({ headers }) => headers["idempotency-key"]);
    // The client of Stripe also tries again by itself when the connection drops
    expect(keys.length).toBeGreaterThan(1);
    expect(new Set(keys)).toEqual(new Set(["charge:u1:c1"]));
  });
  test("an identifier should never change the address called", async () => {
    answer = reply(200, {});
    await gateways.woovi.getCharge("../customer/1?x=#");
    expect(requests[0].url).toBe("/charge/..%2Fcustomer%2F1%3Fx%3D%23");
  });
});
