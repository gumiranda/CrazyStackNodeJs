import { fakeRequestEntity } from "@/slices/request/entities/RequestEntity.spec";
import { RequestEntity } from "@/slices/request/entities";
import { AddRequestRepository } from "@/slices/request/repositories/contracts";
import MockDate from "mockdate";
import { mock, MockProxy } from "jest-mock-extended";
import { AccessDeniedError, InvalidParamError } from "@/application/errors";
import { LoadClientRepository } from "@/slices/client/repositories";
import { LoadOwnerRepository } from "@/slices/owner/repositories";
import { LoadUserRepository } from "@/slices/user/repositories";
import { AddRequest, addRequest } from "./AddRequest";

const owner = { userId: "ownerUserId", role: "owner" };
const client = { userId: fakeRequestEntity.clientUserId, role: "client" };

describe("addRequest", () => {
  let testInstance: AddRequest;
  let addRequestRepository: MockProxy<AddRequestRepository>;
  let ownerRepository: MockProxy<LoadOwnerRepository>;
  let userRepository: MockProxy<LoadUserRepository>;
  let clientRepository: MockProxy<LoadClientRepository>;
  beforeAll(async () => {
    MockDate.set(new Date());
  });
  beforeEach(() => {
    addRequestRepository = mock();
    addRequestRepository.addRequest.mockResolvedValue(fakeRequestEntity);
    ownerRepository = mock();
    ownerRepository.loadOwner.mockResolvedValue({
      _id: "ownerId",
      createdById: owner.userId,
    } as any);
    userRepository = mock();
    userRepository.loadUser.mockResolvedValue({
      _id: fakeRequestEntity.professionalId,
      role: "professional",
      ownerId: "ownerId",
    } as any);
    clientRepository = mock();
    clientRepository.loadClient.mockResolvedValue({
      userId: fakeRequestEntity.clientUserId,
    } as any);
    testInstance = addRequest(
      addRequestRepository,
      ownerRepository,
      userRepository,
      clientRepository
    );
  });
  afterAll(async () => {
    MockDate.reset();
  });
  it("should send the request of the client to the owner", async () => {
    await testInstance({ ...fakeRequestEntity, createdForId: "anyone" }, client);
    expect(addRequestRepository.addRequest).toHaveBeenCalledWith(
      new RequestEntity({
        ...fakeRequestEntity,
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
});
