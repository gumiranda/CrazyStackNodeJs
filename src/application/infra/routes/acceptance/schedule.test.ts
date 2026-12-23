import {
  Api,
  at,
  change,
  Client,
  find,
  findById,
  insert,
  makeClient,
  makePerson,
  makeSalon,
  requestBody,
  Salon,
  startApi,
} from "@/application/helpers/mocks/scenario";
import { makeExpireRequestsFactory } from "@/slices/request/useCases";

jest.setTimeout(500000);

const CONFIRMED = 1;
const UNAVAILABLE = 4;
const FINISHED = 10;
const DAY = { initDate: at("03:00"), endDate: "2043-02-24T03:00:00.000Z" };
/** From the opening to the closing of the salon, every 30 minutes. */
const STARTS = Array.from({ length: 24 }, (_, index) =>
  new Date(new Date(at("11:00")).getTime() + index * 30 * 60000).toISOString()
);
const plus = (date: string, minutes: number) =>
  new Date(new Date(date).getTime() + minutes * 60000).toISOString();

describe("Agenda", () => {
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

  const addService = (data: any) =>
    insert("service", {
      name: "Barba",
      price: 30,
      comission: 50,
      duration: 30,
      active: true,
      categoryId: salon.category._id,
      createdById: salon.owner._id,
      appointmentsTotal: 0,
      ...data,
    });
  const available = async (query: any = {}) => {
    const params = new URLSearchParams({
      professionalId: String(salon.professional._id),
      serviceId: String(salon.service._id),
      ownerId: String(salon.ownerId),
      date: at("12:00"),
      ...query,
    });
    const url = `/appointment/loadAvailableTimes?${params}`;
    const { status, data } = await api(client, "GET", url);
    expect(status).toBe(200);
    return data;
  };
  const gaps = async (query?: any) =>
    ((await available(query))?.timeAvailableProfessional ?? []).map(
      ({ initDate, endDate }: any) => [initDate.slice(11, 16), endDate.slice(11, 16)]
    );
  const post = (person: any, init: string, end: string, data: any = {}) =>
    api(person, "POST", "/request/add", {
      ...requestBody(salon, client, "12:00", "13:00"),
      initDate: init,
      endDate: end,
      ...data,
    });
  const ask = async (init: string, end: string, data?: any): Promise<string> => {
    const { status, data: request, text } = await post(client, at(init), at(end), data);
    expect({ status, text: status === 200 ? "" : text }).toEqual({
      status: 200,
      text: "",
    });
    return request._id;
  };
  const update = (person: any, id: string, body: any) =>
    api(person, "PATCH", `/request/update?_id=${id}`, body);
  const confirm = async (id: string) =>
    (await update(salon.professional, id, { status: CONFIRMED })).data?.status;
  const active = async () =>
    (await find("appointment", { professionalId: salon.professional._id })).filter(
      (item) => item.active
    );
  const block = (person: any, data: any = {}) =>
    api(person, "POST", "/scheduleBlock/add", {
      name: "Folga",
      ownerId: String(salon.ownerId),
      ...DAY,
      ...data,
    });

  test("what is shown as available should be exactly what can be booked", async () => {
    await change("service", { _id: salon.service._id }, { intervalMinutes: 15 });
    const professionalId = String(salon.professional._id);
    expect(
      (await block(salon.owner, { professionalId, hourStart: "12:00", hourEnd: "13:00" }))
        .status
    ).toBe(200);
    expect(await confirm(await ask("17:00", "18:00"))).toBe(CONFIRMED);

    const { timeAvailableProfessional, timeAvailable, duration } = await available();
    const isShown = (init: string) =>
      timeAvailableProfessional.some(
        (gap: any) => gap.initDate <= init && gap.endDate >= plus(init, duration)
      );
    const accepted: string[] = [];
    for (const init of STARTS) {
      const { status } = await post(client, init, plus(init, 60));
      expect([200, 409]).toContain(status);
      if (status === 200) accepted.push(init);
    }
    expect(accepted).toEqual(STARTS.filter(isShown));
    expect(accepted.map((date) => date.slice(11, 16))).toEqual([
      ...["11:00", "11:30", "12:00", "12:30", "13:00", "13:30", "14:00"],
      // 12:00 to 13:00 in Brasília is blocked, and before 17:00 there are 15 min to clean
      ...["18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00"],
    ]);
    // Each time that the client can pick is accepted too
    expect(timeAvailable.length).toBeGreaterThan(0);
    for (const { time } of timeAvailable) expect(isShown(time)).toBe(true);
  });

  describe("time to clean and prepare", () => {
    beforeEach(() =>
      change("service", { _id: salon.service._id }, { intervalMinutes: 30 })
    );
    test("should not be sold to the next client", async () => {
      expect(await confirm(await ask("12:00", "13:00"))).toBe(CONFIRMED);
      expect(await gaps()).toEqual([
        ["11:00", "11:30"],
        ["13:30", "23:00"],
      ]);
      expect((await post(client, at("13:00"), at("14:00"))).status).toBe(409);
      expect(await confirm(await ask("13:30", "14:30"))).toBe(CONFIRMED);
      const [first] = await active();
      expect(new Date(first.endDate).toISOString()).toBe(at("13:00"));
    });
    test("should be guaranteed by the database when confirmed together", async () => {
      const ids = [await ask("12:00", "13:00"), await ask("13:00", "14:00")];
      const statuses = await Promise.all(ids.map(confirm));
      expect(statuses.sort()).toEqual([CONFIRMED, UNAVAILABLE]);
      expect(await active()).toHaveLength(1);
    });
  });

  describe("several services", () => {
    let serviceIds: string[];
    beforeEach(async () => {
      const beard = await addService({ intervalMinutes: 10 });
      serviceIds = [String(salon.service._id), String(beard._id)];
    });
    test("should take the time of all and count each one", async () => {
      expect((await available({ serviceIds: serviceIds.join(",") })).duration).toBe(90);
      expect((await post(client, at("12:00"), at("13:00"), { serviceIds })).status).toBe(
        409
      );
      const id = await ask("12:00", "13:30", { serviceIds });
      const request = await findById("request", id);
      expect(request.serviceIds.map(String)).toEqual(serviceIds);
      expect(request).toMatchObject({ serviceName: "Corte + Barba", duration: 90 });
      expect(await confirm(id)).toBe(CONFIRMED);
      expect(await gaps()).toEqual([
        ["11:00", "12:00"],
        ["13:40", "23:00"],
      ]);

      const period = "initDate=2043-02-01T00:00:00.000Z&endDate=2043-02-28T00:00:00.000Z";
      const invoice = await api(salon.owner, "GET", `/appointment/loadInvoice?${period}`);
      const totals = invoice.data.appointments.map(({ total }: any) => Number(total));
      expect(totals.sort()).toEqual([30, 50]);

      const [init, end] = [120, 30].map((ago) => new Date(Date.now() - ago * 60000));
      await change("request", { _id: id }, { initDate: init, endDate: end });
      expect((await update(salon.owner, id, { status: FINISHED })).status).toBe(200);
      for (const _id of serviceIds) {
        expect((await findById("service", _id)).appointmentsTotal).toBe(1);
      }
    });
    test("should refuse a service of another salon or that does not exist", async () => {
      const other = await makeSalon();
      for (const foreign of [other.service._id, other.ownerId]) {
        const services = { serviceIds: [serviceIds[0], String(foreign)] };
        const answer = await post(client, at("12:00"), at("14:00"), services);
        expect(answer.status).toBe(400);
      }
      expect(await find("request", { clientUserId: client._id })).toHaveLength(0);
    });
    test("should offer only what the professional does", async () => {
      await change(
        "users",
        { _id: salon.professional._id },
        { serviceIds: [salon.service._id] }
      );
      expect(await gaps()).toEqual([["11:00", "23:00"]]);
      expect(await gaps({ serviceId: serviceIds[1] })).toEqual([]);
      const answer = await post(client, at("12:00"), at("13:00"), {
        serviceId: serviceIds[1],
      });
      expect(answer.status).toBe(400);
    });
  });

  describe("blocks", () => {
    const list = async (person: any) =>
      (await api(person, "GET", "/scheduleBlock/loadByPage?page=1")).data.scheduleBlocks;
    const remove = (person: any, id: string) =>
      api(person, "DELETE", `/scheduleBlock/delete?_id=${id}`);

    test("a holiday should close the salon until it is removed", async () => {
      const { status, data } = await block(salon.owner, { name: "Feriado" });
      expect(status).toBe(200);
      expect(data).toMatchObject({ name: "Feriado", professionalId: null });
      expect(await gaps()).toEqual([]);
      expect((await post(client, at("12:00"), at("13:00"))).status).toBe(409);

      expect((await remove(salon.owner, data._id)).data).toBe(true);
      expect(await gaps()).toEqual([["11:00", "23:00"]]);
      await ask("12:00", "13:00");
    });
    test("a day off should not close the agenda of the colleagues", async () => {
      const professionalId = String(salon.professional._id);
      expect((await block(salon.professional, { professionalId })).status).toBe(200);
      expect(await gaps()).toEqual([]);
      expect(await gaps({ professionalId: String(salon.owner._id) })).toEqual([
        ["11:00", "23:00"],
      ]);
    });
    test("a pending request should not be confirmed over a block", async () => {
      const id = await ask("12:00", "13:00");
      expect((await block(salon.owner)).status).toBe(200);
      expect(await confirm(id)).toBe(UNAVAILABLE);
      expect(await active()).toHaveLength(0);
    });
    test("a weekly break should take only its hours of its days", async () => {
      const weekly = {
        initDate: "2043-01-01T03:00:00.000Z",
        endDate: "2043-12-31T03:00:00.000Z",
        hourStart: "14:00",
        hourEnd: "15:00",
      };
      // The 23rd is a Monday
      expect((await block(salon.owner, { ...weekly, weekDays: ["tuesday"] })).status).toBe(
        200
      );
      expect(await gaps()).toEqual([["11:00", "23:00"]]);
      expect((await block(salon.owner, { ...weekly, weekDays: ["monday"] })).status).toBe(
        200
      );
      expect(await gaps()).toEqual([
        ["11:00", "17:00"],
        ["18:00", "23:00"],
      ]);
    });
    test("nobody should block, see or remove what is not theirs", async () => {
      const professionalId = String(salon.professional._id);
      const other = await makeSalon();
      const { data: mine } = await block(salon.owner);
      const denied = [
        await block(client),
        await block(other.owner),
        await block(other.professional, { professionalId }),
        // A professional closes only their own agenda
        await block(salon.professional),
        await block(salon.professional, { professionalId: String(salon.owner._id) }),
      ];
      expect(denied.map(({ status }) => status)).toEqual([403, 403, 403, 403, 403]);
      expect(
        (
          await block(salon.owner, {
            professionalId: String(other.professional._id),
          })
        ).status
      ).toBe(400);

      expect((await api(client, "GET", "/scheduleBlock/loadByPage?page=1")).status).toBe(
        403
      );
      expect((await remove(client, mine._id)).status).toBe(403);
      for (const stranger of [other.owner, other.professional, salon.professional]) {
        expect(await list(stranger)).toEqual([]);
        await remove(stranger, mine._id);
      }
      expect((await list(salon.owner)).map(({ _id }: any) => _id)).toEqual([mine._id]);
      expect(await list(await makePerson("admin"))).not.toHaveLength(0);
    });
    test.each([
      ["ends before it starts", { endDate: at("02:00") }],
      [
        "is all in the past",
        { initDate: "2020-01-01T03:00:00.000Z", endDate: "2020-01-02T03:00:00.000Z" },
      ],
      ["has only one of the hours", { hourStart: "10:00" }],
      ["has hours in the wrong order", { hourStart: "15:00", hourEnd: "14:00" }],
      ["has an hour that does not exist", { hourStart: "10:00", hourEnd: "25:00" }],
      ["has a day that does not exist", { weekDays: ["someday"] }],
    ])("should refuse a block that %s", async (_, data) => {
      expect((await block(salon.owner, data)).status).toBe(400);
      expect(await find("scheduleBlock", { ownerId: salon.ownerId })).toHaveLength(0);
    });
  });

  describe("requests without an answer", () => {
    test("should stop waiting when their time comes, and only then", async () => {
      const [late, future, confirmed] = [
        await ask("12:00", "13:00"),
        await ask("14:00", "15:00"),
        await ask("16:00", "17:00"),
      ];
      expect(await confirm(confirmed)).toBe(CONFIRMED);
      const past = [120, 60].map((ago) =>
        new Date(Date.now() - ago * 60000).toISOString()
      );
      for (const _id of [late, confirmed]) {
        await change("request", { _id }, { initDate: past[0], endDate: past[1] });
      }
      const expire = makeExpireRequestsFactory();
      // Two instances of the API at the same time
      const totals = await Promise.all([expire(), expire()]);
      expect(totals[0] + totals[1]).toBe(1);
      const statuses = await Promise.all(
        [late, future, confirmed].map(async (id) => (await findById("request", id)).status)
      );
      expect(statuses).toEqual([UNAVAILABLE, 0, CONFIRMED]);
      expect((await update(salon.owner, late, { status: CONFIRMED })).status).not.toBe(
        200
      );
    });
  });

  describe("lists", () => {
    const requestsOf = async (person: any) =>
      (await api(person, "GET", "/request/loadByPage?page=1")).data.requests.map(
        ({ _id }: any) => _id
      );
    const appointmentsOf = async (person: any) =>
      (await api(person, "GET", "/appointment/loadByPage?page=1")).data.appointments;
    test("everyone who takes part should see the booking, and nobody else", async () => {
      const id = await ask("12:00", "13:00");
      // Booked by the salon for the client, by phone
      const phone = await post(salon.owner, at("14:00"), at("15:00"));
      expect(phone.status).toBe(200);
      const ids = [id, phone.data._id].sort();
      for (const person of [client, salon.owner, salon.professional]) {
        expect((await requestsOf(person)).sort()).toEqual(ids);
      }
      expect(await confirm(id)).toBe(CONFIRMED);
      for (const person of [client, salon.owner, salon.professional]) {
        expect(await appointmentsOf(person)).toHaveLength(1);
      }
      const other = await makeSalon();
      for (const person of [other.owner, other.professional, await makeClient(salon)]) {
        expect(await requestsOf(person)).toEqual([]);
        expect(await appointmentsOf(person)).toEqual([]);
      }
    });
  });

  test("nobody should write straight in the agenda of another salon", async () => {
    const id = await ask("12:00", "13:00");
    const body = {
      ...requestBody(salon, client, "14:00", "15:00"),
      requestId: id,
      type: "any",
    };
    const other = await makeSalon();
    const statuses = [];
    for (const person of [client, other.owner, other.professional]) {
      statuses.push((await api(person, "POST", "/appointment/add", body)).status);
    }
    expect(statuses).toEqual([403, 403, 403]);
    expect(await find("appointment", { ownerId: salon.ownerId })).toHaveLength(0);
    expect((await api(salon.owner, "POST", "/appointment/add", body)).status).toBe(200);
  });
});
