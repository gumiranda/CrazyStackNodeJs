import { compare } from "bcrypt";
import { makeFastifyInstance } from "@/index";
import { env, MongoHelper } from "@/application/infra";
import { makeOutbox, sendMessage } from "@/application/infra/messaging";
import { newOwnerConsumer } from "@/application/infra/messaging/consumers/OwnerConsumer";
import { emailConsumer } from "@/application/infra/messaging/consumers/SendEmailVerification";
import { resendEmailVerificationConsumer } from "@/application/infra/messaging/consumers/ResendEmailVerification";
import { WooviPaymentGateway } from "@/application/infra/payment/WooviAdapter";
import { find, makeApi } from "@/application/helpers/mocks/scenario";

jest.setTimeout(500000);

// Only what leaves the machine is replaced: the check of the domain, the broker and the e-mail
const valid = { valid: true };
jest.mock("deep-email-validator", () => ({
  __esModule: true,
  default: async () => ({
    validators: { regex: valid, typo: valid, disposable: valid, smtp: valid, mx: valid },
  }),
}));
jest.mock("@/application/infra/messaging/factories/brokerMessageFactory", () => ({
  sendMessage: jest.fn(),
}));
const mockSend = jest.fn();
jest.mock("resend", () => ({
  Resend: class {
    emails = { send: mockSend };
  },
}));

const PASSWORD = "Str0ng-Password";
const consumers = [newOwnerConsumer, emailConsumer, resendEmailVerificationConsumer];
const BROKER_DOWN = new Error("connect ECONNREFUSED 127.0.0.1:5672");

