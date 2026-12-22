import { OwnerData } from "@/slices/owner/entities";
import { LoadOwnerRepository } from "./contracts";

/** The `ownerId` of a request may hold the id of the owner or the id of the owner's user. */
export const findOwner = async (
  ownerRepository: LoadOwnerRepository,
  ownerId: string
): Promise<OwnerData | null> => {
  if (!ownerId) {
    return null;
  }
  return (
    (await ownerRepository.loadOwner({ fields: { _id: ownerId }, options: {} })) ??
    (await ownerRepository.loadOwner({ fields: { createdById: ownerId }, options: {} }))
  );
};
