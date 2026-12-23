import { sameId } from "@/application/helpers/http/accessScope";
import { OwnerData } from "@/slices/owner/entities";
import { RequestData } from "@/slices/request/entities";
import { UserData } from "@/slices/user/entities";

export type Requester = { userId?: string; role?: string | null };
/** Which parties of the request the requester is. */
export type Sides = { salon: boolean; client: boolean };

type Parties = Partial<
  Pick<RequestData, "professionalId" | "clientUserId" | "createdById">
>;

const SALON_STATUS_ARRAY = [2, 5, 10];
const CLIENT_STATUS_ARRAY = [3, 6, 9, 11];
const ANY_SIDE_STATUS_ARRAY = [1, 4, 7, 8];

export const getSides = (
  request: Parties | null,
  owner: OwnerData | null,
  { userId, role }: Requester
): Sides => {
  if (role === "admin") {
    return { salon: true, client: true };
  }
  const salon =
    role !== "client" &&
    (sameId(owner?.createdById, userId) || sameId(request?.professionalId, userId));
  const client =
    sameId(request?.clientUserId, userId) ||
    (!salon && sameId(request?.createdById, userId));
  return { salon, client };
};

export const canChangeStatus = ({ salon, client }: Sides, newStatus: number): boolean =>
  (salon && SALON_STATUS_ARRAY.includes(newStatus)) ||
  (client && CLIENT_STATUS_ARRAY.includes(newStatus)) ||
  ((salon || client) && ANY_SIDE_STATUS_ARRAY.includes(newStatus));

const CONFIRMED = 1;
const ASKED_BY_THE_CLIENT = 6;
const RESCHEDULE_CONFIRMED = 7;

/**
 * The client asks and the salon answers: a client cannot confirm the booking, or the new
 * time, that they asked for. The salon can, it books for the client by phone.
 */
export const isAnswerToThemselves = (
  request: Pick<RequestData, "status" | "createdById" | "clientUserId">,
  { salon }: Sides,
  newStatus: number
): boolean =>
  !salon &&
  ((newStatus === CONFIRMED && sameId(request.createdById, request.clientUserId)) ||
    (newStatus === RESCHEDULE_CONFIRMED && request.status === ASKED_BY_THE_CLIENT));

export const worksFor = (professional: UserData | null, owner: OwnerData): boolean =>
  sameId(professional?._id, owner.createdById) ||
  (professional?.role !== "client" && sameId(professional?.ownerId, owner._id));
