import { requestContext } from "@fastify/request-context";
import { InvalidParamError } from "@/application/errors";
import { badRequest, HttpRequest } from "@/application/helpers";
import { describeError } from "@/application/helpers/utils/describeError";
import { Controller } from "@/application/infra/contracts";
import { env } from "../infra";
import { makeUploadProvider } from "../infra/storage/storageFactory";
import { addSeconds } from "date-fns";

/** SVG is out: it can carry scripts. */
const PHOTO = /^image\/(?!svg)/;

export const adaptUploadPhotoRoute = (controller: Controller) => {
  return async (request: any, reply: any) => {
    const { body, params, query, headers } = request;
    const {
      userId = null,
      userLogged = null,
      daysToNextPayment = null,
    }: any = (requestContext as any).get("context" as any) || {};
    const file = await request.file();
    if (!file || !PHOTO.test(file.mimetype)) {
      file?.file.resume();
      const { statusCode, data } = badRequest([new InvalidParamError("file")]);
      return reply.code(statusCode).send(data);
    }
    const uploadProvider = makeUploadProvider(env.uploadProvider);
    let fileUploaded: any;
    /** Without a record nobody could ever delete the file. */
    const discard = () =>
      uploadProvider
        .delete({ fileName: fileUploaded.key })
        .catch((error: any) => request.log.error(describeError(error)));
    const expiresInSeconds = 60 * 60 * 24 * 7;
    try {
      fileUploaded = await uploadProvider.uploadFile(file, expiresInSeconds);
    } catch (error) {
      request.log.error(describeError(error));
      return reply.status(500).send({ error: "Failed to upload files" });
    }
    // Above the limit the stream just ends: what was stored is a piece of the photo
    if (file.file.truncated) {
      await discard();
      return reply.status(413).send({ error: "File too large" });
    }
    const httpRequest: HttpRequest = {
      body: {
        ...body,
        ...fileUploaded,
        expiresIn: calculateExpiration(expiresInSeconds),
        provider: env.uploadProvider,
        expiresInSeconds,
      },
      params,
      headers,
      userId,
      query,
      userLogged,
      daysToNextPayment,
    };
    const { statusCode, data } = await controller.handle(httpRequest);
    if (statusCode >= 400) {
      await discard();
    }
    // Returned so that Fastify waits for the onSend hooks instead of answering twice
    return reply.code(statusCode).send(data);
  };
};
export const calculateExpiration = (expiresInSeconds: number) => {
  return addSeconds(new Date(), expiresInSeconds);
};
