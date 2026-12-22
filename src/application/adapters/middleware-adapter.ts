import { Middleware } from "@/application/infra/contracts";
import { HttpRequest } from "@/application/helpers";
import { ServerError } from "@/application/errors";
export const adaptMiddleware = (middleware: Middleware) => {
  return async (request: any, reply: any) => {
    const httpRequest: HttpRequest = {
      headers: request.headers,
      rawBody: request.rawBody,
    };
    const httpResponse = await middleware.handle(httpRequest);
    if (httpResponse.statusCode === 200) {
      request.requestContext.set("context", httpResponse?.data);
      return;
    }
    if (httpResponse?.data) {
      return reply.code(httpResponse.statusCode).send(httpResponse.data);
    }
    return reply.code(500).send(new ServerError(new Error("Internal Server Error")));
  };
};
