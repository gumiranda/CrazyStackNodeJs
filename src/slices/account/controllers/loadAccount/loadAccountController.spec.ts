import MockDate from "mockdate";
import {
  addDays,
  Authentication,
  ok,
  unauthorized,
  Validation,
} from "@/application/helpers";
import { hashToken } from "@/application/helpers/utils/generateToken";
import { MockProxy, mock } from "jest-mock-extended";
import { LoadAccountController } from "./loadAccountController";
import { fakeAccountEntity } from "@/slices/account/entities/AccountEntity.spec";
import { Controller } from "@/application/infra/contracts";

const inTime = (time: number) => new Date(Date.now() + time).toISOString();
const session = {
  ...fakeAccountEntity,
  _id: "sessionId",
  active: true,
  expiresAt: "2099-01-01T00:00:00.000Z",
};

describe("LoadAccountController", () => {
  let testInstanceParams: any;
  let testInstance: LoadAccountController;
  let loadAccount: jest.Mock;
  let addAccount: jest.Mock;
  let updateAccount: jest.Mock;
  let deleteAccount: jest.Mock;
  let authentication: MockProxy<Authentication>;
  let validation: MockProxy<Validation>;
  beforeAll(async () => {
    testInstanceParams = {
      query: fakeAccountEntity,
      userId: "fakeId",
      headers: { refreshtoken: "fakeRefreshToken" },
    };
    MockDate.set(new Date());
    loadAccount = jest.fn();
    loadAccount.mockResolvedValue(session);
    updateAccount = jest.fn();
    deleteAccount = jest.fn();
    addAccount = jest.fn();
    addAccount.mockResolvedValue(fakeAccountEntity);
    authentication = mock();
    validation = mock();
    authentication.authRefreshToken.mockResolvedValue({
      accessToken: "fakeAccessToken",
      refreshToken: "fakeRefreshToken",
    });
    validation.validate.mockResolvedValue([] as never);
  });
  afterAll(() => {
    MockDate.reset();
  });
  beforeEach(() => {
    testInstance = new LoadAccountController(
      validation,
      loadAccount,
      addAccount,
      authentication,
      updateAccount,
      deleteAccount
    );
  });
  it("should extends class Controller", async () => {
    expect(testInstance).toBeInstanceOf(Controller);
  });
  test("should call validation with correct params", async () => {
    await testInstance.execute(testInstanceParams);
    expect(validation.validate).toHaveBeenCalledWith(undefined);
    expect(validation.validate).toHaveBeenCalledTimes(1);
  });
  test("should call loadAccount with correct params", async () => {
    await testInstance.execute(testInstanceParams);
    expect(loadAccount).toHaveBeenCalledWith({
      fields: {
        createdById: testInstanceParams.userId,
        refreshToken: hashToken(testInstanceParams.headers.refreshtoken),
      },
      options: {},
    });
    expect(loadAccount).toHaveBeenCalledTimes(1);
  });
  test("should call authRefreshToken of authentication with correct params", async () => {
    await testInstance.execute(testInstanceParams);
    expect(authentication.authRefreshToken).toHaveBeenCalledWith(
      testInstanceParams.userId
    );
    expect(authentication.authRefreshToken).toHaveBeenCalledTimes(1);
  });
  test("should call addAccount with correct params", async () => {
    await testInstance.execute(testInstanceParams);
    expect(addAccount).toHaveBeenCalledWith({
      createdById: testInstanceParams.userId,
      name: fakeAccountEntity?.name,
      refreshToken: hashToken("fakeRefreshToken"),
      active: true,
      expiresAt: addDays(new Date(), 30),
    });
    expect(addAccount).toHaveBeenCalledTimes(1);
  });
  test("should return success if authentication loadAccount succeeds", async () => {
    const httpResponse = await testInstance.execute(testInstanceParams);
    expect(httpResponse).toEqual(
      ok({
        accessToken: "fakeAccessToken",
        refreshToken: "fakeRefreshToken",
      })
    );
  });
  test("should return unauthorized request if account does not exists", async () => {
    loadAccount.mockResolvedValueOnce(null);
    const httpResponse = await testInstance.execute(testInstanceParams);
    expect(httpResponse).toEqual(unauthorized());
  });
  test("should return unauthorized if token is null", async () => {
    authentication.authRefreshToken.mockResolvedValueOnce(null);
    const httpResponse = await testInstance.execute(testInstanceParams);
    expect(httpResponse).toEqual(unauthorized());
  });
  test("should give the place of the token to the new one, after a while", async () => {
    await testInstance.execute(testInstanceParams);
    expect(updateAccount).toHaveBeenCalledWith(
      { fields: { _id: "sessionId", active: true }, options: {} },
      { active: false, expiresAt: inTime(60 * 1000) }
    );
  });
  test("should accept a token renewed by another tab right now", async () => {
    loadAccount.mockResolvedValueOnce({ ...session, active: false, expiresAt: inTime(1) });
    const { statusCode } = await testInstance.execute(testInstanceParams);
    expect(statusCode).toBe(200);
    // The time that the old token still has does not start again
    expect(updateAccount).not.toHaveBeenCalled();
    expect(deleteAccount).not.toHaveBeenCalled();
  });
  test("should close every session when a replaced token comes back late", async () => {
    loadAccount.mockResolvedValueOnce({ ...session, active: false, expiresAt: inTime(0) });
    await expect(testInstance.execute(testInstanceParams)).resolves.toEqual(
      unauthorized()
    );
    expect(deleteAccount).toHaveBeenCalledWith({
      fields: { createdById: testInstanceParams.userId },
      options: {},
    });
    expect(addAccount).not.toHaveBeenCalled();
  });
  test("should only refuse a session that expired", async () => {
    for (const expiresAt of [inTime(0), undefined]) {
      loadAccount.mockResolvedValueOnce({ ...session, expiresAt });
      await expect(testInstance.execute(testInstanceParams)).resolves.toEqual(
        unauthorized()
      );
    }
    expect(deleteAccount).not.toHaveBeenCalled();
  });
});
