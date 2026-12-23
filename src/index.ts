/* eslint-disable @typescript-eslint/no-var-requires */
import "./application/infra/config/module-alias";
import { env, MongoHelper, ensureMongoIndexes } from "@/application/infra";
import { routes } from "@/application/infra/routes";
import Fastify, { FastifyInstance } from "fastify";
import { STATUS_CODES } from "http";
import cors from "@fastify/cors";
import websocket from "@fastify/websocket";
const { fastifyRequestContextPlugin } = require("@fastify/request-context");
import GracefulServer from "@gquittet/graceful-server";
import {
  routeDriverFinishedConsumer,
  updatePositionConsumer,
} from "./application/infra/messaging/consumers";
import { newOwnerConsumer } from "./application/infra/messaging/consumers/OwnerConsumer";
import { closePool } from "./application/infra/database/postgres";
import { startMessaging } from "./application/infra/messaging";
import { makeExpireRequestsFactory } from "./slices/request/useCases";
import { errorResponse } from "./application/helpers";
import { describeError } from "./application/helpers/utils/describeError";
import fastifySwagger from "@fastify/swagger";
import fastifySwaggerUI from "@fastify/swagger-ui";
import { emailConsumer } from "./application/infra/messaging/consumers/SendEmailVerification";
import { resendEmailVerificationConsumer } from "./application/infra/messaging/consumers/ResendEmailVerification";

export const makeFastifyInstance = async (externalMongoClient: any) => {
  const fastify: FastifyInstance = Fastify({
    logger: true,
    trustProxy: env.trustProxy === "true",
  });
  // Receives what the controllers answer as an Error and what fails outside of them
  fastify.setErrorHandler((error: any, request, reply) => {
    if (reply.statusCode < 500) {
      return reply.send(error);
    }
    request.log.error(describeError(error));
    const { statusCode, data } = errorResponse(error);
    return reply.code(statusCode).send({
      statusCode,
      error: STATUS_CODES[statusCode],
      message: data.message,
    });
  });
  try {
    const client = externalMongoClient ?? (await MongoHelper.connect(env.mongoUri));
    if (env.database === "mongodb") {
      if (
        env.environment === "production" &&
        !(await MongoHelper.supportsTransactions())
      ) {
        throw new Error("MongoDB must be a replica set: bookings and payments need it");
      }
      await ensureMongoIndexes();
    }
    await fastify.register(require("@fastify/multipart"), {
      limits: {
        fieldNameSize: 250,
        fieldSize: 1000000,
        fields: 10,
        fileSize: 1000000,
        files: 1,
        headerPairs: 2000,
        parts: 1000,
      },
    });
    await fastify.register(require("@fastify/helmet"), {
      contentSecurityPolicy: false,
      global: true,
    });
    await fastify.register(import("@fastify/rate-limit"), {
      max: 1000,
      timeWindow: "10 minutes",
      global: false,
    });
    await fastify.register(cors, {
      origin: "*",
      methods: ["POST", "GET", "PATCH", "DELETE"],
      allowedHeaders: ["Content-Type", "Authorization", "authorization", "refreshtoken"],
    });
    await fastify.register(websocket);

    if (env.environment === "production") {
      // await fastify.register(require("@fastify/under-pressure"), {
      //   maxEventLoopDelay: 1000,
      //   maxHeapUsedBytes: 100000000,
      //   maxRssBytes: 100000000,
      //   maxEventLoopUtilization: 0.98,
      //   message: "Estamos sobrecarregados!",
      //   retryAfter: 50,
      // });
    }
    await fastify.register(fastifyRequestContextPlugin, {
      hook: "onRequest",
      defaultStoreValues: {
        user: { insertedId: "system" },
      },
    });
    await fastify.register(require("@fastify/mongodb"), {
      forceClose: true,
      client,
    });
    fastify.register(fastifySwagger, {
      openapi: {
        openapi: "3.0.0",
        info: {
          title: "CrazyStack Node.js",
          description: "Testing the Fastify swagger API",
          version: "0.1.0",
        },
        components: {
          securitySchemes: {
            bearerAuth: {
              type: "http",
              scheme: "bearer",
              bearerFormat: "JWT",
            },
          },
        },
      },
    });

    if (env.environment !== "production") {
      fastify.register(fastifySwaggerUI, {
        routePrefix: "/docs",
      });
    }
    for (const route of routes) {
      fastify.register(route, { prefix: "/api" });
    }
    return fastify;
  } catch (error) {
    await closePool();
    fastify.log.error(describeError(error));
    process.exit(1);
  }
};
const EXPIRATION_INTERVAL = 60 * 1000;
let messaging: ReturnType<typeof startMessaging> | null = null;
let expirationTimer: NodeJS.Timeout | undefined;
const report = (text: string) => (error: any) =>
  console.error(`${text}:`, describeError(error));
// Run the server!
const start = async () => {
  try {
    const fastifyInstance = await makeFastifyInstance(
      env.database !== "mongodb" ? {} : null
    );
    if (!fastifyInstance) return;
    const brokerMessagingConsumers = [
      updatePositionConsumer,
      routeDriverFinishedConsumer,
      newOwnerConsumer,
      emailConsumer,
      resendEmailVerificationConsumer,
    ];
    const gracefulServer = GracefulServer(fastifyInstance.server);
    gracefulServer.on(GracefulServer.READY, () => {
      console.log("O pai ta on");
    });
    gracefulServer.on(GracefulServer.SHUTTING_DOWN, () => {
      clearInterval(expirationTimer);
      (messaging?.stop() ?? Promise.resolve())
        .catch(report("Error disconnecting the broker"))
        .then(closePool)
        .catch(report("Error disconnecting the database"));
      console.log("O pai ta ficando off");
    });
    gracefulServer.on(GracefulServer.SHUTDOWN, (error: any) => {
      console.log("O pai ta off porque", error.message);
    });
    const port: any = env?.port ?? 3000;
    await fastifyInstance.listen({ port, host: "0.0.0.0" });
    fastifyInstance.log.info(`server listening on ${port}`);
    gracefulServer.setReady();
    fastifyInstance.swagger();
    messaging = startMessaging(brokerMessagingConsumers);
    const expireRequests = makeExpireRequestsFactory();
    // Safe with several instances: each request only leaves the waiting status once
    expirationTimer = setInterval(
      () => expireRequests().catch(report("Error expiring the requests")),
      EXPIRATION_INTERVAL
    );
  } catch (err) {
    report("The API could not start")(err);
    await closePool();
    process.exit(1);
  }
};
if (env.environment === "production") {
  start();
}
