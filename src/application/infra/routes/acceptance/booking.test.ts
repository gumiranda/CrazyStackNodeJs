import {
  Api,
  at,
  change,
  Client,
  failOnce,
  find,
  findById,
  makeClient,
  makePerson,
  makeSalon,
  requestBody,
  Salon,
  startApi,
} from "@/application/helpers/mocks/scenario";

jest.setTimeout(500000);

const CONFIRMED = 1;
const CANCELLED_BY_CLIENT = 3;
const CANCELLED_BY_SALON = 2;
const UNAVAILABLE = 4;
const FINISHED = 10;

describe("Bookings", () => {
  let api: Api;
  let stop: () => Promise<void>;
  let salon: Salon;
  let client: Client;
  beforeAll(async () => {
    ({ api, stop } = await startApi());
  });
  afterAll(() => stop());
  beforeEach(async () => {
    salon = await makeSalon();
    client = await makeClient(salon);
  });

  const ask = async (person: Client, init: string, end: string): Promise<string> => {
    const body = requestBody(salon, person, init, end);
    const { status, data, text } = await api(person, "POST", "/request/add", body);
    expect({ status, text: status === 200 ? "" : text }).toEqual({
      status: 200,
      text: "",
    });
    return data._id;
  };
  const update = (person: any, id: string, body: any) =>
    api(person, "PATCH", `/request/update?_id=${id}`, body);
  const confirm = async (id: string) =>
    (await update(salon.professional, id, { status: CONFIRMED })).data?.status;
  const appointments = () =>
    find("appointment", { professionalId: salon.professional._id });
  const active = async () => (await appointments()).filter((item) => item.active);
  const statusOf = async (id: string) => (await findById("request", id)).status;

  test("two clients confirmed at the same time should not share a slot", async () => {
    const people = await Promise.all(Array.from({ length: 8 }, () => makeClient(salon)));
    const ids: string[] = [];
    for (const person of people) ids.push(await ask(person, "12:00", "13:00"));
    const statuses = await Promise.all(ids.map((id) => confirm(id)));
    expect(statuses.sort()).toEqual([CONFIRMED, ...Array(7).fill(UNAVAILABLE)]);
    expect(await active()).toHaveLength(1);
  });
  test.each([
    ["the same time", "12:00", "14:00"],
    ["the beginning", "11:00", "13:00"],
    ["the end", "13:00", "15:00"],
    ["the inside", "12:30", "13:30"],
    ["everything around", "11:00", "15:00"],
  ])("an appointment over %s of another should be refused", async (_, init, end) => {
    const other = await makeClient(salon);
    const [first, second] = [
      await ask(client, "12:00", "14:00"),
      await ask(other, init, end),
    ];
    expect(await confirm(first)).toBe(CONFIRMED);
    expect(await confirm(second)).toBe(UNAVAILABLE);
    expect(await active()).toHaveLength(1);
  });
  test("overlaps confirmed at the same time should leave only one", async () => {
    const other = await makeClient(salon);
    const ids = [await ask(client, "12:00", "14:00"), await ask(other, "13:00", "15:00")];
    const statuses = await Promise.all(ids.map(confirm));
    expect(statuses.sort()).toEqual([CONFIRMED, UNAVAILABLE]);
    expect(await active()).toHaveLength(1);
  });
  test("a booking shorter than the service should not be accepted", async () => {
    // The service takes 60 minutes: the rest of it would be sold to someone else
    const other = await makeClient(salon);
    expect(await confirm(await ask(other, "12:00", "13:00"))).toBe(CONFIRMED);
    for (const [init, end] of [
      ["14:00", "14:05"],
      ["13:00", "13:59"],
    ]) {
      const body = requestBody(salon, client, init, end);
      const { status, data } = await api(client, "POST", "/request/add", body);
      expect({ status, message: data.message }).toEqual({
        status: 409,
        message: "Horário indisponível",
      });
    }
    expect(await find("request", { clientUserId: client._id })).toHaveLength(0);
    expect(await active()).toHaveLength(1);
  });
  test("a double click should ask only once", async () => {
    const other = await makeClient(salon);
    const ids = await Promise.all(
      Array.from({ length: 5 }, () => ask(client, "12:00", "13:00"))
    );
    expect(new Set(ids).size).toBe(1);
    expect(await find("request", { clientUserId: client._id })).toHaveLength(1);
    // Another person, or another time, is another request
    expect(await ask(other, "12:00", "13:00")).not.toBe(ids[0]);
    expect(await ask(client, "13:00", "14:00")).not.toBe(ids[0]);

    // After the answer, the same time can be asked again
    expect((await update(salon.owner, ids[0], { status: UNAVAILABLE })).status).toBe(200);
    expect(await ask(client, "12:00", "13:00")).not.toBe(ids[0]);
  });
  test("only the salon should confirm what the client asked for", async () => {
    const id = await ask(client, "12:00", "13:00");
    expect((await update(client, id, { status: CONFIRMED })).status).toBe(403);
    expect(await statusOf(id)).toBe(0);
    expect(await active()).toHaveLength(0);
    expect(await confirm(id)).toBe(CONFIRMED);

    // The same for the new time that the client proposes
    const moved = { status: 6, initDate: at("15:00"), endDate: at("16:00") };
    expect((await update(client, id, moved)).status).toBe(200);
    expect((await update(client, id, { status: 7 })).status).toBe(403);
    expect(await active()).toHaveLength(0);
    expect((await update(salon.owner, id, { status: 7 })).status).toBe(200);
    expect(await active()).toHaveLength(1);
  });
  test("a client that accepts a new time should not change it", async () => {
    const id = await ask(client, "12:00", "13:00");
    expect(await confirm(id)).toBe(CONFIRMED);
    const moved = { status: 5, initDate: at("15:00"), endDate: at("16:00") };
    expect((await update(salon.owner, id, moved)).status).toBe(200);
    const answer = { status: 7, initDate: at("20:00"), endDate: at("21:00") };
    expect((await update(client, id, answer)).status).toBe(200);
    const [appointment] = await active();
    expect(new Date(appointment.initDate).toISOString()).toBe(at("15:00"));
  });
  test("a booking that changed its time can still be cancelled, by both sides", async () => {
    const reschedule = { initDate: at("15:00"), endDate: at("16:00") };
    for (const [person, status] of [
      [client, CANCELLED_BY_CLIENT],
      [salon.owner, CANCELLED_BY_SALON],
    ] as const) {
      const id = await ask(client, "12:00", "13:00");
      expect(await confirm(id)).toBe(CONFIRMED);
      expect((await update(client, id, { status: 6, ...reschedule })).status).toBe(200);
      expect((await update(salon.owner, id, { status: 7 })).status).toBe(200);
      expect(await active()).toHaveLength(1);
      expect((await update(person, id, { status })).data.status).toBe(status);
      expect(await active()).toHaveLength(0);
    }
    // Who asked for another time can give up before the salon answers
    const id = await ask(client, "12:00", "13:00");
    expect((await update(client, id, { status: 6, ...reschedule })).status).toBe(200);
    expect((await update(client, id, { status: 3 })).data.status).toBe(3);
    expect((await update(salon.owner, id, { status: 7 })).status).toBe(409);
    expect(await active()).toHaveLength(0);
  });
  test("one appointment can start when the other ends", async () => {
    const other = await makeClient(salon);
    const ids = [
      await ask(client, "12:00", "13:00"),
      await ask(other, "13:00", "14:00"),
      await ask(other, "11:00", "12:00"),
    ];
    for (const id of ids) expect(await confirm(id)).toBe(CONFIRMED);
    expect(await active()).toHaveLength(3);
  });

  describe("cancelling", () => {
    let id: string;
    beforeEach(async () => {
      id = await ask(client, "12:00", "13:00");
      expect(await confirm(id)).toBe(CONFIRMED);
    });
    const cancel = (person: any) =>
      api(person, "DELETE", `/appointment/delete?requestId=${id}`);
    const slotIsFree = async () => {
      const next = await ask(await makeClient(salon), "12:00", "13:00");
      return (await confirm(next)) === CONFIRMED;
    };

    test("the client should free the slot", async () => {
      const { status } = await update(client, id, { status: CANCELLED_BY_CLIENT });
      expect(status).toBe(200);
      expect(await statusOf(id)).toBe(CANCELLED_BY_CLIENT);
      expect((await appointments())[0]).toMatchObject({ active: false, cancelled: true });
      expect(await slotIsFree()).toBe(true);
    });
    test("the owner should cancel the appointment of a client and free the slot", async () => {
      expect((await cancel(salon.owner)).status).toBe(200);
      expect(await statusOf(id)).toBe(CANCELLED_BY_SALON);
      expect((await appointments())[0]).toMatchObject({
        active: false,
        cancelled: true,
        cancelledById: salon.owner._id,
      });
      expect(await slotIsFree()).toBe(true);
    });
    test("again and again should change nothing", async () => {
      await cancel(client);
      const [request, appointment] = [
        await findById("request", id),
        (await appointments())[0],
      ];
      const answers = [
        await cancel(client),
        await cancel(salon.owner),
        await update(client, id, { status: CANCELLED_BY_CLIENT }),
      ];
      expect(answers.map(({ status }) => status)).toEqual([200, 200, 200]);
      expect(await findById("request", id)).toEqual(request);
      expect(await appointments()).toEqual([appointment]);
    });
    test("someone outside should not cancel, confirm or reschedule", async () => {
      const other = await makeSalon();
      const strangers = [await makeClient(salon), other.owner, other.professional];
      const before = [await findById("request", id), await appointments()];
      for (const person of strangers) {
        const answers = [
          await cancel(person),
          await update(person, id, { status: CANCELLED_BY_CLIENT }),
          await update(person, id, { status: CANCELLED_BY_SALON }),
          await update(person, id, {
            status: 5,
            initDate: at("15:00"),
            endDate: at("16:00"),
          }),
        ];
        expect(answers.map(({ status }) => status)).toEqual([403, 403, 403, 403]);
      }
      expect([await findById("request", id), await appointments()]).toEqual(before);
    });
    test("a failure in the middle should not leave the request cancelled alone", async () => {
      const restore = failOnce("update", "appointment");
      expect((await cancel(client)).status).toBe(500);
      restore();
      expect(await statusOf(id)).toBe(CONFIRMED);
      expect(await active()).toHaveLength(1);
      expect((await cancel(client)).status).toBe(200);
      expect(await active()).toHaveLength(0);
    });
  });

  describe("finishing the service", () => {
    let id: string;
    beforeEach(async () => {
      id = await ask(client, "12:00", "13:00");
      expect(await confirm(id)).toBe(CONFIRMED);
      // Only a service that already happened can be finished
      const [init, end] = [120, 60].map((ago) => new Date(Date.now() - ago * 60000));
      await change("request", { _id: id }, { initDate: init, endDate: end });
    });
    const finish = () =>
      update(salon.professional, id, { status: FINISHED, order: { totalValue: 50 } });
    const totals = async () => ({
      orders: (await find("order", { ownerId: salon.ownerId })).length,
      service: (await findById("service", salon.service._id)).appointmentsTotal,
      professional: (await findById("users", salon.professional._id)).appointmentsTotal,
      owner: (await findById("users", salon.owner._id)).appointmentsTotal,
      clientUser: (await findById("users", client._id)).appointmentsTotal,
      client: (await findById("client", client.clientId)).appointmentsTotal,
    });
    const NOTHING = {
      orders: 0,
      service: 0,
      professional: 0,
      owner: 0,
      clientUser: 0,
      client: 0,
    };
    const ONCE = {
      orders: 1,
      service: 1,
      professional: 1,
      owner: 1,
      clientUser: 1,
      client: 1,
    };

    test("should create one order and count once for each one, even repeated", async () => {
      await Promise.all([finish(), finish(), finish()]);
      expect((await finish()).status).toBe(200);
      expect(await statusOf(id)).toBe(FINISHED);
      expect(await totals()).toEqual(ONCE);
    });
    test.each([
      ["the order", "add", "order", 0],
      ["the total of the service", "increment", "service", 0],
      ["the total of the professional", "increment", "users", 0],
      ["the total of the owner", "increment", "users", 1],
      ["the total of the client", "increment", "users", 2],
      ["the record of the client", "increment", "client", 0],
    ] as const)(
      "a failure writing %s should undo everything",
      async (_, method, table, skip) => {
        const restore = failOnce(method, table, skip);
        expect((await finish()).status).toBe(500);
        restore();
        expect(await totals()).toEqual(NOTHING);
        expect(await statusOf(id)).toBe(CONFIRMED);
        expect((await finish()).status).toBe(200);
        expect(await totals()).toEqual(ONCE);
      }
    );
  });

  test("a failure while opening a business should let the owner try again", async () => {
    const person = await makePerson("owner");
    const days = await findById("owner", salon.ownerId);
    const open = () =>
      api(person, "POST", "/owner/add", {
        name: "Novo",
        description: "Novo",
        haveDelivery: false,
        minimumTimeForReSchedule: 30,
        days1: { ...days.days1, sunday1: false },
        hourStart1: "8:00",
        hourEnd1: "20:00",
      });
    const businesses = () => find("owner", { createdById: person._id });
    const restore = failOnce("update", "users");
    expect((await open()).status).toBe(500);
    restore();
    expect(await businesses()).toHaveLength(0);

    // Twice at the same time: still one business
    const answers = await Promise.all([open(), open()]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 400]);
    const [business, ...others] = await businesses();
    expect(others).toHaveLength(0);
    const { ownerId } = await findById("users", person._id);
    expect(String(ownerId)).toBe(String(business._id));
  });
  test("a professional that saves their profile should not change the owner", async () => {
    const { owner, professional, service } = salon;
    const before = await findById("users", owner._id);
    const save = (body: any) =>
      api(professional, "PATCH", `/user/update?_id=${professional._id}`, body);
    // Nothing changed, then each part of the profile
    for (const body of [
      { name: professional.name },
      { name: "Novo nome" },
      { serviceIds: [String(service._id)] },
    ]) {
      expect((await save(body)).status).toBe(200);
      expect(await findById("users", owner._id)).toEqual(before);
    }
    const saved = await findById("users", professional._id);
    expect(saved.name).toBe("Novo nome");
    expect(saved.serviceIds.map(String)).toEqual([String(service._id)]);
  });
});
