import {
  fakeAppointmentEntity,
  fakeAppointmentPaginated,
  fakeAvailableTimesEntity,
  fakeQueryAvailableTimesRepository,
} from "@/slices/appointment/entities/AppointmentEntity.spec";
import { Query } from "@/application/types";
import MockDate from "mockdate";
import { mock, MockProxy } from "jest-mock-extended";
import { ObjectId } from "mongodb";
import { AppointmentAggregateRepository } from "./appointmentAggregateRepository";
import { MongoRepository } from "@/application/infra";

const {
  _id: owner,
  data: [{ initDate, endDate }],
} = fakeAvailableTimesEntity;

describe("Appointment Mongo Repository", () => {
  let fakeQuery: Query;
  let fakeId: string;
  let fakeInvoice: any;
  let testInstance: AppointmentAggregateRepository;
  let repository: MockProxy<MongoRepository>;
  beforeAll(async () => {
    fakeId = ObjectId.createFromTime(new Date().getTime()).toString();
    fakeQuery = { fields: { name: "123" }, options: {} };
    fakeInvoice = {
      appointments: [
        {
          _id: "serviceInfo",
          total: 100,
        },
      ],
    };
    MockDate.set(new Date());
    repository = mock<MongoRepository>();
    repository.aggregate.mockResolvedValue([{ _id: "1", owner, initDate, endDate }]);
  });
  beforeEach(async () => {
    testInstance = new AppointmentAggregateRepository(repository);
  });
  afterAll(async () => {
    MockDate.reset();
  });

  test("should call aggregate of loadAvailableTimes with correct values", async () => {
    await testInstance.loadAvailableTimes({
      ...fakeQueryAvailableTimesRepository,
      professionalId: fakeId,
    });
    // What it returns from a real database is in appointmentAggregateRepository.specdb.ts
    const [[pipeline]]: any = repository.aggregate.mock.calls;
    expect(pipeline[0].$match).toMatchObject({
      cancelled: false,
      active: true,
      professionalId: new ObjectId(fakeId),
    });
    expect(pipeline.filter((s: any) => s.$lookup).map((s: any) => s.$lookup.from)).toEqual([
      "users",
      "owner",
    ]);
    expect(pipeline.filter((s: any) => s.$unwind).map((s: any) => s.$unwind)).toEqual([
      { path: "$owner", preserveNullAndEmptyArrays: true },
    ]);
    expect(repository.aggregate).toHaveBeenCalledTimes(1);
  });
  test("should leave out the request being rescheduled", async () => {
    await testInstance.loadAvailableTimes({
      ...fakeQueryAvailableTimesRepository,
      professionalId: fakeId,
      ignoredRequestId: fakeId,
    });
    const [[pipeline]]: any = repository.aggregate.mock.calls;
    expect(pipeline[0].$match.requestId).toEqual({ $ne: new ObjectId(fakeId) });
  });
  test("should return appointments from loadAvailableTimes", async () => {
    const appointments = await testInstance.loadAvailableTimes({
      ...fakeQueryAvailableTimesRepository,
      professionalId: fakeId,
    });
    expect(appointments).toEqual({ _id: owner, data: [{ initDate, endDate }] });
  });
  test("should keep the appointments even if the owner was not found", async () => {
    repository.aggregate.mockResolvedValueOnce([{ initDate, endDate }]);
    const appointments = await testInstance.loadAvailableTimes({
      ...fakeQueryAvailableTimesRepository,
      professionalId: fakeId,
    });
    expect(appointments).toEqual({ _id: null, data: [{ initDate, endDate }] });
  });
  test("should return null if dont have appointments from loadAvailableTimes", async () => {
    repository.aggregate.mockResolvedValueOnce([]);
    const appointments = await testInstance.loadAvailableTimes({
      ...fakeQueryAvailableTimesRepository,
      professionalId: fakeId,
    });
    expect(appointments).toBeNull();
  });
  test("should return null if PASS NULL as parameter loadAvailableTimes", async () => {
    const appointments = await testInstance.loadAvailableTimes(null as any);
    expect(appointments).toBeNull();
  });
  test("should rethrow if loadAvailableTimes throws", async () => {
    repository.aggregate.mockRejectedValueOnce(new Error("Error"));
    const appointments = testInstance.loadAvailableTimes({
      ...fakeQueryAvailableTimesRepository,
      professionalId: fakeId,
    });
    await expect(appointments).rejects.toThrow("Error");
  });
  test("should return null if initDate or endDate is not provided", async () => {
    const result = await testInstance.loadInvoice({ fields: {} });
    expect(result).toBeNull();
  });

  test("should call aggregate of loadInvoice with correct values", async () => {
    fakeQuery = {
      ...fakeQuery,
      fields: {
        ...fakeQuery.fields,
        initDate: new Date(),
        endDate: new Date(),
      },
    };
    await testInstance.loadInvoice(fakeQuery);
    expect(repository.aggregate).toHaveBeenCalledWith([
      {
        $match: {
          initDate: { $lte: fakeQuery.fields.initDate, $gte: fakeQuery.fields.endDate },
          cancelled: false,
          active: true,
          name: "123",
        },
      },
      {
        $lookup: {
          from: "service",
          localField: "serviceId",
          foreignField: "_id",
          as: "serviceInfo",
        },
      },
      { $unwind: { path: "$serviceInfo" } },
      {
        $group: {
          _id: "$serviceInfo",
          total: { $sum: "$serviceInfo.price" },
        },
      },
    ]);
    expect(repository.aggregate).toHaveBeenCalledTimes(1);
  });

  test("should return invoice when loadInvoice is called", async () => {
    repository.aggregate.mockResolvedValueOnce(fakeInvoice.appointments);
    const result = await testInstance.loadInvoice({
      fields: {
        initDate: new Date(),
        endDate: new Date(),
      },
    });
    expect(result).toEqual(fakeInvoice);
  });

  test("should return empty array if loadInvoice returns no appointments", async () => {
    repository.aggregate.mockResolvedValueOnce([]);
    const result = await testInstance.loadInvoice({
      fields: {
        initDate: new Date(),
        endDate: new Date(),
      },
    });
    expect(result).toEqual({ appointments: [] });
  });
});
