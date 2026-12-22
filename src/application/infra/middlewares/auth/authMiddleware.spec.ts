import { fakeUserEntity } from "@/slices/user/entities/UserEntity.spec";
import MockDate from "mockdate";
import { Middleware } from "@/application/infra/contracts";
import { AuthMiddleware } from "./authMiddleware";
import { forbidden, serverError, ok, unauthorized } from "@/application/helpers";
import { AccessDeniedError } from "@/application/errors";
jest.mock("jsonwebtoken", () => ({
  async sign(): Promise<string> {
    return new Promise((resolve) => resolve("any_token"));
  },
  async verify(): Promise<any> {
    return { _id: "123", role: "admin" };
  },
}));
export const mockFakeRequestHeader = (): any => ({
  headers: { authorization: "Bearer any_token" },
});

describe("auth middleware", () => {
  let testInstance: Middleware;
  let loadUser: jest.Mock;
  beforeAll(async () => {
    MockDate.set(new Date());
    loadUser = jest.fn();
    loadUser.mockResolvedValue(fakeUserEntity);
  });
  beforeEach(async () => {
    testInstance = new AuthMiddleware(loadUser, ["client"]);
  });
  afterAll(async () => {
    MockDate.reset();
  });
  test("should return 200 IF returns an user logged correctly", async () => {
    const httpResponse = await testInstance.handle(mockFakeRequestHeader());
    expect(httpResponse).toEqual(
      ok({ userId: "123", userLogged: fakeUserEntity, daysToNextPayment: 29 })
    );
  });
  test("should trust the role of the stored user, not the one of the token", async () => {
    // The token says admin, the database says client
    testInstance = new AuthMiddleware(loadUser, ["admin"]);
    const httpResponse = await testInstance.handle(mockFakeRequestHeader());
    expect(httpResponse).toEqual(forbidden(new AccessDeniedError()));
    expect(loadUser).toHaveBeenCalledWith({
      fields: { _id: "123" },
      options: { projection: { password: 0 } },
    });
  });
  test("should return 403 if the user of the token does not exist anymore", async () => {
    loadUser.mockResolvedValueOnce(null);
    const httpResponse = await testInstance.handle(mockFakeRequestHeader());
    expect(httpResponse).toEqual(forbidden(new AccessDeniedError()));
  });
  test("should block an overdue owner, except where they can pay", async () => {
    const overdue = {
      ...fakeUserEntity,
      role: "owner",
      payDay: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString(),
    };
    loadUser.mockResolvedValueOnce(overdue).mockResolvedValueOnce(overdue);
    const blocked = await new AuthMiddleware(loadUser, ["owner"]).handle(
      mockFakeRequestHeader()
    );
    const paying = await new AuthMiddleware(loadUser, ["owner"], true).handle(
      mockFakeRequestHeader()
    );
    expect([blocked.statusCode, paying.statusCode]).toEqual([403, 200]);
  });
  test("should return 401 IF returns null in verify token", async () => {
    jest.spyOn(testInstance, "verifyToken" as never).mockResolvedValueOnce(null as never);
    const httpResponse = await testInstance.handle(mockFakeRequestHeader());
    expect(httpResponse).toEqual(unauthorized());
  });
  test("should return 403 if no authorization exists in headers", async () => {
    const httpResponse = await testInstance.handle({});
    expect(httpResponse).toEqual(forbidden(new AccessDeniedError()));
  });
  test("should return 500 if loadUser throws", async () => {
    loadUser.mockRejectedValueOnce(new Error("loadUser_error"));
    const httpResponse = await testInstance.handle(mockFakeRequestHeader());
    expect(httpResponse).toEqual(serverError(new Error("loadUser_error")));
  });
});
