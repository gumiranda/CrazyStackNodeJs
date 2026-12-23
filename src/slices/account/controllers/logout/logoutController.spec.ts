import { ok, badRequest, Validation } from "@/application/helpers";
import { hashToken } from "@/application/helpers/utils/generateToken";
import { mock, MockProxy } from "jest-mock-extended";
import { LogoutController } from "./logoutController";

describe("LogoutController", () => {
  let validation: MockProxy<Validation>;
  let deleteAccount: jest.Mock;
  let testInstance: LogoutController;
  const request = { userId: "userId", headers: { refreshtoken: "token" }, query: {} };
  beforeEach(() => {
    validation = mock();
    validation.validate.mockReturnValue([]);
    deleteAccount = jest.fn().mockResolvedValue(true);
    testInstance = new LogoutController(validation, deleteAccount);
  });
  test("should close only the session of the token", async () => {
    await expect(testInstance.execute(request)).resolves.toEqual(ok({ closed: true }));
    expect(deleteAccount).toHaveBeenCalledWith({
      fields: { createdById: "userId", refreshToken: hashToken("token") },
      options: {},
    });
  });
  test("should close all the sessions of the user when asked", async () => {
    await testInstance.execute({ ...request, query: { everywhere: true } });
    expect(deleteAccount).toHaveBeenCalledWith({
      fields: { createdById: "userId" },
      options: {},
    });
  });
  test("should tell that the session was already closed", async () => {
    deleteAccount.mockResolvedValue(false);
    await expect(testInstance.execute(request)).resolves.toEqual(ok({ closed: false }));
  });
  test("should refuse an invalid query", async () => {
    const errors = [new Error("any")];
    validation.validate.mockReturnValue(errors);
    await expect(testInstance.execute(request)).resolves.toEqual(badRequest(errors));
    expect(deleteAccount).not.toHaveBeenCalled();
  });
});
