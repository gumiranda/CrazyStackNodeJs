import MockDate from "mockdate";
import { badRequest, ok, Validation } from "@/application/helpers";
import { MockProxy, mock } from "jest-mock-extended";
import { UpdateUserController } from "./updateUserController";
import { fakeUserEntity as userEntity } from "@/slices/user/entities/UserEntity.spec";
import { Controller } from "@/application/infra/contracts";
import { MissingParamError } from "@/application/errors";
import { addDays } from "date-fns";
const fakeUserEntity = {
  ...userEntity,
  payDay: addDays(new Date(), 30),
};
describe("UpdateUserController", () => {
  let testInstance: UpdateUserController;
  let updateUser: jest.Mock;
  let validationQuery: MockProxy<Validation>;
  let validationBody: MockProxy<Validation>;
  beforeAll(async () => {
    MockDate.set(new Date());
    MockDate.set(addDays(new Date(), 30));
    updateUser = jest.fn();
    updateUser.mockResolvedValue({
      ...fakeUserEntity,
      createdById: fakeUserEntity?._id,
    });
    validationQuery = mock();
    validationQuery.validate.mockResolvedValue([] as never);
    validationBody = mock();
    validationBody.validate.mockResolvedValue([] as never);
  });
  afterAll(() => {
    MockDate.reset();
  });
  beforeEach(() => {
    testInstance = new UpdateUserController(validationQuery, validationBody, updateUser);
  });
  it("should extends class Controller", async () => {
    expect(testInstance).toBeInstanceOf(Controller);
  });
  test("should call validationQuery with correct params", async () => {
    await testInstance.execute({ query: fakeUserEntity });
    expect(validationQuery.validate).toHaveBeenCalledWith(fakeUserEntity);
    expect(validationQuery.validate).toHaveBeenCalledTimes(1);
  });
  test("should call validationBody with correct params", async () => {
    await testInstance.execute({ body: fakeUserEntity });
    expect(validationBody.validate).toHaveBeenCalledWith(fakeUserEntity);
    expect(validationBody.validate).toHaveBeenCalledTimes(1);
  });
  const execute = (query: any, userLogged: any = { role: "owner" }) =>
    testInstance.execute({
      query,
      body: { name: "new", password: "x", payDay: "2099-01-01" },
      userId: "ownerUserId",
      userLogged,
    });
  test("should update someone created by the logged user, only once", async () => {
    const result = await execute({ _id: "professionalId" });
    expect(result.statusCode).toBe(200);
    expect(updateUser.mock.calls).toEqual([
      [
        { fields: { _id: "professionalId", createdById: "ownerUserId" }, options: {} },
        { name: "new" },
      ],
    ]);
  });
  test("should never write in the own profile what was sent for someone else", async () => {
    updateUser.mockResolvedValueOnce(null);
    await expect(execute({ _id: "professionalId" })).resolves.toEqual(ok(null));
    expect(updateUser).toHaveBeenCalledTimes(1);
  });
  test("should update the own profile even if someone else created it", async () => {
    updateUser.mockResolvedValueOnce(null);
    await execute({ _id: "ownerUserId" });
    expect(updateUser).toHaveBeenLastCalledWith(
      { fields: { _id: "ownerUserId" }, options: {} },
      { name: "new" }
    );
  });
  test("should let an admin update anyone", async () => {
    await execute({ _id: "anyone" }, { role: "admin" });
    expect(updateUser).toHaveBeenCalledWith(
      { fields: { _id: "anyone" }, options: {} },
      { name: "new" }
    );
  });
  test("should throws if updateUser throw", async () => {
    updateUser.mockRejectedValueOnce(new Error("error"));
    const result = testInstance.execute({
      body: fakeUserEntity,
      userId: fakeUserEntity?._id,
    });
    await expect(result).rejects.toThrow(new Error("error"));
  });
  test("should return bad request if i dont pass any required field in body", async () => {
    validationBody.validate.mockReturnValueOnce([new MissingParamError("name")]);
    const httpResponse = await testInstance.execute({ body: fakeUserEntity });
    expect(httpResponse).toEqual(badRequest([new MissingParamError("name")]));
  });
  test("should return bad request if i dont pass any required field in query", async () => {
    validationQuery.validate.mockReturnValueOnce([new MissingParamError("name")]);
    const httpResponse = await testInstance.execute({ query: fakeUserEntity });
    expect(httpResponse).toEqual(badRequest([new MissingParamError("name")]));
  });
});
