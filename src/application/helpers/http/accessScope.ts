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
 * Same as `scopeToUser`, for the records of the agenda: the owner has the ones of the
 * business, a professional the ones where they work, everyone else the ones they created.
 */
export const teamScope = (httpRequest: HttpRequest<any>, fields: any = {}): any => {
  const { userId, userLogged } = httpRequest ?? {};
  if (userLogged?.role === "professional") {
    return { ...fields, professionalId: userId };
  }
  return userLogged?.role === "owner" && userLogged?.ownerId
    ? // Old requests, and what came from them, hold the id of the owner's user
      { ...fields, ownerId: { $in: [userLogged.ownerId, userId] } }
    : scopeToUser(httpRequest, fields);
};

/** The requests where the user takes part, whoever created them. */
export const requestScope = (httpRequest: HttpRequest<any>, fields: any = {}): any =>
  httpRequest?.userLogged?.role === "client"
    ? { ...fields, clientUserId: httpRequest.userId }
    : teamScope(httpRequest, fields);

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
