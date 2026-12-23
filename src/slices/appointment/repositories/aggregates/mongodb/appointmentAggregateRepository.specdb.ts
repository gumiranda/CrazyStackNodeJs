import { ObjectId } from "mongodb";
import { MongoHelper, MongoRepository } from "@/application/infra";
import { AppointmentAggregateRepository } from "./appointmentAggregateRepository";

jest.setTimeout(500000);

describe("AppointmentAggregateRepository on a real MongoDB", () => {
  const professionalId = new ObjectId();
  const ownerId = new ObjectId();
  const day = {
    professionalId: professionalId.toString(),
    initDay: "2043-02-23T00:00:00-03:00",
    endDay: "2043-02-23T23:59:59-03:00",
  };
  const repository = new AppointmentAggregateRepository(
    new MongoRepository("appointment")
  );
  const at = (time: string) => `2043-02-23T${time}:00.000Z`;
  const appointment = (initDate: any, endDate: any, data = {}) => ({
    professionalId,
    ownerId,
    initDate,
    endDate,
    active: true,
    cancelled: false,
    ...data,
  });
  const insert = async (name: string, ...documents: any[]) =>
    (await MongoHelper.getCollection(name)).insertMany(documents);
  const periods = async (query: any = day) =>
    (await repository.loadAvailableTimes(query))?.data;

  beforeAll(async () => {
    await MongoHelper.connect(process.env.MONGO_URL as string);
  });
  afterAll(async () => {
    await MongoHelper.disconnect();
  });
  beforeEach(async () => {
    for (const name of ["appointment", "service"]) {
      await (await MongoHelper.getCollection(name)).deleteMany({});
    }
  });

  test("should return the appointments of the day in order", async () => {
    await insert(
      "appointment",
      appointment(at("15:00"), at("16:00")),
      appointment(at("13:00"), at("14:00"))
    );
    await expect(repository.loadAvailableTimes(day)).resolves.toEqual({
      data: [
        { initDate: at("13:00"), endDate: at("14:00") },
        { initDate: at("15:00"), endDate: at("16:00") },
      ],
    });
  });
  test("should read dates stored as text (any offset) and as Date", async () => {
    await insert(
      "appointment",
      appointment("2043-02-23T10:00:00-03:00", "2043-02-23T11:00:00-03:00"),
      appointment(new Date(at("15:00")), new Date(at("16:00")))
    );
    await expect(periods()).resolves.toEqual([
      { initDate: at("13:00"), endDate: at("14:00") },
      { initDate: at("15:00"), endDate: at("16:00") },
    ]);
  });
  test("should return an appointment that only touches the day", async () => {
    await insert("appointment", appointment("2043-02-23T01:00:00Z", at("04:00")));
    await expect(periods()).resolves.toHaveLength(1);
  });
  test("should keep the professional busy while they clean", async () => {
    await insert(
      "appointment",
      appointment(at("13:00"), at("14:00"), { busyUntil: new Date(at("14:20")) }),
      // Ended before the day, but the cleaning did not
      appointment("2043-02-23T01:00:00Z", at("03:00"), {
        busyUntil: new Date(at("03:30")),
      })
    );
    await expect(periods()).resolves.toEqual([
      { initDate: "2043-02-23T01:00:00.000Z", endDate: at("03:30") },
      { initDate: at("13:00"), endDate: at("14:20") },
    ]);
  });
  test("should ignore cancelled, inactive, other days and other professionals", async () => {
    await insert(
      "appointment",
      appointment(at("13:00"), at("14:00"), { cancelled: true, active: false }),
      appointment(at("13:00"), at("14:00"), { active: false }),
      appointment("2043-02-24T13:00:00Z", "2043-02-24T14:00:00Z"),
      appointment(at("13:00"), at("14:00"), { professionalId: new ObjectId() })
    );
    await expect(repository.loadAvailableTimes(day)).resolves.toBeNull();
  });
  test("should ignore the appointment of the request being rescheduled", async () => {
    const requestId = new ObjectId();
    await insert("appointment", appointment(at("13:00"), at("14:00"), { requestId }));
    await expect(
      periods({ ...day, ignoredRequestId: requestId.toString() })
    ).resolves.toBeUndefined();
  });
  test("should fail instead of answering that the day is free", async () => {
    await insert("appointment", appointment("not a date", at("14:00")));
    await expect(repository.loadAvailableTimes(day)).rejects.toThrow();
  });
  test("should sum in the invoice only the appointments of the filter", async () => {
    const serviceId = new ObjectId();
    await insert("service", { _id: serviceId, name: "Corte", price: 50 });
    await insert(
      "appointment",
      appointment(at("13:00"), at("14:00"), { serviceId }),
      appointment(at("14:00"), at("15:00"), { serviceId }),
      appointment(at("15:00"), at("16:00"), { serviceId, ownerId: new ObjectId() }),
      appointment(at("16:00"), at("17:00"), { serviceId, cancelled: true }),
      appointment("2043-03-23T13:00:00.000Z", "2043-03-23T14:00:00.000Z", { serviceId })
    );
    const invoice = await repository.loadInvoice({
      fields: {
        initDate: "2043-02-01T00:00:00.000Z",
        endDate: "2043-02-28T23:59:59.000Z",
        ownerId: ownerId.toString(),
      },
      options: {},
    });
    expect(invoice.appointments).toEqual([
      { _id: { _id: serviceId, name: "Corte", price: 50 }, total: 100 },
    ]);
  });
  test("should sum every service of a booking", async () => {
    const [cut, beard] = [new ObjectId(), new ObjectId()];
    await insert(
      "service",
      { _id: cut, name: "Corte", price: 50 },
      { _id: beard, name: "Barba", price: 30 }
    );
    await insert(
      "appointment",
      appointment(at("13:00"), at("14:00"), { serviceId: cut }),
      appointment(at("14:00"), at("15:30"), { serviceId: cut, serviceIds: [cut, beard] })
    );
    const { appointments }: any = await repository.loadInvoice({
      fields: { initDate: at("00:00"), endDate: at("23:59"), ownerId: ownerId.toString() },
      options: {},
    });
    expect(
      Object.fromEntries(appointments.map(({ _id, total }: any) => [_id.name, total]))
    ).toEqual({ Corte: 100, Barba: 30 });
  });
});