describe("Signup", () => {
  let fastify: any;
  let api: ReturnType<typeof makeApi>;
  let sequence = 0;
  const broker = sendMessage as jest.Mock;
  const messages: any[] = [];
  const gateway = {
    createCustomer: jest.spyOn(WooviPaymentGateway.prototype, "createCustomer"),
    getCustomer: jest.spyOn(WooviPaymentGateway.prototype, "getCustomer"),
    createSubscription: jest.spyOn(WooviPaymentGateway.prototype, "createSubscription"),
    getSubscription: jest.spyOn(WooviPaymentGateway.prototype, "getSubscription"),
  };
  beforeAll(async () => {
    env.appUrl = "https://app.example.com";
    const client = await MongoHelper.connect(process.env.MONGO_URL as string);
    fastify = await makeFastifyInstance(client);
    await fastify.ready();
    api = makeApi(fastify);
  });
  afterAll(async () => {
    await fastify.close();
    await MongoHelper.disconnect();
  });
  beforeEach(async () => {
    const { db } = { db: (await MongoHelper.getCollection("users")).dbName };
    expect(db).toBe(process.env.MONGO_DB_NAME ?? db);
    for (const name of ["users", "owner", "outbox", "customer", "subscription", "place"]) {
      await (await MongoHelper.getCollection(name)).deleteMany({});
    }
    messages.length = 0;
    // The broker delivers to the real consumer, as the adapters do
    broker.mockReset().mockImplementation(async ({ topic, message }) => {
      messages.push({ topic, message });
      await consumers.find((consumer) => consumer.topic === topic)?.callback(message);
    });
    mockSend.mockReset().mockResolvedValue({ data: { id: "1" }, error: null });
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    gateway.createCustomer.mockReset().mockImplementation(async (data) => ({
      customer: { ...data, taxID: { taxID: data.taxID, type: "BR:CPF" } },
    }));
    gateway.getCustomer.mockReset().mockResolvedValue({ error: "not found" });
    gateway.createSubscription
      .mockReset()
      .mockResolvedValue({ subscription: { globalID: "subscription-1", value: 2990 } });
    gateway.getSubscription.mockReset().mockResolvedValue({ error: "not found" });
  });

  const makeBody = (data: any = {}) => ({
    name: "Maria <b>da</b> Silva",
    email: `maria.da.silva${++sequence}@example.com`,
    password: PASSWORD,
    passwordConfirmation: PASSWORD,
    role: "owner",
    cpf: "52998224725",
    phone: "84999999999",
    coord: { type: "Point", coordinates: [-35.2, -5.79] },
    ...data,
  });
  const signup = (body: any) => api(null, "POST", "/auth/signup", body);
  const login = (email: string) =>
    api(null, "POST", "/auth/login", {
      email,
      password: PASSWORD,
      passwordConfirmation: PASSWORD,
    });
  const deliver = async () => {
    // Everything that waits is due now
    await (
      await MongoHelper.getCollection("outbox")
    ).updateMany({}, { $set: { nextAttemptAt: new Date(0) } });
    await makeOutbox().deliverPending();
  };
  const lastEmail = () => {
    const { to, html } = mockSend.mock.calls.slice(-1)[0][0];
    const href = html.match(/href="([^"]+)"/)[1].replace(/&#38;/g, "&");
    return { to, html, link: new URL(href) };
  };
  const verify = (email: string, code: string) =>
    api(null, "POST", "/auth/verify-email", { email, code });

  test("the business and both linked accounts should work after the signup", async () => {
    const body = makeBody();
    const { status, data, text } = await signup(body);
    expect(status).toBe(200);
    expect(data.accessToken).toBeTruthy();
    expect(text).not.toMatch(/password|\$2b\$/);
    await deliver();

    const [owner] = await find("owner");
    const users = await find("users");
    expect(users).toHaveLength(3);
    const byRole = (role: string) => users.find((user) => user.role === role) as any;
    expect(String(byRole("owner").ownerId)).toBe(String(owner._id));
    for (const role of ["professional", "client"]) {
      expect(String(byRole(role).myOwnerId)).toBe(String(byRole("owner")._id));
      expect(String(byRole(role).ownerId)).toBe(String(owner._id));
      expect(await compare(PASSWORD, byRole(role).password)).toBe(true);
    }
    expect(byRole("professional").serviceIds.length).toBeGreaterThan(0);
    for (const email of [
      body.email,
      `profissional${body.email}`,
      `cliente${body.email}`,
    ]) {
      expect((await login(email)).status).toBe(200);
    }
  });
  test("nothing secret should travel in the messages", async () => {
    const body = makeBody();
    await signup(body);
    await deliver();
    const traffic = JSON.stringify(messages);
    expect(messages.map(({ topic }) => topic).sort()).toEqual([
      "newOwner",
      "sendEmailVerification",
    ]);
    for (const secret of [PASSWORD, "$2b$", body.cpf, body.phone, "token", "password"]) {
      expect(traffic).not.toContain(secret);
    }
  });
  test("with the broker down the signup should work and finish later", async () => {
    const deliverNormally = broker.getMockImplementation();
    broker.mockRejectedValue(BROKER_DOWN);
    const body = makeBody();
    expect((await signup(body)).status).toBe(200);
    await deliver();
    expect(await find("owner")).toHaveLength(0);
    const waiting = await find("outbox");
    expect(waiting).toHaveLength(2);
    expect(waiting[0]).toMatchObject({ attempts: 1, lastError: BROKER_DOWN.message });

    // Who tries again does not create a second user
    expect((await signup(body)).status).toBe(403);
    expect(await find("users")).toHaveLength(1);

    broker.mockImplementation(deliverNormally);
    await deliver();
    expect(await find("outbox")).toHaveLength(0);
    expect(await find("owner")).toHaveLength(1);
    expect(await find("users")).toHaveLength(3);
    expect(mockSend).toHaveBeenCalledTimes(1);
  });
  test("a message delivered twice should not duplicate anything", async () => {
    await signup(makeBody());
    await deliver();
    const count = async () =>
      Promise.all(
        ["users", "owner", "place", "customer", "subscription"].map(
          async (name) => (await find(name)).length
        )
      );
    const before = await count();
    const { message } = messages.find(({ topic }) => topic === "newOwner");
    await Promise.all([1, 2, 3].map(() => newOwnerConsumer.callback(message)));
    expect(await count()).toEqual(before);
    expect(before).toEqual([3, 1, 1, 1, 1]);
  });
  test("the same signup at the same time should create only one user", async () => {
    const body = makeBody();
    const answers = await Promise.all([1, 2, 3, 4].map(() => signup(body)));
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 403, 403, 403]);
    expect(await find("users")).toHaveLength(1);
    expect(await find("outbox")).toHaveLength(2);
  });
  test("a failure in the middle should not leave a user behind", async () => {
    const publish = jest
      .spyOn(
        (await MongoHelper.getCollection("outbox")).constructor.prototype,
        "insertOne"
      )
      .mockImplementationOnce(async () => {
        throw new Error("disk full");
      });
    const body = makeBody();
    expect((await signup(body)).status).toBe(500);
    publish.mockRestore();
    expect(await find("users")).toHaveLength(0);
    expect(await find("outbox")).toHaveLength(0);
    expect((await signup(body)).status).toBe(200);
  });

  describe("verification of the e-mail", () => {
    test("the link of the e-mail should confirm the account, only once", async () => {
      const body = makeBody({ role: "client", email: "maria.silva+1@example.com" });
      await signup(body);
      await deliver();
      const { to, html, link } = lastEmail();
      expect(to).toEqual([body.email]);
      expect(link.origin + link.pathname).toBe("https://app.example.com/verify-email");
      expect(link.searchParams.get("email")).toBe(body.email);
      const code = link.searchParams.get("token") as string;
      expect(code).toMatch(/^[a-f0-9]{128}$/);
      expect(html).toContain(`>${code}<`);
      expect(html).not.toMatch(/undefined|localhost|\$2b\$|<b>da<\/b>/);

      const [stored] = await find("users");
      expect(JSON.stringify(stored)).not.toContain(code);

      expect((await verify(body.email, "wrong")).status).toBe(403);
      expect((await verify(body.email, code)).status).toBe(200);
      expect((await find("users"))[0]).toMatchObject({
        confirmedEmail: true,
        token: null,
      });
      expect((await verify(body.email, code)).status).toBe(403);
    });
    test("the hash stored in the database should not work as a code", async () => {
      const body = makeBody({ role: "client" });
      await signup(body);
      await deliver();
      const [{ token }] = await find("users");
      expect((await verify(body.email, token)).status).toBe(403);
    });
    test("an expired code should be refused and a new one accepted", async () => {
      const body = makeBody({ role: "client" });
      await signup(body);
      await deliver();
      const users = await MongoHelper.getCollection("users");
      await users.updateMany({}, { $set: { tokenExpiresAt: new Date(0).toISOString() } });
      const expired = lastEmail().link.searchParams.get("token") as string;
      expect((await verify(body.email, expired)).status).toBe(403);

      const resend = await api(null, "POST", "/auth/resend-email", { email: body.email });
      expect(resend.status).toBe(200);
      await deliver();
      const code = lastEmail().link.searchParams.get("token") as string;
      expect(code).not.toBe(expired);
      expect((await verify(body.email, code)).status).toBe(200);
    });
    test("an e-mail refused by the provider should be sent again", async () => {
      mockSend.mockResolvedValueOnce({
        data: null,
        error: { name: "rate_limit_exceeded" },
      });
      const body = makeBody({ role: "client" });
      await signup(body);
      await deliver();
      expect(await find("outbox")).toHaveLength(1);
      await deliver();
      expect(await find("outbox")).toHaveLength(0);
      const code = lastEmail().link.searchParams.get("token") as string;
      expect((await verify(body.email, code)).status).toBe(200);
    });
  });

  describe("monthly fee", () => {
    const owner = async () =>
      (await find("users")).find(({ role }) => role === "owner") as any;

    test("the owner should be linked to its customer and subscription", async () => {
      await signup(makeBody());
      await deliver();
      const { _id, customerID, globalID } = await owner();
      expect(customerID).toBe(String(_id));
      expect(globalID).toBe("subscription-1");
      expect((await find("subscription"))[0]).toMatchObject({ globalID });
    });
    test("a gateway down should not stop the business and should be tried again", async () => {
      gateway.createCustomer.mockRejectedValueOnce(new Error("timeout"));
      await signup(makeBody());
      await deliver();
      expect(await find("owner")).toHaveLength(1);
      expect((await owner()).globalID).toBeFalsy();
      await deliver();
      expect(await find("owner")).toHaveLength(1);
      expect((await owner()).globalID).toBe("subscription-1");
    });
    test("an answer lost by the network should not create a second subscription", async () => {
      gateway.createSubscription.mockRejectedValueOnce(new Error("timeout"));
      await signup(makeBody());
      await deliver();
      const { _id } = await owner();
      // It exists in the gateway, that refuses to create the same one again
      gateway.createSubscription.mockResolvedValue({ error: "correlationID in use" });
      gateway.getSubscription.mockImplementation(async (id) =>
        id === String(_id) ? { subscription: { globalID: "the first" } } : {}
      );
      await deliver();
      expect((await owner()).globalID).toBe("the first");
      expect(await find("subscription")).toHaveLength(1);
      expect(await find("customer")).toHaveLength(1);
    });
    test("a tax ID that belongs to another user should not be shared", async () => {
      const users = await MongoHelper.getCollection("users");
      await users.insertOne({ email: "first@example.com", customerID: "taken" });
      gateway.createCustomer.mockResolvedValue({
        error: "Há outro cliente com esses dados",
      });
      gateway.getCustomer.mockResolvedValue({ customer: { correlationID: "taken" } });
      await signup(makeBody());
      await deliver();
      expect((await owner()).customerID).toBeFalsy();
      expect(gateway.createSubscription).not.toHaveBeenCalled();
    });
  });
  test("ten wrong passwords in a row should block the next ones", async () => {
    const attempt = (email: string) => login(email).then(({ status }) => status);
    const statuses = [];
    for (let index = 0; index < 12; index++)
      statuses.push(await attempt("victim@example.com"));
    expect(statuses.slice(0, 10)).not.toContain(429);
    expect(statuses.slice(10)).toEqual([429, 429]);
    expect(await attempt("another@example.com")).not.toBe(429);
  });
});
