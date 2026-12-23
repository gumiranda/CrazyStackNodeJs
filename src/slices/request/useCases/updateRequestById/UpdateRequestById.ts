import {
  AccessDeniedError,
  ConflictError,
  InvalidParamError,
  SlotTakenError,
} from "@/application/errors";
import { CANCELLED_STATUS_ARRAY, RESCHEDULE_STATUS_ARRAY } from "@/application/constants";
import { sameId } from "@/application/helpers/http/accessScope";
import { Transaction } from "@/application/infra/database/transaction";
import { RequestData } from "@/slices/request/entities";
import { IUpdateRequestById } from "./contracts";
import { AddOrderRepository } from "@/slices/order/repositories";
import {
  AddAppointmentRepository,
  LoadAppointmentRepository,
  UpdateAppointmentRepository,
} from "@/slices/appointment/repositories";
import { ValidateAvailableTimes } from "@/slices/appointment/useCases/validateAvailableTimes";
import { AddFidelityRepository } from "@/slices/fidelity/repositories";
import { OwnerData } from "@/slices/owner/entities";
import { findOwner, LoadOwnerRepository } from "@/slices/owner/repositories";
import { AddRecurrenceRepository } from "@/slices/recurrence/repositories";
import { AddRideRepository } from "@/slices/ride/repositories";
import {
  bookedServiceIds,
  loadBookedServices,
  LoadServiceRepository,
  UpdateServiceRepository,
} from "@/slices/service/repositories";
import { namesOf } from "@/slices/service/entities";
import { LoadUserRepository, UpdateUserRepository } from "@/slices/user/repositories";
import {
  UpdateRequestRepository,
  LoadRequestRepository,
} from "@/slices/request/repositories";
import { UpdateClientRepository } from "@/slices/client/repositories";
import {
  canChangeStatus,
  getSides,
  isAnswerToThemselves,
  Requester,
  worksFor,
} from "@/slices/request/validators/permission/permission";
import { statusIsValid } from "@/slices/request/validators/status/status";
import {
  AppointmentHandler,
  FidelityHandler,
  OrderHandler,
  RecurrenceHandler,
  RideHandler,
} from "./handlers";

const UPDATE_ERROR = "Erro ao atualizar a solicitação";
const REQUESTED = 0;
const CONFIRMED = 1;
const UNAVAILABLE = 4;
const ASKED_BY_THE_CLIENT = 6;
const FINISHED = 10;
const STATUS_ARRAY_THAT_NEEDS_THE_SLOT = [1, 5, 6, 7];

/** What an update may change. Who takes part in the request never changes. */
const DETAIL_FIELDS = [
  "message",
  "haveDelivery",
  "haveRecurrence",
  "haveFidelity",
  "haveRide",
  "ride",
  "recurrence",
];
const SCHEDULE_FIELDS = [
  "initDate",
  "endDate",
  "duration",
  "professionalId",
  "serviceId",
  "serviceIds",
];
const SALON_FIELDS = ["order", "fidelity"];

const pick = (data: any, fields: string[]): any =>
  Object.fromEntries(
    fields
      .filter((field) => data[field] !== undefined)
      .map((field) => [field, data[field]])
  );
const isCancelled = (status: number) => CANCELLED_STATUS_ARRAY.includes(status);

export class UpdateRequestById implements IUpdateRequestById {
  constructor(
    private readonly requestRepository: UpdateRequestRepository & LoadRequestRepository,
    private readonly orderRepository: AddOrderRepository,
    private readonly appointmentRepository: AddAppointmentRepository &
      LoadAppointmentRepository &
      UpdateAppointmentRepository,
    private readonly serviceRepository: UpdateServiceRepository & LoadServiceRepository,
    private readonly userRepository: UpdateUserRepository & LoadUserRepository,
    private readonly rideRepository: AddRideRepository,
    private readonly recurrenceRepository: AddRecurrenceRepository,
    private readonly fidelityRepository: AddFidelityRepository,
    private readonly clientRepository: UpdateClientRepository,
    private readonly ownerRepository: LoadOwnerRepository,
    private readonly validateAvailableTimes: ValidateAvailableTimes,
    private readonly transaction: Transaction
  ) {}

  async cancelRequestById(id: string, requester: Requester): Promise<RequestData> {
    const { request, owner } = await this.loadRequestAndOwner(id);
    const status = getSides(request, owner, requester).salon ? 2 : 3;
    return this.updateRequestById(id, { status }, requester);
  }

