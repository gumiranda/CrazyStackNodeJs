import { idSchema } from "@/application/types/id";
import { listFilters, listQuerySchema } from "../listQuerySchema";

const bodyAddRideJsonSchema = {
  type: "object",
  required: ["name"],
  properties: {
    name: { type: "string" },
  },
};
const headersJsonSchema = {
  type: "object",
  properties: {
    authorization: { type: "string" },
  },
  required: ["authorization"],
};
const addRideResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
  },
};
export const addRidePostSchema = {
  schema: {
    body: bodyAddRideJsonSchema,
    response: { 200: addRideResponse },
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
  },
};

const queryStringJsonLoadRideSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
const loadRideResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
  },
};
export const loadRideGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadRideSchema,
    response: {
      200: loadRideResponse,
    },
  },
};
const deleteRideResponse = { type: "boolean" };
const queryStringJsonDeleteRideSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
export const deleteRideSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonDeleteRideSchema,
    response: {
      200: deleteRideResponse,
    },
  },
};
const queryStringJsonUpdateRideSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
const updateRideResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    createdById: { type: "string" },
  },
};
const updateRideBody = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: { type: "string" },
    driverUserType: { type: "string" },
    origin: {},
    destiny: {},
    status: { type: "number" },
    distance: { type: "number" },
    distanceTime: { type: "number" },
    maxCostEstimated: { type: "number" },
    minCostEstimated: { type: "number" },
    finalCost: { type: "number" },
    costDefinedByOwner: { type: "number" },
    initDate: { type: "string" },
    endDateEstimated: { type: "string" },
    endDate: { type: "string" },
  },
};
export const updateRideSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonUpdateRideSchema,
    body: updateRideBody,
    response: {
      200: updateRideResponse,
    },
  },
};
const queryStringJsonLoadRideByPageSchema = listQuerySchema(listFilters.Ride);
const loadRideByPageResponse = {
  type: "object",
  properties: {
    rides: {
      type: "array",
      maxItems: 10,
      items: {
        type: "object",
        properties: {
          _id: idSchema,
          name: { type: "string" },
          active: { type: "boolean" },
          createdById: { type: "string" },
          createdAt: { type: "string" },
        },
      },
    },
    total: { type: "integer" },
  },
};
export const loadRideByPageGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadRideByPageSchema,
    response: {
      200: loadRideByPageResponse,
    },
  },
};
