import {
  Api,
  find,
  findById,
  insert,
  makeClient,
  makePerson,
  makeSalon,
  newId,
  startApi,
} from "@/application/helpers/mocks/scenario";
import { makeRecord } from "@/application/helpers/mocks/records";
import { WooviPaymentGateway } from "@/application/infra/payment/WooviAdapter";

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
  let api: Api;
  let stop: () => Promise<void>;
  beforeAll(async () => {
    ({ api, stop } = await startApi());
  });
  afterAll(() => stop());

  test("signup should not join the salon of someone else", async () => {
    const victim = await makeSalon();
    await api(null, "POST", "/auth/signup", {
      name: "Invasor",
      email: "invasor@example.com",
      password: "12345678",
      passwordConfirmation: "12345678",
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
      password: "12345678",
      passwordConfirmation: "12345678",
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
      password: "12345678",
      passwordConfirmation: "12345678",
      role: "professional",
      serviceIds: [],
    });
    expect(status).toBe(403);
    expect(await find("users", { email: "falso@example.com" })).toHaveLength(0);
  });
  test.each([
    "fidelity",
    "order",
    "client",
    "service",
    "recurrence",
    "ride",
    "product",
    "category",
    "customer",
    "routeDriver",
    "mapRoute",
    "place",
    "rating",
    "ratingResult",
    "subscription",
    "charge",
  ])("an update of %s should not change its owner", async (name) => {
    const salon = await makeSalon();
    const victim = await makeSalon();
    const { _id, query, ...before } = await makeRecord(name, salon);
    await api(salon.owner, "PATCH", `/${name}/update?${query}`, {
      name: "changed",
      source_id: "1",
      destination_id: "2",
      createdById: String(victim.owner._id),
      ownerId: String(victim.ownerId),
      createdAt: "2000-01-01",
    });
    const stored = await findById(name, _id);
    expect(String(stored.createdById)).toBe(String(salon.owner._id));
    expect(String(stored.ownerId)).toBe(String(before.ownerId));
    expect(new Date(stored.createdAt).getFullYear()).not.toBe(2000);
  });
  test("a client cannot give points to themselves or write an order", async () => {
    const salon = await makeSalon();
    const client = await makeClient();
    for (const name of ["fidelity", "order", "recurrence"]) {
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
    for (const name of ["fidelity", "order", "place", "recurrence"]) {
      const body = {
        name: "alheio",
        ownerId: String(victim.ownerId),
        categoryPlaceId: String(newId()),
        coord: { type: "Point", coordinates: [0, 0] },
      };
      const { status } = await api(salon.owner, "POST", `/${name}/add`, body);
      expect({ name, status }).toEqual({ name, status: 403 });
      expect(await find(name, { name: "alheio" })).toHaveLength(0);
    }
  });
  test("the payment gateway should only receive what the API knows", async () => {
    const createCustomer = jest
      .spyOn(WooviPaymentGateway.prototype, "createCustomer")
      .mockImplementation(async (body: any) => ({ customer: { name: body.name } }));
    const person = await makePerson("owner");
    const body = {
      name: "Dona",
      email: "dona@example.com",
      cpf: "00000000000",
      phone: "11999999999",
      correlationID: String(newId()),
      taxID: "00000000000",
      address: { city: "São Paulo" },
    };
    const forged = { active: true, gatewayDetails: { paid: true }, discount: 100 };
    const { status } = await api(person, "POST", "/customer/add", { ...body, ...forged });
    expect(status).toBe(200);
    expect(createCustomer).toHaveBeenCalledWith({
      ...body,
      createdById: expect.anything(),
    });
    createCustomer.mockRestore();
  });
  test("nobody should post or like as someone else", async () => {
    const me = await makePerson("client", { slug: "me" });
    const tweet = await api(me, "POST", "/tweet/add", { body: "Oi", userSlug: "victim" });
    expect(tweet).toMatchObject({ status: 200, data: { userSlug: "me" } });
    const tweetId = tweet.data._id;
    await api(me, "PATCH", `/tweet/update?_id=${tweetId}`, { userSlug: "victim" });
    expect(await findById("tweet", tweetId)).toMatchObject({ userSlug: "me" });
    await api(me, "POST", "/tweetlike/toggleLike", { tweetId, userSlug: "victim" });
    const [like] = await find("tweetlike", { userSlug: "me" });
    expect(like).toBeTruthy();
    await api(me, "PATCH", `/tweetlike/update?_id=${like._id}`, { userSlug: "victim" });
    expect(await findById("tweetlike", like._id)).toMatchObject({ userSlug: "me" });
  });
  test("only an admin changes what is global", async () => {
    const admin = await makePerson("admin");
    const salon = await makeSalon();
    const client = await makeClient();
    const { _id } = await insert("trend", { hashtag: "#belezix", counter: 1 });
    for (const person of [client, salon.owner, salon.professional]) {
      const add = await api(person, "POST", "/trend/add", { hashtag: "#x" });
      const update = await api(person, "PATCH", `/trend/update?_id=${_id}`, {
        hashtag: "#x",
      });
      const remove = await api(person, "DELETE", `/trend/delete?_id=${_id}`);
      expect([add.status, update.status, remove.status]).toEqual([403, 403, 403]);
    }
    expect(await findById("trend", _id)).toMatchObject({ hashtag: "#belezix" });
    const removed = await api(admin, "DELETE", `/trend/delete?_id=${_id}`);
    expect(removed.status).toBe(200);
    expect(await findById("trend", _id)).toBeNull();
  });
});
