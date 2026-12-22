import { badRequest, ok, Validation } from "@/application/helpers";
import { MockProxy, mock } from "jest-mock-extended";
import { DeleteAppointmentController } from "./deleteAppointmentController";
import { fakeAppointmentEntity } from "@/slices/appointment/entities/AppointmentEntity.spec";
import { Controller } from "@/application/infra/contracts";
import { MissingParamError } from "@/application/errors";
import { fakeUserEntity } from "@/slices/user/entities/UserEntity.spec";
import { IUpdateRequestById } from "@/slices/request/useCases";
import { fakeRequestEntity } from "@/slices/request/entities/RequestEntity.spec";

describe("DeleteAppointmentController", () => {
  let testInstance: DeleteAppointmentController;
  let validation: MockProxy<Validation>;
  let updateRequest: MockProxy<IUpdateRequestById>;
  const fakeQuery = { requestId: fakeAppointmentEntity.requestId };
  const fakeHttpRequest = {
    query: fakeQuery,
    userId: fakeUserEntity?._id,
    userLogged: fakeUserEntity,
  };
  beforeAll(async () => {
    updateRequest = mock();
    updateRequest.cancelRequestById.mockResolvedValue({ ...fakeRequestEntity, status: 3 });
    validation = mock();
    validation.validate.mockResolvedValue([] as never);
  });
  beforeEach(() => {
    testInstance = new DeleteAppointmentController(validation, updateRequest);
  });
  it("should extends class Controller", async () => {
    expect(testInstance).toBeInstanceOf(Controller);
  });
  test("should call validation with correct params", async () => {
    await testInstance.execute({ query: fakeQuery });
    expect(validation.validate).toHaveBeenCalledWith(fakeQuery);
    expect(validation.validate).toHaveBeenCalledTimes(1);
  });
  test("should cancel through the request, as the logged user", async () => {
    const result = await testInstance.execute(fakeHttpRequest);
    expect(result).toEqual(ok(true));
    expect(updateRequest.cancelRequestById).toHaveBeenCalledWith(
      fakeAppointmentEntity.requestId,
      { userId: fakeUserEntity?._id, role: fakeUserEntity?.role }
    );
    expect(updateRequest.cancelRequestById).toHaveBeenCalledTimes(1);
  });
  test("should throws if cancelRequestById throw", async () => {
    updateRequest.cancelRequestById.mockRejectedValueOnce(new Error("error"));
    await expect(testInstance.execute(fakeHttpRequest)).rejects.toThrow(
      new Error("error")
    );
  });
  test("should return bad request if i dont pass any required field", async () => {
    validation.validate.mockReturnValueOnce([new MissingParamError("requestId")]);
    const httpResponse = await testInstance.execute({ query: {} });
    expect(httpResponse).toEqual(badRequest([new MissingParamError("requestId")]));
  });
});
