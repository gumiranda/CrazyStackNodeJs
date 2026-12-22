import { AccessDeniedError } from "@/application/errors";
import { HttpRequest } from "./http";

export const sameId = (a: any, b: any) => !!a && !!b && String(a) === String(b);

/**
 * Restricts a query to what the logged user may see. Admin sees everything. With
 * `byBusiness` (entities that have `ownerId`), an owner sees the records of their
 * business. Everyone else sees only the records they created.
 */
export const scopeToUser = (
  httpRequest: HttpRequest<any>,
  fields: any = {},
  { byBusiness = false } = {}
): any => {
  const { userId, userLogged } = httpRequest ?? {};
  if (userLogged?.role === "admin") {
    return fields;
  }
  if (byBusiness && userLogged?.role === "owner" && userLogged?.ownerId) {
    return { ...fields, ownerId: userLogged.ownerId };
  }
  return { ...fields, createdById: userId };
};

/**
 * Refuses a body that writes in the name of another business. `ownerId` may hold the id
 * of the business or of the owner's user, like in the requests.
 */
export const assertOwnBusiness = (httpRequest: HttpRequest<any>): void => {
  const { body, userId, userLogged } = httpRequest ?? {};
  const mine = [
    userLogged?.ownerId,
    userLogged?.myOwnerId,
    userLogged?.role === "owner" ? userId : null,
  ];
  if (
    body?.ownerId &&
    userLogged?.role !== "admin" &&
    !mine.some((id) => sameId(id, body.ownerId))
  ) {
    throw new AccessDeniedError();
  }
};

/**
 * Tells if the logged user may see an already loaded record: admin, one of the
 * participants (fields that hold a user id) or the owner of the record's business.
 */
export const canAccess = (
  httpRequest: HttpRequest<any>,
  record: any,
  participants: string[] = []
): boolean => {
  const { userId, userLogged } = httpRequest ?? {};
  return (
    userLogged?.role === "admin" ||
    ["createdById", ...participants].some((field) => sameId(record?.[field], userId)) ||
    (userLogged?.role === "owner" && sameId(record?.ownerId, userLogged?.ownerId))
  );
};
