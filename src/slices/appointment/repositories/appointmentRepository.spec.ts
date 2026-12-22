/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  fakeAppointmentEntity,
  fakeAppointmentPaginated,
  fakeAvailableTimesEntity,
} from "@/slices/appointment/entities/AppointmentEntity.spec";
import { Repository } from "@/application/infra/contracts/repository";
import { Query } from "@/application/types";
import MockDate from "mockdate";
import { mock, MockProxy } from "jest-mock-extended";
import { AppointmentRepository } from "./appointmentRepository";
import { bookedSlots } from "./bookedSlots";
import { ObjectId } from "mongodb";

describe("Appointment Mongo Repository", () => {
  let fakeQuery: Query;
  let fakeId: string;
  let fakeInvoice: any;
  let testInstance: AppointmentRepository;
  let repository: MockProxy<Repository>;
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
    repository = mock<Repository>();
    repository.add.mockResolvedValue(fakeAppointmentEntity);
    repository.getOne.mockResolvedValue(fakeAppointmentEntity);
    repository.update.mockResolvedValue(fakeAppointmentEntity);
    repository.getPaginate.mockResolvedValue(fakeAppointmentPaginated?.appointments);
    repository.getCount.mockResolvedValue(fakeAppointmentPaginated?.total);
    repository.deleteOne.mockResolvedValue(true);
    repository.aggregate.mockResolvedValue([fakeAvailableTimesEntity]);
  });
  beforeEach(async () => {
    testInstance = new AppointmentRepository(repository);
  });
  afterAll(async () => {
    MockDate.reset();
  });
  test("should call add of addAppointment with correct values", async () => {
    await testInstance.addAppointment(fakeAppointmentEntity);
    // An active appointment takes every minute of its interval
    expect(repository.add).toHaveBeenCalledWith({
      ...fakeAppointmentEntity,
      slots: bookedSlots(fakeAppointmentEntity.initDate, fakeAppointmentEntity.endDate),
    });
    expect(repository.add).toHaveBeenCalledTimes(1);
  });
  test("should not take the slot of an inactive appointment", async () => {
    const inactive = { ...fakeAppointmentEntity, active: false };
    await testInstance.addAppointment(inactive);
    expect(repository.add).toHaveBeenCalledWith(inactive);
  });
  test("should share a minute only when the intervals overlap", () => {
    const at = (time: string) => `2043-02-23T${time}:00.000Z`;
    const share = (a: string[], b: string[]) => {
      const taken = bookedSlots(at(a[0]), at(a[1]));
      return bookedSlots(at(b[0]), at(b[1])).some((slot) => taken.includes(slot));
    };
    expect(share(["10:00", "11:00"], ["10:00", "11:00"])).toBe(true);
    expect(share(["10:00", "11:00"], ["10:30", "11:30"])).toBe(true);
    expect(share(["10:00", "11:00"], ["10:15", "10:20"])).toBe(true);
    expect(share(["10:00", "11:00"], ["09:00", "12:00"])).toBe(true);
    expect(share(["10:00", "11:00"], ["11:00", "12:00"])).toBe(false);
    expect(share(["10:00", "11:00"], ["09:00", "10:00"])).toBe(false);
  });
  test("should refuse an interval that is inverted, invalid or longer than a day", () => {
    expect(() => bookedSlots("2043-02-23T11:00Z", "2043-02-23T10:00Z")).toThrow();
    expect(() => bookedSlots("not a date", "2043-02-23T10:00Z")).toThrow();
    expect(() => bookedSlots("2043-02-23T10:00Z", "2043-03-23T10:00Z")).toThrow();
  });
  test("should return a new appointment created when addAppointment insert it", async () => {
    const result = await testInstance.addAppointment(fakeAppointmentEntity);
    expect(result).toEqual(fakeAppointmentEntity);
  });
  test("should return null when addAppointment returns null", async () => {
    repository.add.mockResolvedValueOnce(null);
    const result = await testInstance.addAppointment(fakeAppointmentEntity);
    expect(result).toBeNull();
  });
  test("should rethrow if add of addAppointment throws", async () => {
    repository.add.mockRejectedValueOnce(new Error("Error"));
    const result = testInstance.addAppointment(fakeAppointmentEntity);
    await expect(result).rejects.toThrow("Error");
  });
  test("should rethrow if update of updateAppointment throws", async () => {
    repository.update.mockRejectedValueOnce(new Error("Error"));
    const result = testInstance.updateAppointment(fakeQuery, fakeAppointmentEntity);
    await expect(result).rejects.toThrow("Error");
  });
  test("should call update of updateAppointment with correct values", async () => {
    await testInstance.updateAppointment(fakeQuery, fakeAppointmentEntity);
    expect(repository.update).toHaveBeenCalledWith(
      fakeQuery?.fields,
      fakeAppointmentEntity
    );
    expect(repository.update).toHaveBeenCalledTimes(1);
  });
  test("should return a appointment updated when updateAppointment update it", async () => {
    const result = await testInstance.updateAppointment(fakeQuery, fakeAppointmentEntity);
    expect(result).toEqual(fakeAppointmentEntity);
  });
  test("should return a appointment updated when updateAppointment update it when i pass null", async () => {
    const result = await testInstance.updateAppointment(
      null as any,
      fakeAppointmentEntity
    );
    expect(result).toEqual(fakeAppointmentEntity);
  });
  test("should return null when updateAppointment returns null", async () => {
    repository.update.mockResolvedValueOnce(null);
    const result = await testInstance.updateAppointment(fakeQuery, fakeAppointmentEntity);
    expect(result).toBeNull();
  });
  test("should rethrow if update of updateAppointment throws", async () => {
    repository.update.mockRejectedValueOnce(new Error("Error"));
    const result = testInstance.updateAppointment(fakeQuery, fakeAppointmentEntity);
    await expect(result).rejects.toThrow("Error");
  });
  test("should call delete of deleteAppointment with correct values", async () => {
    await testInstance.deleteAppointment(fakeQuery);
    expect(repository.deleteOne).toHaveBeenCalledWith(fakeQuery?.fields);
    expect(repository.deleteOne).toHaveBeenCalledTimes(1);
  });
  test("should return a new appointment created when deleteAppointment insert it", async () => {
    const result = await testInstance.deleteAppointment(fakeQuery);
    expect(result).toEqual(true);
  });
  test("should return null when deleteAppointment returns null", async () => {
    repository.deleteOne.mockResolvedValueOnce(null);
    const result = await testInstance.deleteAppointment(fakeQuery);
    expect(result).toBeNull();
  });
  test("should rethrow if delete of deleteAppointment throws", async () => {
    repository.deleteOne.mockRejectedValueOnce(new Error("Error"));
    const result = testInstance.deleteAppointment(fakeQuery);
    await expect(result).rejects.toThrow("Error");
  });
  test("should call load of loadAppointment with correct values", async () => {
    await testInstance.loadAppointment(fakeQuery);
    expect(repository.getOne).toHaveBeenCalledWith(fakeQuery?.fields, fakeQuery?.options);
    expect(repository.getOne).toHaveBeenCalledTimes(1);
  });
  test("should return a appointment when loadAppointment loaded it", async () => {
    const result = await testInstance.loadAppointment(fakeQuery);
    expect(result).toEqual(fakeAppointmentEntity);
  });
  test("should return null when loadAppointment returns null", async () => {
    repository.getOne.mockResolvedValueOnce(null);
    const result = await testInstance.loadAppointment(fakeQuery);
    expect(result).toBeNull();
  });
  test("should return null when loadAppointment returns null passing null as parameter", async () => {
    repository.getOne.mockResolvedValueOnce(null);
    const result = await testInstance.loadAppointment(null as any);
    expect(result).toBeNull();
  });
  test("should rethrow if load of loadAppointment throws", async () => {
    repository.getOne.mockRejectedValueOnce(new Error("Error"));
    const result = testInstance.loadAppointment(fakeQuery);
    await expect(result).rejects.toThrow("Error");
  });
  test("should call getCount of loadAppointmentByPage with correct values", async () => {
    await testInstance.loadAppointmentByPage(fakeQuery);
    expect(repository.getCount).toHaveBeenCalledWith(fakeQuery?.fields);
    expect(repository.getCount).toHaveBeenCalledTimes(1);
  });
  test("should call getPaginate of loadAppointmentByPage with correct values", async () => {
    await testInstance.loadAppointmentByPage(fakeQuery);
    expect(repository.getPaginate).toHaveBeenCalledWith(
      0,
      fakeQuery?.fields,
      {
        createdAt: -1,
      },
      10,
      {}
    );
    expect(repository.getPaginate).toHaveBeenCalledTimes(1);
  });
  test("should return a appointmentByPage when loadAppointmentByPage loaded it", async () => {
    const result = await testInstance.loadAppointmentByPage(fakeQuery);
    expect(result).toEqual(fakeAppointmentPaginated);
  });
  test("should return null when loadAppointmentByPage returns null", async () => {
    repository.getPaginate.mockResolvedValueOnce(null);
    repository.getCount.mockResolvedValueOnce(0);
    const result = await testInstance.loadAppointmentByPage(fakeQuery);
    expect(result).toEqual({ appointments: null, total: 0 });
  });
  test("should return null when loadAppointmentByPage returns null passing null as parameter", async () => {
    repository.getPaginate.mockResolvedValueOnce(null);
    repository.getCount.mockResolvedValueOnce(0);
    const result = await testInstance.loadAppointmentByPage(null as any);
    expect(result).toEqual({ appointments: null, total: 0 });
  });
  test("should rethrow if load of loadAppointmentByPage throws", async () => {
    repository.getPaginate.mockRejectedValueOnce(new Error("Error"));
    const result = testInstance.loadAppointmentByPage(fakeQuery);
    await expect(result).rejects.toThrow("Error");
  });
});
