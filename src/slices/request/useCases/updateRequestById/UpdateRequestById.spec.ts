import { UpdateRequestById } from "./UpdateRequestById";
import { mock, MockProxy } from "jest-mock-extended";
import MockDate from "mockdate";
import { AccessDeniedError, ConflictError, InvalidParamError } from "@/application/errors";
import { AddOrderRepository } from "@/slices/order/repositories";
import {
  AddAppointmentRepository,
  LoadAppointmentRepository,
  UpdateAppointmentRepository,
} from "@/slices/appointment/repositories";
import {
  LoadServiceRepository,
  UpdateServiceRepository,
} from "@/slices/service/repositories";
import { AddRideRepository } from "@/slices/ride/repositories";
import { AddRecurrenceRepository } from "@/slices/recurrence/repositories";
import { AddFidelityRepository } from "@/slices/fidelity/repositories";
import { UpdateClientRepository } from "@/slices/client/repositories";
import { LoadOwnerRepository } from "@/slices/owner/repositories";
import { LoadUserRepository, UpdateUserRepository } from "@/slices/user/repositories";
import {
  LoadRequestRepository,
  UpdateRequestRepository,
} from "@/slices/request/repositories";
import { fakeRequestEntity } from "@/slices/request/entities/RequestEntity.spec";
import { fakeOrderEntity } from "@/slices/order/entities/OrderEntity.spec";
import { fakeServiceEntity } from "@/slices/service/entities/ServiceEntity.spec";
import { fakeRideEntity } from "@/slices/ride/entities/RideEntity.spec";
import { fakeRecurrenceEntity } from "@/slices/recurrence/entities/RecurrenceEntity.spec";
import { fakeFidelityEntity } from "@/slices/fidelity/entities/FidelityEntity.spec";
import { fakeClientEntity } from "@/slices/client/entities/ClientEntity.spec";
import { fakeAppointmentEntity } from "@/slices/appointment/entities/AppointmentEntity.spec";
import { fakeOwnerEntity } from "@/slices/owner/entities/OwnerEntity.spec";
import { fakeUserEntity } from "@/slices/user/entities/UserEntity.spec";
import { addDays, subMinutes } from "@/application/helpers/dateFns";

const id = fakeRequestEntity._id;
const owner = { userId: "ownerUserId", role: "owner" };
const professional = { userId: "fakeUser2Id", role: "professional" };
const client = { userId: "clientUserId", role: "client" };
const outsider = { userId: "outsiderId", role: "client" };
const admin = { userId: "adminId", role: "admin" };

