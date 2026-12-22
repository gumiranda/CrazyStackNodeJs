import { AccessDeniedError, InvalidParamError } from "@/application/errors";
import { sameId } from "@/application/helpers/http/accessScope";
import { AddRequestRepository } from "@/slices/request/repositories";
import { RequestEntity, RequestData } from "@/slices/request/entities";
import {
  getSides,
  Requester,
  worksFor,
} from "@/slices/request/validators/permission/permission";
import { LoadClientRepository } from "@/slices/client/repositories";
import { findOwner, LoadOwnerRepository } from "@/slices/owner/repositories";
import { LoadUserRepository } from "@/slices/user/repositories";

export type AddRequest = (
  data: RequestData,
  requester: Requester
) => Promise<RequestEntity | null>;
export type AddRequestSignature = (
  addRequest: AddRequestRepository,
  ownerRepository: LoadOwnerRepository,
  userRepository: LoadUserRepository,
  clientRepository: LoadClientRepository
) => AddRequest;
export const addRequest: AddRequestSignature =
  (addRequestRepository, ownerRepository, userRepository, clientRepository) =>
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
    return addRequestRepository.addRequest(
      new RequestEntity({
        ...data,
        // Who has to answer is the other side, whatever the body says
        createdForId: (salon ? clientUserId : owner.createdById) as string,
        // Only the salon fills them, when it finishes the service
        order: undefined,
        fidelity: undefined,
      })
    );
  };
