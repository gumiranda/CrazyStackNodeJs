import MockDate from "mockdate";
import { badRequest, ok, Validation } from "@/application/helpers";
import { MockProxy, mock } from "jest-mock-extended";
import { UpdateRouteDriverController } from "./updateRouteDriverController";
import { fakeRouteDriverEntity } from "@/slices/routeDriver/entities/RouteDriverEntity.spec";
import { Controller } from "@/application/infra/contracts";
import { MissingParamError } from "@/application/errors";
import { fakeUserEntity } from "@/slices/user/entities/UserEntity.spec";
import { fakeMapRouteEntity } from "@/slices/mapRoute/entities/MapRouteEntity.spec";

describe("UpdateRouteDriverController", () => {
  let testInstance: UpdateRouteDriverController;
  let updateRouteDriver: jest.Mock;
  let loadMapRoute: jest.Mock;
  let publishMessage: jest.Mock;
  let validationQuery: MockProxy<Validation>;
  let validationBody: MockProxy<Validation>;
  beforeAll(async () => {
    MockDate.set(new Date());
    updateRouteDriver = jest.fn();
    loadMapRoute = jest.fn();
    publishMessage = jest.fn();
    updateRouteDriver.mockResolvedValue({
      ...fakeRouteDriverEntity,
      createdById: fakeUserEntity?._id,
    });
    loadMapRoute.mockResolvedValue(fakeMapRouteEntity);
    validationQuery = mock();
    validationQuery.validate.mockResolvedValue([] as never);
    validationBody = mock();
    validationBody.validate.mockResolvedValue([] as never);
  });
  afterAll(() => {
    MockDate.reset();
  });
  beforeEach(() => {
    testInstance = new UpdateRouteDriverController(
      validationQuery,
      validationBody,
      updateRouteDriver,
      loadMapRoute,
      publishMessage
    );
  });
  it("should extends class Controller", async () => {
    expect(testInstance).toBeInstanceOf(Controller);
  });
  test("should call validationQuery with correct params", async () => {
    await testInstance.execute({ query: fakeRouteDriverEntity });
    expect(validationQuery.validate).toHaveBeenCalledWith(fakeRouteDriverEntity);
    expect(validationQuery.validate).toHaveBeenCalledTimes(1);
  });
  test("should call validationBody with correct params", async () => {
    await testInstance.execute({ body: fakeRouteDriverEntity });
    expect(validationBody.validate).toHaveBeenCalledWith(fakeRouteDriverEntity);
    expect(validationBody.validate).toHaveBeenCalledTimes(1);
  });
  test("should call updateRouteDriver with correct params", async () => {
    const result = await testInstance.execute({
      body: fakeRouteDriverEntity,
      query: fakeRouteDriverEntity,
      userId: fakeUserEntity?._id,
    });
    expect(result).toEqual(
      ok({
        countRouteDriver: undefined,
        routeDriver: undefined,
        routeDriverOutput: {
          ...fakeRouteDriverEntity,
          createdById: fakeUserEntity?._id,
        },
      })
    );
    expect(updateRouteDriver).toHaveBeenCalledWith(
      {
        fields: {
          ...fakeRouteDriverEntity,
          createdById: fakeUserEntity?._id,
        },
        options: {},
      },
      fakeRouteDriverEntity
    );
    expect(updateRouteDriver).toHaveBeenCalledTimes(1);
  });
  describe("when the driver moves", () => {
    const end = { lat: -5.8, lng: -35.2 };
    const directions = JSON.stringify({
      routes: [
        {
          legs: [{ steps: [{ end_location: { lat: 1, lng: 1 } }, { end_location: end }] }],
        },
      ],
    });
    const driver = { _id: "driver", routeId: "route", status: "started" };
    const move = (query: any) =>
      testInstance.execute({ body: {}, query, userId: fakeUserEntity?._id });
    beforeEach(() => {
      publishMessage.mockReset();
      loadMapRoute.mockResolvedValueOnce({ directions });
      updateRouteDriver.mockResolvedValueOnce({
        routeDriver: driver,
        countRouteDriver: 1,
      });
    });
    test("should finish the route at its last point", async () => {
      await move(end);
      expect(publishMessage).toHaveBeenCalledTimes(1);
      const [{ topic, message }] = publishMessage.mock.calls[0];
      expect(topic).toBe("routeDriverFinished");
      expect(JSON.parse(message)).toEqual({
        routeDriverId: "driver",
        routeId: "route",
        newStatus: "finished",
        currentStatus: "started",
        userId: fakeUserEntity?._id,
      });
    });
    test("should not finish the route anywhere else", async () => {
      await move({ lat: 1, lng: 1 });
      expect(publishMessage).not.toHaveBeenCalled();
    });
    test("should wait for the message: its failure is an error of the request", async () => {
      publishMessage.mockRejectedValueOnce(new Error("not stored"));
      await expect(move(end)).rejects.toThrow("not stored");
    });
  });
  test("should accept a route that does not exist anymore", async () => {
    loadMapRoute.mockResolvedValueOnce(null);
    const { statusCode } = await testInstance.execute({ body: {}, query: {} });
    expect(statusCode).toBe(200);
  });
  test("should throws if updateRouteDriver throw", async () => {
    updateRouteDriver.mockRejectedValueOnce(new Error("error"));
    const result = testInstance.execute({
      body: fakeRouteDriverEntity,
      userId: fakeUserEntity?._id,
    });
    await expect(result).rejects.toThrow(new Error("error"));
  });
  test("should return bad request if i dont pass any required field in body", async () => {
    validationBody.validate.mockReturnValueOnce([new MissingParamError("name")]);
    const httpResponse = await testInstance.execute({ body: fakeRouteDriverEntity });
    expect(httpResponse).toEqual(badRequest([new MissingParamError("name")]));
  });
  test("should return bad request if i dont pass any required field in query", async () => {
    validationQuery.validate.mockReturnValueOnce([new MissingParamError("name")]);
    const httpResponse = await testInstance.execute({ query: fakeRouteDriverEntity });
    expect(httpResponse).toEqual(badRequest([new MissingParamError("name")]));
  });
});
