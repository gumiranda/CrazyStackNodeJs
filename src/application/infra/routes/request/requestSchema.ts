import { idSchema } from "@/application/types/id";
import { listFilters, listQuerySchema } from "../listQuerySchema";

const serviceIdsSchema = { type: "array", items: idSchema, maxItems: 10 };

const bodyAddRequestJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "message",
    "serviceId",
    "ownerId",
    "clientId",
    "clientUserId",
    "professionalId",
    "createdForId",
    "endDate",
    "initDate",
    "haveDelivery",
    "haveRecurrence",
    "haveFidelity",
    "haveRide",
    "status",
    "duration",
  ],
  properties: {
    message: { type: "string" },
    duration: { type: "number" },
    serviceId: idSchema,
    serviceIds: serviceIdsSchema,
    ownerId: idSchema,
    clientId: idSchema,
    clientUserId: idSchema,
    professionalId: idSchema,
    createdForId: idSchema,
    endDate: { type: "string" },
    initDate: { type: "string" },
    haveDelivery: { type: "boolean" },
    haveRecurrence: { type: "boolean" },
    haveFidelity: { type: "boolean" },
    haveRide: { type: "boolean" },
    serviceName: { type: "string" },
    professionalName: { type: "string" },
    clientName: { type: "string" },
    ownerName: { type: "string" },
    status: { type: "integer" },
    name: { type: "string" },
    push: { type: "boolean" },
    email: { type: "boolean" },
    ride: { type: "object" },
    recurrence: { type: "object" },
  },
};
const headersJsonSchema = {
  type: "object",
  properties: {
    authorization: { type: "string" },
  },
  required: ["authorization"],
};
const addRequestResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    message: { type: "string" },
    duration: { type: "number" },
    serviceId: idSchema,
    serviceIds: serviceIdsSchema,
    ownerId: idSchema,
    clientId: idSchema,
    clientUserId: idSchema,
    professionalId: idSchema,
    createdForId: idSchema,
    endDate: { type: "string" },
    initDate: { type: "string" },
    haveDelivery: { type: "boolean" },
    haveRecurrence: { type: "boolean" },
    haveFidelity: { type: "boolean" },
    haveRide: { type: "boolean" },
    serviceName: { type: "string" },
    professionalName: { type: "string" },
    clientName: { type: "string" },
    ownerName: { type: "string" },
    status: { type: "integer" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
  },
};
export const addRequestPostSchema = {
  schema: {
    body: bodyAddRequestJsonSchema,
    response: { 200: addRequestResponse },
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
  },
};

const queryStringJsonLoadRequestSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
const loadRequestResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    message: { type: "string" },
    duration: { type: "number" },
    serviceId: idSchema,
    serviceIds: serviceIdsSchema,
    ownerId: idSchema,
    clientId: idSchema,
    clientUserId: idSchema,
    professionalId: idSchema,
    createdForId: idSchema,
    endDate: { type: "string" },
    initDate: { type: "string" },
    haveDelivery: { type: "boolean" },
    haveRecurrence: { type: "boolean" },
    haveFidelity: { type: "boolean" },
    haveRide: { type: "boolean" },
    serviceName: { type: "string" },
    professionalName: { type: "string" },
    clientName: { type: "string" },
    ownerName: { type: "string" },
    status: { type: "integer" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
  },
};
export const loadRequestGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadRequestSchema,
    response: {
      200: loadRequestResponse,
    },
  },
};
const deleteRequestResponse = { type: "boolean" };
const queryStringJsonDeleteRequestSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
export const deleteRequestSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonDeleteRequestSchema,
    response: {
      200: deleteRequestResponse,
    },
  },
};
const queryStringJsonUpdateRequestSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
const updateRequestResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    message: { type: "string" },
    duration: { type: "number" },
    serviceId: idSchema,
    serviceIds: serviceIdsSchema,
    ownerId: idSchema,
    clientId: idSchema,
    clientUserId: idSchema,
    professionalId: idSchema,
    createdForId: idSchema,
    endDate: { type: "string" },
    initDate: { type: "string" },
    haveDelivery: { type: "boolean" },
    haveRecurrence: { type: "boolean" },
    haveFidelity: { type: "boolean" },
    haveRide: { type: "boolean" },
    serviceName: { type: "string" },
    professionalName: { type: "string" },
    clientName: { type: "string" },
    ownerName: { type: "string" },
    status: { type: "integer" },
    createdById: { type: "string" },
  },
};
// Who takes part in the request (owner, client, creator) cannot change after it is created
const updateRequestBody = {
  type: "object",
  additionalProperties: false,
  properties: {
    message: { type: "string" },
    duration: { type: "number" },
    serviceId: idSchema,
    serviceIds: serviceIdsSchema,
    professionalId: idSchema,
    endDate: { type: "string" },
    initDate: { type: "string" },
    haveDelivery: { type: "boolean" },
    haveRecurrence: { type: "boolean" },
    haveFidelity: { type: "boolean" },
    haveRide: { type: "boolean" },
    serviceName: { type: "string" },
    professionalName: { type: "string" },
    clientName: { type: "string" },
    ownerName: { type: "string" },
    status: { type: "integer" },
    order: { type: "object" },
    fidelity: { type: "object" },
    ride: { type: "object" },
    recurrence: { type: "object" },
  },
};
export const updateRequestSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonUpdateRequestSchema,
    body: updateRequestBody,
    response: {
      200: updateRequestResponse,
    },
  },
};
const queryStringJsonLoadRequestByPageSchema = listQuerySchema(listFilters.Request);
const loadRequestByPageResponse = {
  type: "object",
  properties: {
    requests: {
      type: "array",
      maxItems: 10,
      items: {
        type: "object",
        properties: {
          _id: idSchema,
          message: { type: "string" },
          duration: { type: "number" },
          serviceId: idSchema,
          serviceIds: serviceIdsSchema,
          ownerId: idSchema,
          clientId: idSchema,
          clientUserId: idSchema,
          professionalId: idSchema,
          createdForId: idSchema,
          endDate: { type: "string" },
          initDate: { type: "string" },
          haveDelivery: { type: "boolean" },
          haveRecurrence: { type: "boolean" },
          haveFidelity: { type: "boolean" },
          haveRide: { type: "boolean" },
          serviceName: { type: "string" },
          professionalName: { type: "string" },
          clientName: { type: "string" },
          ownerName: { type: "string" },
          status: { type: "integer" },
          active: { type: "boolean" },
          createdById: { type: "string" },
          createdAt: { type: "string" },
        },
      },
    },
    total: { type: "integer" },
  },
};
export const loadRequestByPageGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadRequestByPageSchema,
    response: {
      200: loadRequestByPageResponse,
    },
  },
};
