import { LoadAvailableTimesRepository } from "@/slices/appointment/repositories";
import MockDate from "mockdate";
import { mock, MockProxy } from "jest-mock-extended";
import {
  QueryAvailableTimes,
  QueryAvailableTimesRepository,
} from "@/slices/appointment/entities";
import { fakeAvailableTimesEntity } from "@/slices/appointment/entities/AppointmentEntity.spec";
import { LoadAvailableTimes, loadAvailableTimes } from "./LoadAvailableTimes";
import { LoadServiceRepository } from "@/slices/service/repositories";
import { LoadOwnerRepository } from "@/slices/owner/repositories";
import { LoadScheduleBlocksRepository } from "@/slices/scheduleBlock/repositories";
import { LoadUserRepository } from "@/slices/user/repositories";
import { queryDateGenerator } from "@/application/helpers/date";
import { fakeOwnerEntity } from "@/slices/owner/entities/OwnerEntity.spec";
import { fakeServiceEntity } from "@/slices/service/entities/ServiceEntity.spec";

const at = (time: string) => `2043-02-23T${time}:00.000Z`;
const salon = {
  ...fakeOwnerEntity,
  _id: "fakeOwnerId",
  createdById: "ownerUserId",
  days1: { monday1: true },
  hourStart1: "8:00",
  hourEnd1: "20:00",
  hourLunchStart1: null,
  hourLunchEnd1: null,
  days2: null,
  days3: null,
} as any;
const service = {
  ...fakeServiceEntity,
  duration: 60,
  createdById: salon.createdById,
} as any;
const professional = {
  _id: "fakeUserId",
  role: "professional",
  ownerId: salon._id,
} as any;
const WHOLE_DAY = [{ initDate: at("11:00"), endDate: at("23:00") }];