describe("UpdateRequestById useCase", () => {
  let testInstance: UpdateRequestById;
  let mockRepo: MockProxy<UpdateRequestRepository & LoadRequestRepository>;
  let mockOrder: MockProxy<AddOrderRepository>;
  let mockAppointment: MockProxy<
    AddAppointmentRepository & LoadAppointmentRepository & UpdateAppointmentRepository
  >;
  let mockService: MockProxy<UpdateServiceRepository & LoadServiceRepository>;
  let mockRide: MockProxy<AddRideRepository>;
  let mockRecurrence: MockProxy<AddRecurrenceRepository>;
  let mockFidelity: MockProxy<AddFidelityRepository>;
  let mockClient: MockProxy<UpdateClientRepository>;
  let mockUser: MockProxy<UpdateUserRepository & LoadUserRepository>;
  let mockOwner: MockProxy<LoadOwnerRepository>;
  let validateAvailableTimes: jest.Mock;
  let transaction: jest.Mock;
  let past: any;
  let future: any;

  beforeAll(() => {
    MockDate.set(new Date());
    past = {
      ...fakeRequestEntity,
      clientUserId: client.userId,
      status: 1,
      initDate: subMinutes(new Date(), 4000).toISOString(),
    };
    future = {
      ...past,
      status: 0,
      initDate: addDays(new Date(), 2),
      endDate: addDays(new Date(), 3),
    };
  });
  afterAll(() => {
    MockDate.reset();
  });
  beforeEach(() => {
    mockRepo = mock();
    mockRepo.loadRequest.mockResolvedValue(past);
    mockRepo.updateRequest.mockImplementation(async (_query, data) => ({
      ...((await mockRepo.loadRequest.mock.results[0].value) as any),
      ...data,
    }));
    mockOrder = mock();
    mockOrder.addOrder.mockResolvedValue({ ...fakeOrderEntity });
    mockAppointment = mock();
    mockAppointment.addAppointment.mockResolvedValue({ ...fakeAppointmentEntity });
    mockAppointment.loadAppointment.mockResolvedValue({ ...fakeAppointmentEntity });
    mockAppointment.updateAppointment.mockResolvedValue({ ...fakeAppointmentEntity });
    mockService = mock();
    mockService.incrementAppointmentsTotal.mockResolvedValue({ ...fakeServiceEntity });
    mockService.loadService.mockImplementation(async ({ fields }: any) => ({
      ...fakeServiceEntity,
      _id: fields._id,
      name: `Service ${fields._id}`,
      duration: 60,
    }));
    mockRide = mock();
    mockRide.addRide.mockResolvedValue({ ...fakeRideEntity });
    mockRecurrence = mock();
    mockRecurrence.addRecurrence.mockResolvedValue({ ...fakeRecurrenceEntity });
    mockFidelity = mock();
    mockFidelity.addFidelity.mockResolvedValue({ ...fakeFidelityEntity });
    mockClient = mock();
    mockClient.incrementAppointmentsTotal.mockResolvedValue({ ...fakeClientEntity });
    mockUser = mock();
    mockUser.incrementAppointmentsTotal.mockResolvedValue({ ...fakeUserEntity });
    mockOwner = mock();
    mockOwner.loadOwner.mockResolvedValue({
      ...fakeOwnerEntity,
      _id: "ownerId",
      createdById: owner.userId,
    } as any);
    validateAvailableTimes = jest.fn().mockResolvedValue(true);
    transaction = jest.fn((work) => work());
    testInstance = new UpdateRequestById(
      mockRepo,
      mockOrder,
      mockAppointment,
      mockService,
      mockUser,
      mockRide,
      mockRecurrence,
      mockFidelity,
      mockClient,
      mockOwner,
      validateAvailableTimes,
      transaction as any
    );
  });
  const update = (data: any, requester: any = owner) =>
    testInstance.updateRequestById(id, data, requester);

  describe("who may change the request", () => {
    it("Should refuse someone who is not part of the request", async () => {
      for (const status of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) {
        await expect(update({ status }, outsider)).rejects.toThrow(AccessDeniedError);
        await expect(update({ status }, { ...outsider, role: "owner" })).rejects.toThrow(
          AccessDeniedError
        );
      }
      expect(mockRepo.updateRequest).not.toHaveBeenCalled();
    });
    it("Should answer the same when the request does not exist", async () => {
      mockRepo.loadRequest.mockResolvedValue(null);
      await expect(update({ status: 10 }, admin)).rejects.toThrow(AccessDeniedError);
      await expect(update(null, admin)).rejects.toThrow(AccessDeniedError);
    });
    it.each([
      ["owner", owner],
      ["professional", professional],
      ["admin", admin],
    ])("Should let the %s finish the service", async (_name, requester) => {
      await expect(update({ status: 10 }, requester)).resolves.toMatchObject({
        status: 10,
        updatedById: requester.userId,
        updatedByRole: requester.role,
      });
    });
    it("Should not let the client finish, nor cancel as the salon", async () => {
      await expect(update({ status: 10 }, client)).rejects.toThrow(AccessDeniedError);
      await expect(update({ status: 2 }, client)).rejects.toThrow(AccessDeniedError);
    });
    it("Should not let the salon rate or cancel as the client", async () => {
      await expect(update({ status: 9 }, owner)).rejects.toThrow(AccessDeniedError);
      await expect(update({ status: 3 }, professional)).rejects.toThrow(AccessDeniedError);
    });
    it("Should find the owner when the request holds the id of the owner's user", async () => {
      mockOwner.loadOwner.mockImplementation(async (query: any) =>
        query.fields.createdById
          ? ({ ...fakeOwnerEntity, createdById: owner.userId } as any)
          : null
      );
      await expect(update({ status: 10 })).resolves.toMatchObject({ status: 10 });
    });
  });

  describe("what an update may change", () => {
    it("Should call updateRequest over the status that was validated", async () => {
      await update({ status: 10 });
      expect(mockRepo.updateRequest).toHaveBeenCalledWith(
        { fields: { _id: id, status: 1 }, options: {} },
        {
          status: 10,
          updatedAt: new Date(),
          updatedById: owner.userId,
          updatedByRole: "owner",
        }
      );
      expect(mockRepo.updateRequest).toHaveBeenCalledTimes(1);
    });
    it("Should ignore who takes part in the request", async () => {
      await update({
        status: 10,
        _id: "other",
        ownerId: "other",
        clientId: "other",
        clientUserId: "other",
        createdById: "other",
        createdForId: "other",
        updatedById: "other",
        initDate: "2020-01-01",
        order: { totalValue: 10 },
      });
      const [, changes] = mockRepo.updateRequest.mock.calls[0];
      expect(changes).toEqual({
        status: 10,
        order: { totalValue: 10 },
        updatedAt: new Date(),
        updatedById: owner.userId,
        updatedByRole: "owner",
      });
    });
    it("Should not let the client set the order or the points", async () => {
      mockRepo.loadRequest.mockResolvedValue(future);
      await update(
        { status: 3, order: { totalValue: 0 }, fidelity: { points: 9 } },
        client
      );
      const [, changes] = mockRepo.updateRequest.mock.calls[0];
      expect(changes).not.toHaveProperty("order");
      expect(changes).not.toHaveProperty("fidelity");
    });
    it("Should refuse a professional of another salon", async () => {
      mockRepo.loadRequest.mockResolvedValue(future);
      mockUser.loadUser.mockResolvedValue({
        ...fakeUserEntity,
        _id: "other",
        role: "professional",
        ownerId: "otherOwnerId",
      } as any);
      await expect(update({ status: 1, professionalId: "other" })).rejects.toThrow(
        new InvalidParamError("professionalId")
      );
      expect(mockRepo.updateRequest).not.toHaveBeenCalled();
    });
    it("Should accept another professional of the same salon", async () => {
      mockRepo.loadRequest.mockResolvedValue(future);
      mockUser.loadUser.mockResolvedValue({
        ...fakeUserEntity,
        _id: "other",
        role: "professional",
        ownerId: "ownerId",
      } as any);
      await expect(update({ status: 1, professionalId: "other" })).resolves.toMatchObject({
        professionalId: "other",
      });
    });
  });

  describe("who answers", () => {
    const byClient = { createdById: "clientUserId" };
    it("Should not let the client confirm what they asked for", async () => {
      mockRepo.loadRequest.mockResolvedValue({ ...future, ...byClient });
      await expect(update({ status: 1 }, client)).rejects.toThrow(AccessDeniedError);
      expect(mockRepo.updateRequest).not.toHaveBeenCalled();
      await expect(update({ status: 1 }, owner)).resolves.toMatchObject({ status: 1 });
    });
    it("Should let the client confirm what the salon asked for", async () => {
      mockRepo.loadRequest.mockResolvedValue({ ...future, createdById: owner.userId });
      await expect(update({ status: 1 }, client)).resolves.toMatchObject({ status: 1 });
    });
    it("Should not let the client accept the time that they proposed", async () => {
      mockRepo.loadRequest.mockResolvedValue({ ...future, ...byClient, status: 6 });
      await expect(update({ status: 7 }, client)).rejects.toThrow(AccessDeniedError);
      await expect(update({ status: 7 }, professional)).resolves.toMatchObject({
        status: 7,
      });
    });
    it("Should ignore another time in the answer to what the salon proposed", async () => {
      mockRepo.loadRequest.mockResolvedValue({ ...future, ...byClient, status: 5 });
      await update({ status: 7, initDate: addDays(new Date(), 9) }, client);
      const [, changes] = mockRepo.updateRequest.mock.calls[0];
      expect(changes).not.toHaveProperty("initDate");
    });
  });

  describe("several services", () => {
    const booking = { serviceId: "a", serviceIds: ["a", "b"] };
    it("Should count each service when it is finished", async () => {
      mockRepo.loadRequest.mockResolvedValue({ ...past, ...booking });
      await update({ status: 10 });
      expect(
        mockService.incrementAppointmentsTotal.mock.calls.map(([{ fields }]) => fields._id)
      ).toEqual(["a", "b"]);
    });
    it("Should book the time to clean of the service that needs more", async () => {
      mockRepo.loadRequest.mockResolvedValue({ ...future, ...booking });
      mockService.loadService.mockImplementation(async ({ fields }: any) => ({
        ...fakeServiceEntity,
        duration: 60,
        intervalMinutes: fields._id === "a" ? 10 : 25,
      }));
      await update({ status: 1 });
      expect(mockAppointment.addAppointment).toHaveBeenCalledWith(
        expect.objectContaining({
          ...booking,
          endDate: future.endDate,
          busyUntil: new Date(new Date(future.endDate).getTime() + 25 * 60000),
        })
      );
    });
    it("Should keep the list when the same service comes back", async () => {
      mockRepo.loadRequest.mockResolvedValue({ ...future, ...booking });
      await update({ status: 5, serviceId: "a" });
      const [, changes] = mockRepo.updateRequest.mock.calls[0];
      expect(changes).not.toHaveProperty("serviceIds");
      expect(validateAvailableTimes).toHaveBeenCalledWith(
        expect.objectContaining(booking)
      );
    });
    it("Should change the whole list when the service changes", async () => {
      mockRepo.loadRequest.mockResolvedValue({ ...future, ...booking });
      await update({ status: 5, serviceId: "c" });
      const [, changes] = mockRepo.updateRequest.mock.calls[0];
      expect(changes).toMatchObject({
        serviceId: "c",
        serviceIds: ["c"],
        serviceName: "Service c",
      });
    });
    it("Should refuse a service that does not exist", async () => {
      mockRepo.loadRequest.mockResolvedValue(future);
      mockService.loadService.mockResolvedValue(null);
      await expect(update({ status: 5, serviceId: "gone" })).rejects.toThrow(
        new InvalidParamError("serviceId")
      );
    });
  });

  describe("the status flow", () => {
    it("Should throws if the transition is not allowed", async () => {
      await expect(update({ status: 7 })).rejects.toThrow(
        "Erro ao atualizar a solicitação"
      );
      expect(mockRepo.updateRequest).not.toHaveBeenCalled();
    });
    it("Should throws if someone else changed the request in the meantime", async () => {
      mockRepo.updateRequest.mockResolvedValueOnce(null);
      await expect(update({ status: 10 })).rejects.toThrow(
        new ConflictError("Erro ao atualizar a solicitação")
      );
      expect(mockOrder.addOrder).not.toHaveBeenCalled();
    });
    it("Should throws if loadRequest throws", async () => {
      mockRepo.loadRequest.mockRejectedValueOnce(new Error("any_error"));
      await expect(update({ status: 10 })).rejects.toThrow("any_error");
    });
    it("Should throws if updateRequest throws", async () => {
      mockRepo.updateRequest.mockRejectedValueOnce(new Error("any_error"));
      await expect(update({ status: 10 })).rejects.toThrow("any_error");
    });
    it("Should return the request and do nothing when the status is repeated", async () => {
      mockRepo.loadRequest.mockResolvedValue({ ...past, status: 10 });
      await expect(update({ status: 10 })).resolves.toEqual({ ...past, status: 10 });
      expect(mockRepo.updateRequest).not.toHaveBeenCalled();
      expect(mockOrder.addOrder).not.toHaveBeenCalled();
    });
    it("Should write everything in one transaction", async () => {
      transaction.mockRejectedValueOnce(new Error("rolled_back"));
      await expect(update({ status: 10 })).rejects.toThrow("rolled_back");
      expect(mockRepo.updateRequest).not.toHaveBeenCalled();
      expect(mockOrder.addOrder).not.toHaveBeenCalled();
    });
  });

  describe("booking", () => {
    beforeEach(() => {
      mockRepo.loadRequest.mockResolvedValue(future);
    });
    it("should call mockAppointment.addAppointment method with correct values", async () => {
      await update({ status: 1 });
      expect(mockAppointment.addAppointment).toHaveBeenCalledWith({
        requestId: "123",
        name: "agendamentoCriado",
        message: future.message,
        serviceId: future.serviceId,
        ownerId: future.ownerId,
        clientId: future.clientId,
        status: 1,
        createdById: future.createdById,
        read: false,
        push: false,
        email: false,
        active: true,
        initDate: future.initDate,
        endDate: future.endDate,
        createdAt: new Date(),
        updatedAt: new Date(),
        cancelled: false,
        professionalId: future.professionalId,
      });
      expect(mockAppointment.addAppointment).toHaveBeenCalledTimes(1);
    });
    it("Should check the time that will be booked, ignoring the request itself", async () => {
      const initDate = addDays(new Date(), 5);
      const endDate = addDays(new Date(), 6);
      await update({ status: 5, initDate, endDate });
      expect(validateAvailableTimes).toHaveBeenCalledWith({
        initDate,
        endDate,
        professionalId: future.professionalId,
        ownerId: future.ownerId,
        serviceId: future.serviceId,
        ignoredRequestId: id,
      });
    });
    it("Should deny (4) a confirmation when the time is not available", async () => {
      validateAvailableTimes.mockResolvedValue(false);
      await expect(update({ status: 1 })).resolves.toMatchObject({ status: 4 });
      expect(mockAppointment.addAppointment).not.toHaveBeenCalled();
    });
    it("Should deny (4) a confirmation that lost the slot at the write", async () => {
      mockAppointment.addAppointment.mockRejectedValueOnce(new ConflictError());
      await expect(update({ status: 1 })).resolves.toMatchObject({ status: 4 });
      expect(transaction).toHaveBeenCalledTimes(2);
      expect(mockAppointment.addAppointment).toHaveBeenCalledTimes(1);
    });
    it("Should refuse a reschedule when the time is not available", async () => {
      validateAvailableTimes.mockResolvedValue(false);
      await expect(update({ status: 5 })).rejects.toThrow(
        new InvalidParamError("initDate")
      );
      expect(mockRepo.updateRequest).not.toHaveBeenCalled();
    });
    it("Should throws if a confirmed reschedule lost the slot at the write", async () => {
      mockRepo.loadRequest.mockResolvedValue({ ...future, status: 5 });
      mockAppointment.addAppointment.mockRejectedValueOnce(new ConflictError());
      await expect(update({ status: 7 }, client)).rejects.toThrow("Horário indisponível");
    });
    it("Should throws if was not add appointment after call addappointment", async () => {
      mockAppointment.addAppointment.mockResolvedValueOnce(null);
      await expect(update({ status: 1 })).rejects.toThrow(
        "Não foi possível criar o agendamento"
      );
    });
    it("Should rethrow an unexpected error of addappointment", async () => {
      mockAppointment.addAppointment.mockRejectedValueOnce(new Error("any_error"));
      await expect(update({ status: 1 })).rejects.toThrow("any_error");
    });
    it("Should throws if was not add ride after call addride of rideRepository", async () => {
      mockRide.addRide.mockResolvedValueOnce(null);
      await expect(update({ status: 1 })).rejects.toThrow(
        "Não foi possível criar a corrida"
      );
    });
    test("should call mockRide.addRide method with correct values", async () => {
      await update({ status: 1 });
      expect(mockRide.addRide).toHaveBeenCalledWith({
        createdAt: new Date(),
        name: "corridaCriada",
        createdById: fakeRequestEntity?.createdById,
        driverUserType: fakeRequestEntity?.ride?.driverUserType,
        origin: fakeRequestEntity?.ride?.origin,
        destiny: fakeRequestEntity?.ride?.destiny,
        distance: fakeRequestEntity?.ride?.distance,
        distanceTime: fakeRequestEntity?.ride?.distanceTime,
        maxCostEstimated: fakeRequestEntity?.ride?.maxCostEstimated,
        minCostEstimated: fakeRequestEntity?.ride?.minCostEstimated,
        finalCost: fakeRequestEntity?.ride?.finalCost,
        costDefinedByOwner: fakeRequestEntity?.ride?.costDefinedByOwner,
        initDate: fakeRequestEntity?.ride?.initDate,
        endDateEstimated: fakeRequestEntity?.ride?.endDateEstimated,
        endDate: fakeRequestEntity?.ride?.endDate,
        status: 0,
        requestId: "123",
        updatedAt: new Date(),
        active: true,
      });
      expect(mockRide.addRide).toHaveBeenCalledTimes(1);
    });
    test("should call mockRecurrence.addRecurrence method with correct values", async () => {
      await update({ status: 6 }, client);
      expect(mockRecurrence.addRecurrence).toHaveBeenCalledWith({
        createdAt: new Date(),
        type: fakeRequestEntity?.recurrence?.type,
        createdById: fakeRequestEntity?.createdById,
        accept: false,
        appointmentsWasInserted: false,
        initDate: future.initDate,
        endDate: future.endDate,
        professionalId: fakeRequestEntity?.professionalId,
        clientId: fakeRequestEntity?.clientId,
        serviceId: fakeRequestEntity?.serviceId,
        ownerId: fakeRequestEntity?.ownerId,
        frequency: fakeRequestEntity?.recurrence?.frequency,
        requestId: "123",
        name: "recorrenciaCriada",
        updatedAt: new Date(),
        active: true,
      });
      expect(mockRecurrence.addRecurrence).toHaveBeenCalledTimes(1);
    });
    it("Should throws if was not add recurrence", async () => {
      mockRecurrence.addRecurrence.mockResolvedValueOnce(null);
      await expect(update({ status: 6 }, client)).rejects.toThrow(
        "Não foi possível criar a recorrência"
      );
    });
  });

  describe("cancelling", () => {
    beforeEach(() => {
      mockRepo.loadRequest.mockResolvedValue({ ...future, status: 1 });
    });
    it.each([
      ["owner", owner, 2],
      ["professional", professional, 2],
      ["client", client, 3],
    ])("Should cancel the appointment of the request as %s", async (_n, who, status) => {
      await expect(testInstance.cancelRequestById(id, who)).resolves.toMatchObject({
        status,
        cancelledAt: new Date(),
      });
      expect(mockAppointment.loadAppointment).toHaveBeenCalledWith({
        fields: { requestId: id, active: true },
        options: {},
      });
      expect(mockAppointment.updateAppointment).toHaveBeenCalledWith(
        { fields: { _id: fakeAppointmentEntity._id }, options: {} },
        {
          status,
          cancelled: true,
          active: false,
          cancelledAt: new Date(),
          updatedAt: new Date(),
          cancelledById: who.userId,
        }
      );
    });
    it("Should refuse someone who is not part of the request", async () => {
      await expect(testInstance.cancelRequestById(id, outsider)).rejects.toThrow(
        AccessDeniedError
      );
      expect(mockAppointment.updateAppointment).not.toHaveBeenCalled();
    });
    it("Should have no effect when repeated, by any side", async () => {
      const cancelled = { ...future, status: 3 };
      mockRepo.loadRequest.mockResolvedValue(cancelled);
      mockAppointment.loadAppointment.mockResolvedValue(null);
      await expect(testInstance.cancelRequestById(id, client)).resolves.toBe(cancelled);
      await expect(testInstance.cancelRequestById(id, owner)).resolves.toBe(cancelled);
      expect(mockRepo.updateRequest).not.toHaveBeenCalled();
      expect(mockAppointment.updateAppointment).not.toHaveBeenCalled();
    });
    it("Should free an appointment left active by an old cancellation", async () => {
      mockRepo.loadRequest.mockResolvedValue({ ...future, status: 3 });
      await testInstance.cancelRequestById(id, client);
      expect(mockAppointment.updateAppointment).toHaveBeenCalledTimes(1);
    });
    it.each([
      [2, owner],
      [3, client],
      [5, owner],
      [6, client],
    ])("Should throws if the appointment was not cancelled (%s)", async (status, who) => {
      mockAppointment.updateAppointment.mockResolvedValueOnce(null);
      await expect(update({ status }, who)).rejects.toThrow(
        "Não foi possível cancelar o agendamento"
      );
    });
  });

  describe("finishing the service", () => {
    it("should count the appointment once for each user", async () => {
      await update({ status: 10 });
      expect(mockUser.incrementAppointmentsTotal.mock.calls).toEqual([
        [{ fields: { _id: professional.userId }, options: {} }],
        [{ fields: { _id: owner.userId }, options: {} }],
        [{ fields: { _id: client.userId }, options: {} }],
      ]);
    });
    it("should count once when the owner is the professional", async () => {
      mockRepo.loadRequest.mockResolvedValue({ ...past, professionalId: owner.userId });
      await update({ status: 10 });
      expect(mockUser.incrementAppointmentsTotal).toHaveBeenCalledTimes(2);
    });
    it("should call incrementAppointmentsTotal of service and client with correct values", async () => {
      await update({ status: 10 });
      expect(mockService.incrementAppointmentsTotal).toHaveBeenCalledWith({
        fields: { _id: fakeRequestEntity?.serviceId },
        options: {},
      });
      expect(mockService.incrementAppointmentsTotal).toHaveBeenCalledTimes(1);
      expect(mockClient.incrementAppointmentsTotal).toHaveBeenCalledWith({
        fields: { _id: fakeRequestEntity?.clientId },
        options: {},
      });
      expect(mockClient.incrementAppointmentsTotal).toHaveBeenCalledTimes(1);
    });
    it("Should not write anything when the owner is not found", async () => {
      mockOwner.loadOwner.mockResolvedValue(null);
      await expect(update({ status: 10 }, professional)).rejects.toThrow(ConflictError);
      expect(mockRepo.updateRequest).not.toHaveBeenCalled();
      expect(mockOrder.addOrder).not.toHaveBeenCalled();
    });
    it("Should throws if was not increment the total of the service", async () => {
      mockService.incrementAppointmentsTotal.mockResolvedValueOnce(null);
      await expect(update({ status: 10 })).rejects.toThrow(
        "Erro ao incrementar o total de agendamentos da tabela service"
      );
    });
    it("Should throws if was not increment the total of the client", async () => {
      mockClient.incrementAppointmentsTotal.mockResolvedValueOnce(null);
      await expect(update({ status: 10 })).rejects.toThrow(
        "Erro ao incrementar o total de agendamentos da tabela client para client"
      );
    });
    it.each([
      ["professional", 0],
      ["owner", 1],
      ["client", 2],
    ])("Should throws if was not increment the total of the %s", async (party, before) => {
      for (let i = 0; i < before; i++) {
        mockUser.incrementAppointmentsTotal.mockResolvedValueOnce(fakeUserEntity as any);
      }
      mockUser.incrementAppointmentsTotal.mockResolvedValueOnce(null);
      await expect(update({ status: 10 })).rejects.toThrow(
        `Erro ao incrementar o total de agendamentos da tabela user para ${party}`
      );
    });
    it("Should throws if was not add order after call addOrder of orderRepository", async () => {
      mockOrder.addOrder.mockResolvedValueOnce(null);
      await expect(update({ status: 10 })).rejects.toThrow(
        "Não foi possível criar o pedido"
      );
    });
    test("should call mockOrder.addOrder method with correct values", async () => {
      await update({ status: 10 });
      expect(mockOrder.addOrder).toHaveBeenCalledWith({
        requestId: id,
        name: "pedidoEfetivado",
        createdById: fakeRequestEntity?.createdById,
        createdAt: new Date(),
        percentageAdopted: fakeRequestEntity?.order?.percentageAdopted,
        paymentForm: fakeRequestEntity?.order?.paymentForm,
        orderPaidByClient: fakeRequestEntity?.order?.orderPaidByClient,
        comissionPaidByOwner: fakeRequestEntity?.order?.comissionPaidByOwner,
        comissionValue: fakeRequestEntity?.order?.comissionValue,
        totalValue: fakeRequestEntity?.order?.totalValue,
        ownerId: fakeRequestEntity?.ownerId,
        clientId: fakeRequestEntity?.clientId,
        extraCost: fakeRequestEntity?.order?.extraCost,
        normalCost: fakeRequestEntity?.order?.normalCost,
        haveFidelity: fakeRequestEntity?.haveFidelity,
        haveDelivery: fakeRequestEntity?.haveDelivery,
        professionalId: fakeRequestEntity?.professionalId,
        pointsUsed: fakeRequestEntity?.order?.pointsUsed,
        appointmentDate: fakeRequestEntity?.order?.appointmentDate,
        updatedAt: new Date(),
        active: true,
      });
      expect(mockOrder.addOrder).toHaveBeenCalledTimes(1);
    });
    test("should call mockFidelity.addFidelity method with correct values", async () => {
      await update({ status: 10 });
      expect(mockFidelity.addFidelity).toHaveBeenCalledWith({
        active: true,
        requestId: id,
        ownerId: fakeRequestEntity?.ownerId,
        points: fakeRequestEntity?.fidelity?.points,
        clientId: fakeRequestEntity?.clientId,
        name: fakeRequestEntity?.name,
        createdAt: new Date(),
        updatedAt: new Date(),
        createdById: fakeRequestEntity?.createdById,
      });
      expect(mockFidelity.addFidelity).toHaveBeenCalledTimes(1);
    });
    it("Should throws if was not add fidelity after call addfidelity", async () => {
      mockFidelity.addFidelity.mockResolvedValueOnce(null);
      await expect(update({ status: 10 })).rejects.toThrow(
        "Erro ao adicionar os pontos de fidelidade pro cliente"
      );
    });
    it("Should not pay the points again when the client rates the service", async () => {
      mockRepo.loadRequest.mockResolvedValue({ ...past, status: 10 });
      await expect(update({ status: 11 }, client)).resolves.toMatchObject({ status: 11 });
      expect(mockFidelity.addFidelity).not.toHaveBeenCalled();
      expect(mockOrder.addOrder).not.toHaveBeenCalled();
    });
  });
});
