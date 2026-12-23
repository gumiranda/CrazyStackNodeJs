import { fakeRequestEntity } from "@/slices/request/entities/RequestEntity.spec";
import { RequestEntity } from "@/slices/request/entities";
import {
  AddRequestRepository,
  LoadRequestRepository,
} from "@/slices/request/repositories/contracts";
import MockDate from "mockdate";
import { mock, MockProxy } from "jest-mock-extended";
import {
  AccessDeniedError,
  ConflictError,
  InvalidParamError,
  SlotTakenError,
} from "@/application/errors";
import { LoadClientRepository } from "@/slices/client/repositories";
import { LoadOwnerRepository } from "@/slices/owner/repositories";
import { LoadServiceRepository } from "@/slices/service/repositories";
import { LoadUserRepository } from "@/slices/user/repositories";
import { AddRequest, addRequest } from "./AddRequest";

const owner = { userId: "ownerUserId", role: "owner" };
const client = { userId: fakeRequestEntity.clientUserId, role: "client" };

describe("addRequest", () => {
  let testInstance: AddRequest;
  let addRequestRepository: MockProxy<AddRequestRepository & LoadRequestRepository>;
  let ownerRepository: MockProxy<LoadOwnerRepository>;
  let userRepository: MockProxy<LoadUserRepository>;
  let clientRepository: MockProxy<LoadClientRepository>;
  let serviceRepository: MockProxy<LoadServiceRepository>;
  let validateAvailableTimes: jest.Mock;
  beforeAll(async () => {
    MockDate.set(new Date());
  });
  beforeEach(() => {
    addRequestRepository = mock();
    addRequestRepository.addRequest.mockResolvedValue(fakeRequestEntity);
    ownerRepository = mock();
    ownerRepository.loadOwner.mockResolvedValue({
      _id: "ownerId",
      name: "Salon",
      createdById: owner.userId,
    } as any);
    userRepository = mock();
    userRepository.loadUser.mockResolvedValue({
      _id: fakeRequestEntity.professionalId,
      name: "Professional",
      role: "professional",
      ownerId: "ownerId",
    } as any);
    clientRepository = mock();
    clientRepository.loadClient.mockResolvedValue({
      userId: fakeRequestEntity.clientUserId,
      name: "Client",
    } as any);
    serviceRepository = mock();
    serviceRepository.loadService.mockImplementation(
      async ({ fields }: any) =>
        ({
          _id: fields._id,
          name: `Service ${fields._id}`,
          duration: 60,
          createdById: owner.userId,
        }) as any
    );
    validateAvailableTimes = jest.fn().mockResolvedValue(true);
    testInstance = addRequest(
      addRequestRepository,
      ownerRepository,
      userRepository,
      clientRepository,
      serviceRepository,
      validateAvailableTimes
    );
  });
  afterAll(async () => {
    MockDate.reset();
  });
  it("should send the request of the client to the owner", async () => {
    await testInstance({ ...fakeRequestEntity, createdForId: "anyone" }, client);
    const { initDate, endDate, serviceId } = fakeRequestEntity;
    expect(addRequestRepository.addRequest).toHaveBeenCalledWith(
      new RequestEntity({
        ...fakeRequestEntity,
        ownerId: "ownerId",
        serviceIds: [serviceId],
        initDate: new Date(initDate).toISOString(),
        endDate: new Date(endDate).toISOString(),
        duration: expect.any(Number) as any,
        pendingKey: expect.stringMatching(/^[0-9a-f]{64}$/),
        // From the records: the body could show any name to the other side
        serviceName: `Service ${serviceId}`,
        professionalName: "Professional",
        clientName: "Client",
        ownerName: "Salon",
        createdForId: owner.userId,
        order: undefined,
        fidelity: undefined,
      })
    );
    expect(addRequestRepository.addRequest).toHaveBeenCalledTimes(1);
  });
  it("should send the request of the salon to the client", async () => {
    await testInstance({ ...fakeRequestEntity, createdForId: "anyone" }, owner);
    const [request] = addRequestRepository.addRequest.mock.calls[0];
    expect(request.createdForId).toBe(fakeRequestEntity.clientUserId);
  });
  it("should return a new request created when addRequestRepository insert it", async () => {
    const request = await testInstance(fakeRequestEntity, client);
    expect(request).toEqual(fakeRequestEntity);
  });
  it("should return null a new request created when addRequestRepository insert it", async () => {
    addRequestRepository.addRequest.mockResolvedValue(null);
    const request = await testInstance(fakeRequestEntity, client);
    expect(request).toBeNull();
  });
  it("should rethrow if addRequest of AddRequestRepository throws", async () => {
    addRequestRepository.addRequest.mockRejectedValueOnce(new Error("any_error"));
    await expect(testInstance(fakeRequestEntity, client)).rejects.toThrow("any_error");
  });
  it("should refuse a request in the name of someone else", async () => {
    await expect(
      testInstance(fakeRequestEntity, { userId: "outsider", role: "client" })
    ).rejects.toThrow(AccessDeniedError);
    expect(addRequestRepository.addRequest).not.toHaveBeenCalled();
  });
  it("should refuse an owner that does not exist", async () => {
    ownerRepository.loadOwner.mockResolvedValue(null);
    await expect(testInstance(fakeRequestEntity, client)).rejects.toThrow(
      new InvalidParamError("ownerId")
    );
  });
  it("should refuse a professional of another salon", async () => {
    userRepository.loadUser.mockResolvedValue({
      _id: "any",
      role: "professional",
      ownerId: "otherOwnerId",
    } as any);
    await expect(testInstance(fakeRequestEntity, client)).rejects.toThrow(
      new InvalidParamError("professionalId")
    );
  });
  it("should refuse the client record of another user", async () => {
    clientRepository.loadClient.mockResolvedValue({ userId: "other" } as any);
    await expect(testInstance(fakeRequestEntity, client)).rejects.toThrow(
      new InvalidParamError("clientId")
    );
  });
  it("should refuse a time that cannot be booked, before asking the salon", async () => {
    validateAvailableTimes.mockResolvedValue(false);
    await expect(testInstance(fakeRequestEntity, client)).rejects.toThrow(SlotTakenError);
    expect(addRequestRepository.addRequest).not.toHaveBeenCalled();
  });
  it("should check and store all the services of the booking", async () => {
    await testInstance(
      { ...fakeRequestEntity, serviceId: "a", serviceIds: ["a", "b"] },
      client
    );
    expect(validateAvailableTimes).toHaveBeenCalledWith(
      expect.objectContaining({ serviceId: "a", serviceIds: ["a", "b"] })
    );
    const [request] = addRequestRepository.addRequest.mock.calls[0];
    expect(request).toMatchObject({
      serviceId: "a",
      serviceIds: ["a", "b"],
      serviceName: "Service a + Service b",
    });
  });
  it.each([
    ["does not exist", null],
    ["has no duration", { _id: "x", createdById: owner.userId }],
    ["is of another salon", { _id: "x", duration: 60, createdById: "out" }],
  ])("should refuse a service that %s", async (_, service) => {
    serviceRepository.loadService.mockImplementation(async () => service as any);
    const professional = await userRepository.loadUser({ fields: {}, options: {} });
    userRepository.loadUser.mockImplementation(async ({ fields }: any) =>
      fields._id === "out" ? null : professional
    );
    await expect(testInstance(fakeRequestEntity, client)).rejects.toThrow(
      new InvalidParamError("serviceId")
    );
  });
  it("should refuse a service that the professional does not do", async () => {
    userRepository.loadUser.mockResolvedValue({
      _id: fakeRequestEntity.professionalId,
      role: "professional",
      ownerId: "ownerId",
      serviceIds: ["other"],
    } as any);
    await expect(testInstance(fakeRequestEntity, client)).rejects.toThrow(
      new InvalidParamError("serviceId")
    );
  });
  it("should answer a repeated request with the one that is waiting", async () => {
    addRequestRepository.addRequest.mockRejectedValue(new ConflictError());
    addRequestRepository.loadRequest.mockResolvedValue(fakeRequestEntity);
    await expect(testInstance(fakeRequestEntity, client)).resolves.toEqual(
      fakeRequestEntity
    );
    const [{ fields }] = addRequestRepository.loadRequest.mock.calls[0];
    expect(fields).toEqual({ pendingKey: expect.any(String), status: 0 });
  });
  it("should tell the conflict when the repeated request was just answered", async () => {
    addRequestRepository.addRequest.mockRejectedValue(new ConflictError());
    addRequestRepository.loadRequest.mockResolvedValue(null);
    await expect(testInstance(fakeRequestEntity, client)).rejects.toThrow(ConflictError);
  });
});
