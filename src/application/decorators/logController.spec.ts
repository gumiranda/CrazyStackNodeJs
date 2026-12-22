import { mock, MockProxy } from "jest-mock-extended";
import { LogRepository, Controller } from "@/application/infra/contracts";
import { LogController } from "./logController";
import { fakeUserEntity } from "@/slices/user/entities/UserEntity.spec";
import { HttpRequest, ok, serverError } from "@/application/helpers/http";
import {
  AccessDeniedError,
  ConflictError,
  InvalidParamError,
} from "@/application/errors";

describe("logController", () => {
  let testInstance: LogController;
  let logRepository: MockProxy<LogRepository>;
  let controller: MockProxy<Controller>;
  let fakeRequest: HttpRequest;
  beforeAll(() => {
    logRepository = mock();
    controller = mock();
    controller.execute.mockResolvedValue(ok(fakeUserEntity));
    controller.handle.mockResolvedValue(ok(fakeUserEntity));
    logRepository.logError.mockResolvedValue();
    fakeRequest = { body: fakeUserEntity };
  });
  beforeEach(() => {
    testInstance = new LogController("user", controller, logRepository);
  });
  test("should call controller execute with correct params", async () => {
    await testInstance.handle(fakeRequest);
    expect(controller.execute).toHaveBeenCalledWith(fakeRequest);
    expect(controller.execute).toHaveBeenCalledTimes(1);
  });
  test("should call logRepository if i got server error", async () => {
    controller.execute.mockResolvedValueOnce(serverError(new Error("any_error")));
    await testInstance.handle(fakeRequest);
    expect(logRepository.logError).toHaveBeenCalledWith(
      "user",
      serverError(new Error("any_error")).data
    );
    expect(logRepository.logError).toHaveBeenCalledTimes(1);
  });
  test("should answer a generic error and log the cause if the controller throws", async () => {
    const error = new Error("connect ECONNREFUSED mongodb://user:pass@host");
    controller.execute.mockRejectedValueOnce(error);
    const response = await testInstance.handle(fakeRequest);
    expect(response.statusCode).toBe(500);
    expect(response.data.message).toBe("Internal Server Error");
    expect(JSON.stringify(response.data)).not.toContain("ECONNREFUSED");
    expect(logRepository.logError.mock.calls[0][1].stack).toBe(error.stack);
  });
  test("should keep the meaning of the domain errors, without logging them", async () => {
    const errors: Array<[Error, number]> = [
      [new InvalidParamError("any"), 400],
      [new AccessDeniedError(), 403],
      [new ConflictError(), 409],
    ];
    for (const [error, statusCode] of errors) {
      controller.execute.mockRejectedValueOnce(error);
      expect(await testInstance.handle(fakeRequest)).toMatchObject({ statusCode });
    }
    expect(logRepository.logError).not.toHaveBeenCalled();
  });
  test("should answer the client even if the log cannot be stored", async () => {
    jest.spyOn(console, "error").mockImplementationOnce(() => undefined);
    controller.execute.mockRejectedValueOnce(new Error("any_error"));
    logRepository.logError.mockRejectedValueOnce(new Error("no database"));
    expect(await testInstance.handle(fakeRequest)).toMatchObject({ statusCode: 500 });
  });
});
