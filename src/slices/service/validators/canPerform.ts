import { sameId } from "@/application/helpers/http/accessScope";
import { OwnerData } from "@/slices/owner/entities";
import { worksFor } from "@/slices/request/validators/permission/permission";
import { ServiceData } from "@/slices/service/entities";
import { UserData } from "@/slices/user/entities";
import { LoadUserRepository } from "@/slices/user/repositories";

/** The owner and everyone of the team register the services of a salon. */
export const areFromSalon = async (
  services: ServiceData[],
  owner: OwnerData,
  userRepository: LoadUserRepository
): Promise<boolean> => {
  const authors = [...new Set(services.map(({ createdById }) => String(createdById)))];
  const allowed = await Promise.all(
    authors.map(
      async (_id) =>
        sameId(owner.createdById, _id) ||
        worksFor(await userRepository.loadUser({ fields: { _id }, options: {} }), owner)
    )
  );
  return allowed.every(Boolean);
};

/** A professional without a list of services does all of them. */
export const canPerform = (
  professional: UserData | null,
  services: ServiceData[]
): boolean => {
  const performed = (professional?.serviceIds ?? []).map(String);
  return (
    performed.length === 0 || services.every(({ _id }) => performed.includes(String(_id)))
  );
};