  async updateRequestById(
    id: string,
    data: Partial<RequestData>,
    requester: Requester
  ): Promise<RequestData> {
    const status = Number(data?.status);
    const { request, owner } = await this.loadRequestAndOwner(id);
    const sides = getSides(request, owner, requester);
    // Same answer for "does not exist" and "is not yours"
    if (
      !request ||
      !canChangeStatus(sides, status) ||
      isAnswerToThemselves(request, sides, status)
    ) {
      throw new AccessDeniedError();
    }
    if (isCancelled(request.status) && isCancelled(status)) {
      // Repeated cancel: nothing changes, but an appointment left active is still freed
      await new AppointmentHandler(
        this.appointmentRepository,
        this.serviceRepository
      ).handle(request);
      return request;
    }
    if (request.status === status && !RESCHEDULE_STATUS_ARRAY.includes(status)) {
      return request;
    }
    if (!statusIsValid({ currentRequest: request, newStatus: status })) {
      throw new ConflictError(UPDATE_ERROR);
    }
    if (status === FINISHED && !owner?.createdById) {
      throw new ConflictError("Solicitação sem estabelecimento");
    }
    const needsTheSlot = STATUS_ARRAY_THAT_NEEDS_THE_SLOT.includes(status);
    const changes = pick(data, [
      ...DETAIL_FIELDS,
      // A client that accepts what the salon proposed cannot change it in the same answer
      ...(needsTheSlot && (sides.salon || status === ASKED_BY_THE_CLIENT)
        ? SCHEDULE_FIELDS
        : []),
      ...(sides.salon ? SALON_FIELDS : []),
    ]);
    await this.checkProfessional(request, owner, changes);
    await this.checkServices(request, changes);
    const isConfirmation = request.status === REQUESTED && status === CONFIRMED;
    const deny = () =>
      this.change(request, owner, { ...changes, status: UNAVAILABLE }, requester);
    if (needsTheSlot && !(await this.isAvailable({ ...request, ...changes }))) {
      if (isConfirmation) {
        return deny();
      }
      throw new InvalidParamError("initDate");
    }
    for (const field of ["initDate", "endDate"] as const) {
      // The lists compare the dates as text in MongoDB: always the same format
      if (changes[field]) changes[field] = new Date(changes[field]).toISOString();
    }
    try {
      return await this.change(request, owner, { ...changes, status }, requester);
    } catch (error) {
      // Someone else took the slot between the check and the write
      if (error instanceof SlotTakenError && isConfirmation) {
        return deny();
      }
      throw error;
    }
  }

  private async loadRequestAndOwner(id: string) {
    const request = id
      ? await this.requestRepository.loadRequest({ fields: { _id: id }, options: {} })
      : null;
    const owner = request ? await findOwner(this.ownerRepository, request.ownerId) : null;
    return { request, owner };
  }

  private async checkProfessional(
    request: RequestData,
    owner: OwnerData | null,
    changes: Partial<RequestData>
  ): Promise<void> {
    const { professionalId } = changes;
    if (!professionalId || sameId(professionalId, request.professionalId)) {
      return;
    }
    const professional = await this.userRepository.loadUser({
      fields: { _id: professionalId },
      options: {},
    });
    if (!owner || !worksFor(professional, owner)) {
      throw new InvalidParamError("professionalId");
    }
    changes.professionalName = professional?.name;
  }

  /** A new service replaces the whole list, unless the new list comes with it. */
  private async checkServices(
    request: RequestData,
    changes: Partial<RequestData>
  ): Promise<void> {
    const { serviceId = request.serviceId, serviceIds } = changes;
    const isTheSame = !serviceIds && sameId(serviceId, request.serviceId);
    delete changes.serviceId;
    delete changes.serviceIds;
    if (isTheSame) {
      return;
    }
    const booking = { serviceId, serviceIds };
    const services = await loadBookedServices(this.serviceRepository, booking);
    if (!services) {
      throw new InvalidParamError("serviceId");
    }
    Object.assign(changes, {
      serviceId,
      serviceIds: bookedServiceIds(booking),
      serviceName: namesOf(services),
    });
  }

  private isAvailable(request: RequestData): Promise<boolean> {
    return this.validateAvailableTimes({
      initDate: request.initDate,
      endDate: request.endDate,
      professionalId: request.professionalId,
      ownerId: request.ownerId,
      serviceId: request.serviceId,
      serviceIds: request.serviceIds,
      ignoredRequestId: request._id,
    });
  }

  /** The request and everything that follows from its new status, or nothing at all. */
  private change(
    request: RequestData,
    owner: OwnerData | null,
    changes: Partial<RequestData>,
    { userId, role }: Requester
  ): Promise<RequestData> {
    return this.transaction(async () => {
      const requestUpdated = await this.requestRepository.updateRequest(
        // Only applies over the status that was validated: a concurrent change wins
        { fields: { _id: request._id, status: request.status }, options: {} },
        {
          ...changes,
          ...(isCancelled(changes.status as number) ? { cancelledAt: new Date() } : {}),
          updatedAt: new Date(),
          updatedById: userId,
          updatedByRole: role,
        } as RequestData
      );
      if (!requestUpdated) {
        throw new ConflictError(UPDATE_ERROR);
      }
      const appointmentHandler = new AppointmentHandler(
        this.appointmentRepository,
        this.serviceRepository
      );
      appointmentHandler
        .setNext(
          new OrderHandler(
            this.orderRepository,
            this.serviceRepository,
            this.userRepository,
            this.clientRepository,
            owner?.createdById
          )
        )
        .setNext(new RideHandler(this.rideRepository))
        .setNext(new RecurrenceHandler(this.recurrenceRepository))
        .setNext(new FidelityHandler(this.fidelityRepository));
      await appointmentHandler.handle(requestUpdated);
      return requestUpdated;
    });
  }
}
