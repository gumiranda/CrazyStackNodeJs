import {
  AccessDeniedError,
  ConflictError,
  ForbiddenError,
  InvalidParamError,
  PaymentUnavailableError,
  ServerError,
  UnauthorizedError,
} from "@/application/errors";
export type HttpResponse<T = any> = { statusCode: number; data: T };
export type HttpRequest<T = any> = {
  body?: T;
  headers?: T;
  params?: T;
  query?: T;
  userLogged?: T;
  userId?: string;
  daysToNextPayment?: any;
  /** Exact bytes received, only on the routes that check a signature. */
  rawBody?: Buffer;
};

export const ok = <T = any>(data: T): HttpResponse<T> => ({ statusCode: 200, data });
export const badRequest = <T = any>(error: T): HttpResponse<T> => ({
  statusCode: 400,
  data: error,
});
export const unauthorized = (): HttpResponse<Error> => ({
  statusCode: 401,
  data: new UnauthorizedError(),
});
export const forbidden = (error: any): HttpResponse<Error> => ({
  statusCode: 403,
  data: new ForbiddenError(error),
});
export const conflict = (error: any): HttpResponse<Error> => ({
  statusCode: 409,
  data: error,
});
export const unavailable = (error: any): HttpResponse<Error> => ({
  statusCode: 503,
  data: error,
});
export const serverError = (error: any): HttpResponse<Error> => ({
  statusCode: 500,
  data: new ServerError(error),
});

const INVALID_TEXT_REPRESENTATION = "22P02";
const isMalformedId = (error: any) =>
  error?.name === "BSONError" || error?.code === INVALID_TEXT_REPRESENTATION;

/** Domain errors keep their meaning; anything unexpected becomes a generic 500. */
export const errorResponse = (error: any): HttpResponse<any> => {
  if (error instanceof InvalidParamError) {
    return badRequest([error]);
  }
  if (isMalformedId(error)) {
    return badRequest([new InvalidParamError("id")]);
  }
  if (error instanceof AccessDeniedError) {
    return forbidden(error);
  }
  if (error instanceof ConflictError) {
    return conflict(error);
  }
  if (error instanceof PaymentUnavailableError) {
    return unavailable(error);
  }
  return serverError(error);
};