describe("LoadAvailableTimes", () => {
  let fakeQueryAvailableTimesRepository: QueryAvailableTimesRepository;
  let fakeQueryAvailableTimes: QueryAvailableTimes;
  let testInstance: LoadAvailableTimes;
  let loadAvailableTimesRepository: MockProxy<LoadAvailableTimesRepository>;
  let serviceRepository: MockProxy<LoadServiceRepository>;
  let ownerRepository: MockProxy<LoadOwnerRepository>;
  let userRepository: MockProxy<LoadUserRepository>;
  let scheduleBlockRepository: MockProxy<LoadScheduleBlocksRepository>;
  beforeAll(async () => {
    // Before the salon opens (8:00 in Brasília is 11:00Z)
    MockDate.set(new Date(at("10:00")));
    fakeQueryAvailableTimesRepository = {
      endDay: queryDateGenerator(new Date().toISOString())?.endDay,
      initDay: queryDateGenerator(new Date().toISOString())?.initDay,
      professionalId: "fakeUserId",
    };
    fakeQueryAvailableTimes = {
      professionalId: "fakeUserId",
      serviceId: "fakeServiceId",
      ownerId: "fakeUserId",
      date: new Date().toISOString(),
    };
  });
  beforeEach(() => {
    loadAvailableTimesRepository = mock();
    serviceRepository = mock();
    ownerRepository = mock();
    userRepository = mock();
    scheduleBlockRepository = mock();
    loadAvailableTimesRepository.loadAvailableTimes.mockResolvedValue(
      fakeAvailableTimesEntity
    );
    ownerRepository.loadOwner.mockResolvedValue(salon);
    serviceRepository.loadService.mockResolvedValue(service);
    userRepository.loadUser.mockResolvedValue(professional);
    scheduleBlockRepository.loadScheduleBlocks.mockResolvedValue([]);
    testInstance = loadAvailableTimes(
      loadAvailableTimesRepository,
      serviceRepository,
      ownerRepository,
      userRepository,
      scheduleBlockRepository
    );
  });
  afterAll(async () => {
    MockDate.reset();
  });
  it("should call load of LoadAvailableTimesRepository with correct values", async () => {
    await testInstance(fakeQueryAvailableTimes);
    expect(loadAvailableTimesRepository.loadAvailableTimes).toHaveBeenCalledWith(
      fakeQueryAvailableTimesRepository
    );
    expect(loadAvailableTimesRepository.loadAvailableTimes).toHaveBeenCalledTimes(1);
  });
  it("if i pass date in past, should return null", async () => {
    const res = await testInstance({
      ...fakeQueryAvailableTimes,
      date: new Date(1998, 8, 8, 8, 8).toISOString(),
    });
    expect(res).toBeNull();
  });
  it("if i pass date null, should return null", async () => {
    const res = await testInstance({
      ...fakeQueryAvailableTimes,
      date: null,
    });
    expect(res).toBeNull();
  });
  it("should rethrow if load of LoadAvailableTimesRepository throws", async () => {
    loadAvailableTimesRepository.loadAvailableTimes.mockRejectedValueOnce(
      new Error("any_error")
    );
    await expect(testInstance(fakeQueryAvailableTimes)).rejects.toThrow("any_error");
  });
  const sent = (data: any) => JSON.parse(JSON.stringify(data));
  const gapsOf = async (query: Partial<QueryAvailableTimes> = {}) =>
    sent(
      (await testInstance({ ...fakeQueryAvailableTimes, ...query }))
        ?.timeAvailableProfessional
    );
  it("should offer the whole day when nothing is booked", async () => {
    loadAvailableTimesRepository.loadAvailableTimes.mockResolvedValueOnce(null);
    const times = await testInstance(fakeQueryAvailableTimes);
    expect(sent(times.timeAvailableProfessional)).toEqual(WHOLE_DAY);
    expect(times.timeAvailable).toHaveLength(12);
    expect(times.duration).toBe(60);
  });
  it("should return null if load of loadOwner returns null", async () => {
    loadAvailableTimesRepository.loadAvailableTimes.mockResolvedValueOnce(null);
    ownerRepository.loadOwner.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    const appointment = await testInstance(fakeQueryAvailableTimes);
    expect(appointment).toBeNull();
  });
  it("should return null if load of loadService returns null", async () => {
    serviceRepository.loadService.mockResolvedValueOnce(null);
    const appointment = await testInstance(fakeQueryAvailableTimes);
    expect(appointment).toBeNull();
  });
  it("should accept the id of the owner's user in place of the owner's", async () => {
    loadAvailableTimesRepository.loadAvailableTimes.mockResolvedValueOnce(null);
    ownerRepository.loadOwner.mockResolvedValueOnce(null);
    expect(await gapsOf()).toEqual(WHOLE_DAY);
  });
  it("should not offer the taken times", async () => {
    loadAvailableTimesRepository.loadAvailableTimes.mockResolvedValueOnce({
      data: [
        { initDate: at("15:00"), endDate: at("18:00") },
        // Inside the one above: must not open a gap at 17:00
        { initDate: at("16:00"), endDate: at("17:00") },
      ],
    });
    expect(await gapsOf()).toEqual([
      { initDate: at("11:00"), endDate: at("15:00") },
      { initDate: at("18:00"), endDate: at("23:00") },
    ]);
  });
  describe("several services", () => {
    it("should need the time of all of them and the longest interval", async () => {
      loadAvailableTimesRepository.loadAvailableTimes.mockResolvedValueOnce({
        data: [{ initDate: at("13:00"), endDate: at("22:00") }],
      });
      serviceRepository.loadService.mockImplementation(async ({ fields }: any) =>
        fields._id === "cut"
          ? { ...service, _id: "cut", duration: 45, intervalMinutes: 10 }
          : { ...service, _id: "beard", duration: 30, intervalMinutes: 15 }
      );
      const times = await testInstance({
        ...fakeQueryAvailableTimes,
        serviceId: "cut",
        serviceIds: ["cut", "beard"],
      });
      expect(times.duration).toBe(75);
      // 11:00 to 13:00 minus the 15 minutes to clean before who comes at 13:00
      expect(sent(times.timeAvailableProfessional[0])).toEqual({
        initDate: at("11:00"),
        endDate: at("12:45"),
      });
      expect(
        sent(times.timeAvailable).filter(({ time }: any) => time < at("13:00"))
      ).toEqual([{ available: true, time: at("11:00") }]);
    });
    it("should offer nothing if one of them does not exist", async () => {
      serviceRepository.loadService.mockImplementation(async ({ fields }: any) =>
        fields._id === "cut" ? { ...service, _id: "cut" } : null
      );
      const times = await testInstance({
        ...fakeQueryAvailableTimes,
        serviceId: "cut",
        serviceIds: ["cut", "gone"],
      });
      expect(times).toBeNull();
    });
  });
  describe("blocks of the agenda", () => {
    const block = (data: any) =>
      scheduleBlockRepository.loadScheduleBlocks.mockResolvedValueOnce([
        { ownerId: salon._id, name: "folga", ...data },
      ]);
    beforeEach(() => {
      loadAvailableTimesRepository.loadAvailableTimes.mockResolvedValue({ data: [] });
    });
    it("should ask for the blocks of that professional, salon and day", async () => {
      await testInstance(fakeQueryAvailableTimes);
      expect(scheduleBlockRepository.loadScheduleBlocks).toHaveBeenLastCalledWith({
        ownerId: salon._id,
        professionalId: "fakeUserId",
        initDay: fakeQueryAvailableTimesRepository.initDay,
        endDay: fakeQueryAvailableTimesRepository.endDay,
      });
    });
    it("a holiday should close the day", async () => {
      block({ initDate: at("03:00"), endDate: "2043-02-24T03:00:00.000Z" });
      expect(await gapsOf()).toEqual([]);
    });
    it("a break in the week should take only its hours, in the zone of the salon", async () => {
      block({
        initDate: "2043-01-01T03:00:00.000Z",
        endDate: "2043-12-31T03:00:00.000Z",
        hourStart: "14:00",
        hourEnd: "15:30",
        weekDays: ["monday", "friday"],
      });
      expect(await gapsOf()).toEqual([
        { initDate: at("11:00"), endDate: at("17:00") },
        { initDate: at("18:30"), endDate: at("23:00") },
      ]);
    });
    it("a break of other days should take nothing", async () => {
      block({
        initDate: "2043-01-01T03:00:00.000Z",
        endDate: "2043-12-31T03:00:00.000Z",
        weekDays: ["tuesday"],
      });
      expect(await gapsOf()).toEqual(WHOLE_DAY);
    });
    it("daily hours should respect the first and the last moment of the block", async () => {
      block({
        initDate: at("18:00"),
        endDate: "2043-12-31T03:00:00.000Z",
        hourStart: "14:00",
        hourEnd: "16:00",
      });
      expect(await gapsOf()).toEqual([
        { initDate: at("11:00"), endDate: at("18:00") },
        { initDate: at("19:00"), endDate: at("23:00") },
      ]);
    });
  });
  describe("who does the service", () => {
    it.each([
      ["is of another salon", { ownerId: "other" }],
      ["does not do this service", { serviceIds: ["other"] }],
    ])("should offer nothing if the professional %s", async (_, data) => {
      userRepository.loadUser.mockResolvedValue({ ...professional, ...data });
      expect(await testInstance(fakeQueryAvailableTimes)).toBeNull();
    });
    it("should offer nothing if the service is of another salon", async () => {
      serviceRepository.loadService.mockResolvedValue({ ...service, createdById: "out" });
      userRepository.loadUser.mockImplementation(async ({ fields }: any) =>
        fields._id === "out"
          ? { _id: "out", role: "owner", ownerId: "otherSalon" }
          : professional
      );
      expect(await testInstance(fakeQueryAvailableTimes)).toBeNull();
    });
    it("should accept a service that a colleague registered", async () => {
      loadAvailableTimesRepository.loadAvailableTimes.mockResolvedValueOnce(null);
      serviceRepository.loadService.mockResolvedValue({ ...service, createdById: "mate" });
      userRepository.loadUser.mockImplementation(async ({ fields }: any) => ({
        ...professional,
        _id: fields._id,
      }));
      expect(await gapsOf()).toEqual(WHOLE_DAY);
    });
  });
  it("should return null testInstance returns null", async () => {
    const appointment = await testInstance(null as any);
    expect(appointment).toBeNull();
  });
});
