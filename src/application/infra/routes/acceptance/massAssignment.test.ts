import { ObjectId } from "mongodb";
import { makeFastifyInstance } from "@/index";
import { MongoHelper } from "@/application/infra";
import {
  find,
  findById,
  makeApi,
  makeClient,
  makePerson,
  makeSalon,
} from "@/application/helpers/mocks/scenario";

jest.setTimeout(500000);
jest.mock("deep-email-validator", () => {
  const valid = { valid: true };
  return {
    __esModule: true,
    default: async () => ({
      validators: { regex: valid, typo: valid, disposable: valid, smtp: valid, mx: valid },
    }),
  };
});

/** The body decides what the client may change, never who owns the record. */
describe("Fields that only the server decides", () => {
  let fastify: any;
  let api: ReturnType<typeof makeApi>;
  beforeAll(async () => {
    const client = await MongoHelper.connect(process.env.MONGO_URL as string);
    fastify = await makeFastifyInstance(client);
    await fastify.ready();
    api = makeApi(fastify);
  });
  afterAll(async () => {
    await fastify.close();
    await MongoHelper.disconnect();
  });

  test("signup should not join the salon of someone else", async () => {
    const victim = await makeSalon();
    await api(null, "POST", "/auth/signup", {
      name: "Invasor",
      email: "invasor@example.com",
      password: "123456",
      passwordConfirmation: "123456",
      role: "owner",
      coord: { type: "Point", coordinates: [0, 0] },
      ownerId: String(victim.ownerId),
      myOwnerId: String(victim.owner._id),
      customerID: "customer-of-the-victim",
      createdById: String(victim.owner._id),
    });
    const [user] = await find("users", { email: "invasor@example.com" });
    expect(user).toBeTruthy();
    expect(String(user.ownerId)).not.toBe(String(victim.ownerId));
    expect(String(user.myOwnerId)).not.toBe(String(victim.owner._id));
    expect(String(user.createdById)).not.toBe(String(victim.owner._id));
    expect(user.customerID ?? null).toBeNull();
  });
  test("a professional belongs to the salon of who registers them", async () => {
    const victim = await makeSalon();
    const salon = await makeSalon();
    const body = {
      name: "Profissional",
      email: "novo@example.com",
      password: "123456",
      passwordConfirmation: "123456",
      role: "professional",
      serviceIds: [String(salon.service._id)],
      ownerId: String(victim.ownerId),
      myOwnerId: String(victim.owner._id),
    };
    const { status } = await api(salon.owner, "POST", "/user/add", body);
    expect(status).toBe(200);
    const [user] = await find("users", { email: "novo@example.com" });
    expect(String(user.ownerId)).toBe(String(salon.ownerId));
    expect(String(user.myOwnerId)).toBe(String(salon.owner._id));
  });
  test("a client cannot register a professional", async () => {
    const client = await makeClient();
    const { status } = await api(client, "POST", "/user/add", {
      name: "Falso",
      email: "falso@example.com",
      password: "123456",
      passwordConfirmation: "123456",
      role: "professional",
      serviceIds: [],
    });
    expect(status).toBe(403);
    expect(await find("users", { email: "falso@example.com" })).toHaveLength(0);
  });
  test.each([
    ["fidelity", { points: 10 }],
    ["order", { totalValue: 10 }],
    ["client", { phone: "1" }],
    ["service", { price: 10 }],
    ["recurrence", { frequency: 1 }],
    ["ride", { status: 0 }],
    ["product", {}],
    ["category", {}],
    ["customer", {}],
    ["routeDriver", {}],
    ["mapRoute", {}],
    ["place", {}],
    ["rating", {}],
    ["ratingResult", {}],
    ["subscription", {}],
    ["charge", { value: 1 }],
  ])("an update of %s should not change its owner", async (name, data) => {
    const salon = await makeSalon();
    const victim = await makeSalon();
    const collection = await MongoHelper.getCollection(name);
    const reference = { correlationID: `c-${name}`, globalID: `g-${name}` };
    const { insertedId } = await collection.insertOne({
      name: "original",
      createdById: salon.owner._id,
      ownerId: salon.ownerId,
      ...reference,
      ...data,
    });
    const query =
      name === "subscription"
        ? `globalID=${reference.globalID}`
        : ["customer", "charge"].includes(name)
          ? `correlationID=${reference.correlationID}`
          : `_id=${insertedId}`;
    const { status } = await api(salon.owner, "PATCH", `/${name}/update?${query}`, {
      name: "changed",
      source_id: "1",
      destination_id: "2",
      createdById: String(victim.owner._id),
      ownerId: String(victim.ownerId),
      createdAt: "2000-01-01",
    });
    const stored = await findById(name, insertedId);
    expect({ status, createdById: String(stored?.createdById) }).toEqual({
      status: expect.any(Number),
      createdById: String(salon.owner._id),
    });
    expect(String(stored?.ownerId)).toBe(String(salon.ownerId));
    expect(stored?.createdAt).toBeUndefined();
  });
  test("a client cannot give points to themselves or write an order", async () => {
    const salon = await makeSalon();
    const client = await makeClient();
    for (const name of ["fidelity", "order"]) {
      const { status } = await api(client, "POST", `/${name}/add`, {
        name: "fraude",
        ownerId: String(salon.ownerId),
        clientId: String(client.clientId),
        points: 9999,
        totalValue: 0,
      });
      expect(status).toBe(403);
      expect(await find(name, { name: "fraude" })).toHaveLength(0);
    }
  });
  test("a salon cannot write in the name of another one", async () => {
    const salon = await makeSalon();
    const victim = await makeSalon();
    for (const name of ["fidelity", "order", "place"]) {
      const body = {
        name: "alheio",
        ownerId: String(victim.ownerId),
        categoryPlaceId: String(new ObjectId()),
        coord: { type: "Point", coordinates: [0, 0] },
      };
      const { status } = await api(salon.owner, "POST", `/${name}/add`, body);
      expect({ name, status }).toEqual({ name, status: 403 });
      expect(await find(name, { name: "alheio" })).toHaveLength(0);
    }
  });
  test("only an admin changes what is global", async () => {
    const admin = await makePerson("admin");
    const salon = await makeSalon();
    const client = await makeClient();
    const trends = await MongoHelper.getCollection("trend");
    const { insertedId } = await trends.insertOne({ hashtag: "#belezix", active: true });
    for (const person of [client, salon.owner, salon.professional]) {
      const add = await api(person, "POST", "/trend/add", { hashtag: "#x" });
      const update = await api(person, "PATCH", `/trend/update?_id=${insertedId}`, {
        hashtag: "#x",
      });
      const remove = await api(person, "DELETE", `/trend/delete?_id=${insertedId}`);
      expect([add.status, update.status, remove.status]).toEqual([403, 403, 403]);
    }
    expect(await findById("trend", insertedId)).toMatchObject({ hashtag: "#belezix" });
    const removed = await api(admin, "DELETE", `/trend/delete?_id=${insertedId}`);
    expect(removed.status).toBe(200);
    expect(await findById("trend", insertedId)).toBeNull();
  });
});
