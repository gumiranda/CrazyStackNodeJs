import { fakeUserEntity } from "@/slices/user/entities/UserEntity.spec";
import { DeleteAccountRepository } from "@/slices/account/repositories";
import { LoadRequestRepository } from "@/slices/request/repositories";
import { DeleteUserRepository, LoadUserRepository } from "@/slices/user/repositories";
import MockDate from "mockdate";

import { mock, MockProxy } from "jest-mock-extended";
import { deleteUser } from "./DeleteUser";
import { Query } from "@/application/types";

describe("deleteUser", () => {
  let testInstance: any;
  let fakeQuery: Query;
  let deleteUserRepository: MockProxy<DeleteUserRepository & LoadUserRepository>;
  let accountRepository: MockProxy<DeleteAccountRepository>;
  let requestRepository: MockProxy<LoadRequestRepository>;
  beforeAll(async () => {
    MockDate.set(new Date());
    deleteUserRepository = mock();
    fakeQuery = { fields: { name: "123" }, options: {} };
    deleteUserRepository.deleteUser.mockResolvedValue(fakeUserEntity);
  });
  beforeEach(() => {
    accountRepository = mock();
    requestRepository = mock();
    requestRepository.loadRequest.mockResolvedValue(null);
    deleteUserRepository.loadUser.mockResolvedValue({ ...fakeUserEntity, _id: "id" });
    testInstance = deleteUser(deleteUserRepository, accountRepository, requestRepository);
  });
  afterAll(async () => {
    MockDate.reset();
  });
  it("should call deleteUser of DeleteUserRepository with correct values", async () => {
    await testInstance(fakeQuery);
    expect(deleteUserRepository.deleteUser).toHaveBeenCalledWith(fakeQuery);
    expect(deleteUserRepository.deleteUser).toHaveBeenCalledTimes(1);
  });
  it("should return a new user deleted when deleteUserRepository delete it", async () => {
    const user = await testInstance(fakeQuery);
    expect(user).toEqual(fakeUserEntity);
  });
  it("should return null a new user deleted when deleteUserRepository delete it", async () => {
    deleteUserRepository.deleteUser.mockResolvedValue(null);
    const user = await testInstance(fakeUserEntity);
    expect(user).toBeNull();
  });
  it("should rethrow if deleteUser of DeleteUserRepository throws", async () => {
    deleteUserRepository.deleteUser.mockRejectedValueOnce(new Error("any_error"));
    await expect(testInstance(fakeQuery)).rejects.toThrowError("any_error");
  });
  it("should close the sessions of the user", async () => {
    await testInstance(fakeQuery);
    expect(accountRepository.deleteAccount).toHaveBeenCalledWith({
      fields: { createdById: "id" },
      options: {},
    });
  });
  it("should not touch the sessions when the user is not found", async () => {
    deleteUserRepository.loadUser.mockResolvedValue(null);
    await testInstance(fakeQuery);
    expect(accountRepository.deleteAccount).not.toHaveBeenCalled();
  });
  it.each(["professionalId", "clientUserId"])(
    "should keep who has a booking as %s",
    async (field) => {
      requestRepository.loadRequest.mockImplementation(async ({ fields }: any) =>
        fields[field] === "id" ? ({ _id: "request" } as any) : null
      );
      deleteUserRepository.deleteUser.mockClear();
      await expect(testInstance(fakeQuery)).rejects.toThrow("Usuário possui agendamentos");
      expect(accountRepository.deleteAccount).not.toHaveBeenCalled();
      expect(deleteUserRepository.deleteUser).not.toHaveBeenCalled();
    }
  );
});
