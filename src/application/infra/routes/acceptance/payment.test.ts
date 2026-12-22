import { createSign, generateKeyPairSync } from "crypto";
import { addDays } from "date-fns";
import { makeFastifyInstance } from "@/index";
import { env, MongoHelper } from "@/application/infra";
import { find, findById, makeApi, makePerson } from "@/application/helpers/mocks/scenario";

jest.setTimeout(500000);

const woovi = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
const secret = "registered in our webhook";
const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (date: any) =>
  Math.round((new Date(date).getTime() - Date.now()) / DAY);

describe("Payment webhook", () => {
  let fastify: any;
  let api: ReturnType<typeof makeApi>;
  let sequence = 0;
  beforeAll(async () => {
    Object.assign(env, {
      wooviPublicKey: Buffer.from(woovi.publicKey).toString("base64"),
      wooviWebhookKey: secret,
    });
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
    await (await MongoHelper.getCollection("transaction")).deleteMany({});
    await (await MongoHelper.getCollection("errors")).deleteMany({});
  });

  const sendEvent = async (event: any, headers: any = {}) => {
    const payload = JSON.stringify(event);
    const response = await fastify.inject({
      method: "POST",
      url: "/api/webhooks/add",
      headers: {
        "content-type": "application/json",
        "x-webhook-signature": createSign("RSA-SHA256")
          .update(payload)
          .sign(woovi.privateKey, "base64"),
        "x-openpix-authorization": secret,
        ...headers,
      },
      payload,
    });
    return { status: response.statusCode, data: JSON.parse(response.body) };
  };
  const makeOwner = (data: any = {}) => {
    const customerID = `customer-${++sequence}`;
    return makePerson("owner", { customerID, ...data });
  };
  const completed = (owner: any, charge: any = {}) => ({
    event: "OPENPIX:CHARGE_COMPLETED",
    charge: {
      correlationID: `charge-${++sequence}`,
      status: "COMPLETED",
      value: 2990,
      customer: { correlationID: owner.customerID, name: "Dono" },
      ...charge,
    },
  });
  const payDayOf = async (person: any) => (await findById("users", person._id))?.payDay;

  test("a payment should extend the access and appear in the history of the owner", async () => {
    const owner = await makeOwner({ payDay: addDays(new Date(), 5).toISOString() });
    const other = await makeOwner();
    const event = completed(owner);
    expect(await sendEvent(event)).toEqual({ status: 200, data: { processed: true } });
    expect(daysFromNow(await payDayOf(owner))).toBe(35);

    const { data } = await api(owner, "GET", "/transaction/loadByPage?page=1");
    expect(data.total).toBe(1);
    expect(data.transactions[0]).toMatchObject({
      createdById: String(owner._id),
      charge: { correlationID: event.charge.correlationID, status: "COMPLETED" },
    });
    const history = await api(other, "GET", "/transaction/loadByPage?page=1");
    expect(history.data.total).toBe(0);
    expect(daysFromNow(await payDayOf(other))).toBe(30);
  });
  test("a blocked owner should get the access back after paying", async () => {
    const owner = await makeOwner({ payDay: addDays(new Date(), -45).toISOString() });
    expect((await api(owner, "GET", "/order/loadByPage?page=1")).status).toBe(403);
    // Still able to reach the charge that has to be paid
    expect((await api(owner, "GET", "/charge/loadByPage?page=1")).status).toBe(200);
    await sendEvent(completed(owner));
    // A full month from today, not from the date that expired
    expect(daysFromNow(await payDayOf(owner))).toBe(30);
    expect((await api(owner, "GET", "/order/loadByPage?page=1")).status).toBe(200);
  });
  test("the same event sent again, even at the same time, should count only once", async () => {
    const owner = await makeOwner();
    const event = completed(owner);
    const answers = await Promise.all([1, 2, 3, 4, 5].map(() => sendEvent(event)));
    answers.push(await sendEvent(event));
    expect(answers.map(({ status }) => status)).toEqual(Array(6).fill(200));
    expect(answers.filter(({ data }) => data.processed)).toHaveLength(1);
    expect(await find("transaction")).toHaveLength(1);
    expect(daysFromNow(await payDayOf(owner))).toBe(60);
  });
  test("two different payments should both count", async () => {
    const owner = await makeOwner();
    await Promise.all([sendEvent(completed(owner)), sendEvent(completed(owner))]);
    expect(await find("transaction")).toHaveLength(2);
    expect(daysFromNow(await payDayOf(owner))).toBe(90);
  });
  test("should find the payer by the charge created in our API", async () => {
    const owner = await makeOwner();
    const charges = await MongoHelper.getCollection("charge");
    const correlationID = "created-in-our-api";
    await charges.insertOne({
      correlationID,
      createdById: owner._id,
      value: 2990,
      status: "ACTIVE",
    });
    await sendEvent(completed({ customerID: "someone else" }, { correlationID }));
    expect(daysFromNow(await payDayOf(owner))).toBe(60);
    expect(await charges.findOne({ correlationID })).toMatchObject({
      status: "COMPLETED",
    });
  });
  test.each([
    ["a charge still not paid", {}, { event: "OPENPIX:CHARGE_CREATED" }],
    ["an expired charge", { status: "EXPIRED" }, { event: "OPENPIX:CHARGE_EXPIRED" }],
    ["a completed event of an active charge", { status: "ACTIVE" }, {}],
    ["a value below the monthly fee", { value: 1 }, {}],
  ])("%s should not extend the access", async (_, charge, data) => {
    const owner = await makeOwner();
    const { status } = await sendEvent({ ...completed(owner, charge), ...data });
    expect(status).toBe(200);
    expect(daysFromNow(await payDayOf(owner))).toBe(30);
  });
  test("a value different from the one charged should not extend the access", async () => {
    const owner = await makeOwner();
    const correlationID = "expensive";
    const charges = await MongoHelper.getCollection("charge");
    await charges.insertOne({ correlationID, createdById: owner._id, value: 5000 });
    await sendEvent(completed(owner, { correlationID }));
    expect(daysFromNow(await payDayOf(owner))).toBe(30);
  });
  test.each([
    ["signature", { "x-webhook-signature": "nope" }],
    ["secret", { "x-openpix-authorization": "of another merchant" }],
  ])("an event with the wrong %s should be refused", async (_, headers) => {
    const owner = await makeOwner();
    const { status } = await sendEvent(completed(owner), headers);
    expect(status).toBe(401);
    expect(await find("transaction")).toHaveLength(0);
    expect(daysFromNow(await payDayOf(owner))).toBe(30);
  });
  test("a paid charge of nobody should be sent again by Woovi and leave a trace", async () => {
    const event = completed({ customerID: "unknown" });
    const { status, data } = await sendEvent(event);
    expect(status).toBe(500);
    expect(data.message).toBe("Internal Server Error");
    expect(await find("transaction")).toHaveLength(0);
    expect(await find("errors")).toHaveLength(1);
    // The user is stored between the two deliveries
    const owner = await makeOwner({ customerID: "unknown" });
    expect((await sendEvent(event)).status).toBe(200);
    expect(daysFromNow(await payDayOf(owner))).toBe(60);
  });
  test("the test event of Woovi, without charge, should be accepted and ignored", async () => {
    const event = { data_criacao: "2026-01-01", event: "OPENPIX:CHARGE_COMPLETED" };
    expect(await sendEvent(event)).toEqual({ status: 200, data: { processed: false } });
    expect(await find("transaction")).toHaveLength(0);
  });
  test("nobody should change the financial data of a charge", async () => {
    const owner = await makeOwner();
    const charges = await MongoHelper.getCollection("charge");
    const stored = { correlationID: "mine", value: 1, status: "ACTIVE" };
    await charges.insertOne({ ...stored, createdById: owner._id });
    await api(owner, "PATCH", "/charge/update?correlationID=mine", {
      correlationID: "of-someone-else",
      value: 2990,
      status: "COMPLETED",
      comment: "ok",
    });
    expect(await charges.findOne({ createdById: owner._id })).toMatchObject({
      ...stored,
      comment: "ok",
    });
  });
  test("nobody should take over the charge of someone else", async () => {
    const [owner, attacker] = [await makeOwner(), await makeOwner()];
    const charges = await MongoHelper.getCollection("charge");
    await charges.insertOne({ correlationID: "victim", createdById: owner._id });
    const { status } = await api(attacker, "POST", "/charge/add", {
      name: "charge",
      correlationID: "victim",
      value: 2990,
    });
    expect(status).toBe(409);
    expect(await charges.countDocuments({ correlationID: "victim" })).toBe(1);
  });
});
