import { createHash } from "crypto";
import {
  AccessDeniedError,
  ConflictError,
  InvalidParamError,
  SlotTakenError,
} from "@/application/errors";
import { differenceInMinutes } from "@/application/helpers/dateFns";
import { sameId } from "@/application/helpers/http/accessScope";
import { ValidateAvailableTimes } from "@/slices/appointment/useCases/validateAvailableTimes";
import {
  AddRequestRepository,
  LoadRequestRepository,
} from "@/slices/request/repositories";
import { RequestEntity, RequestData } from "@/slices/request/entities";
import {
  getSides,
  Requester,
  worksFor,
} from "@/slices/request/validators/permission/permission";
import { LoadClientRepository } from "@/slices/client/repositories";
import { findOwner, LoadOwnerRepository } from "@/slices/owner/repositories";
import { loadBookedServices, LoadServiceRepository } from "@/slices/service/repositories";
import { namesOf } from "@/slices/service/entities";
import { areFromSalon, canPerform } from "@/slices/service/validators/canPerform";
import { LoadUserRepository } from "@/slices/user/repositories";

export type AddRequest = (
  data: RequestData,
  requester: Requester
) => Promise<RequestData | null>;
export type AddRequestSignature = (
  addRequest: AddRequestRepository & LoadRequestRepository,
  ownerRepository: LoadOwnerRepository,
  userRepository: LoadUserRepository,
  clientRepository: LoadClientRepository,
  serviceRepository: LoadServiceRepository,
  validateAvailableTimes: ValidateAvailableTimes
) => AddRequest;

const keyOf = (...parts: any[]) =>
  createHash("sha256").update(parts.map(String).join("|")).digest("hex");

export const addRequest: AddRequestSignature =
  (
    requestRepository,
    ownerRepository,
    userRepository,
    clientRepository,
    serviceRepository,
    validateAvailableTimes
  ) =>
  async (data, requester) => {
    const { ownerId, professionalId, clientId, clientUserId } = data ?? {};
    const owner = await findOwner(ownerRepository, ownerId);
    if (!owner) {
      throw new InvalidParamError("ownerId");
    }
    const { salon, client } = getSides({ professionalId, clientUserId }, owner, requester);
    if (!salon && !client) {
      throw new AccessDeniedError();
    }
    const professional = await userRepository.loadUser({
      fields: { _id: professionalId },
      options: {},
    });
    if (!worksFor(professional, owner)) {
      throw new InvalidParamError("professionalId");
    }
    const clientFound = await clientRepository.loadClient({
      fields: { _id: clientId },
      options: {},
    });
    if (!sameId(clientFound?.userId, clientUserId)) {
      throw new InvalidParamError("clientId");
    }
    const services = await loadBookedServices(serviceRepository, data);
    if (
      !services ||
      !canPerform(professional, services) ||
      !(await areFromSalon(services, owner, userRepository))
    ) {
      throw new InvalidParamError("serviceId");
    }
    const serviceIds = services.map(({ _id }) => String(_id));
    const booking = {
      ownerId: String(owner._id),
      professionalId,
      serviceId: serviceIds[0],
      serviceIds,
    };
    const { initDate, endDate } = data;
    if (!(await validateAvailableTimes({ ...booking, initDate, endDate }))) {
      throw new SlotTakenError();
    }
    const [init, end] = [new Date(initDate), new Date(endDate)];
    const pendingKey = keyOf(clientUserId, professionalId, init.getTime(), ...serviceIds);
    try {
      return await requestRepository.addRequest(
        new RequestEntity({
          ...data,
          ...booking,
          initDate: init.toISOString(),
          endDate: end.toISOString(),
          duration: differenceInMinutes(end, init),
          pendingKey,
          // The other side reads these names: they come from the records, not from the body
          serviceName: namesOf(services),
          professionalName: professional?.name,
          clientName: clientFound?.name,
          ownerName: owner.name,
          // Who has to answer is the other side, whatever the body says
          createdForId: (salon ? clientUserId : owner.createdById) as string,
          // Only the salon fills them, when it finishes the service
          order: undefined,
          fidelity: undefined,
        })
      );
    } catch (error) {
      if (!(error instanceof ConflictError)) {
        throw error;
      }
      // Sent twice (double click, retry of the network): it is the same request
      const pending = await requestRepository.loadRequest({
        fields: { pendingKey, status: 0 },
        options: {},
      });
      if (!pending) {
        throw error;
      }
      return pending;
    }
  };
