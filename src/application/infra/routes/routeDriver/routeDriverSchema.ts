import { idSchema } from "@/application/types/id";
import { listFilters, listQuerySchema } from "../listQuerySchema";

const bodyAddRouteDriverJsonSchema = {
  type: "object",
  required: ["name", "status", "routeId", "points"],
  properties: {
    name: { type: "string" },
    routeId: idSchema,
    status: { type: "string" },
    points: {},
  },
};
const headersJsonSchema = {
  type: "object",
  properties: {
    authorization: { type: "string" },
  },
  required: ["authorization"],
};
const addRouteDriverResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    routeId: idSchema,
    status: { type: "string" },
    points: {},
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
  },
};
export const addRouteDriverPostSchema = {
  schema: {
    body: bodyAddRouteDriverJsonSchema,
    response: { 200: addRouteDriverResponse },
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
  },
};

const queryStringJsonLoadRouteDriverSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
const loadRouteDriverResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    routeId: idSchema,
    status: { type: "string" },
    points: {},
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
  },
};
export const loadRouteDriverGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadRouteDriverSchema,
    response: {
      200: loadRouteDriverResponse,
    },
  },
};
const deleteRouteDriverResponse = { type: "boolean" };
const queryStringJsonDeleteRouteDriverSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
export const deleteRouteDriverSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonDeleteRouteDriverSchema,
    response: {
      200: deleteRouteDriverResponse,
    },
  },
};
const queryStringJsonUpdateRouteDriverSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    routeId: { type: "string" },
    _id: { type: "string" },
    lat: { type: "number" },
    lng: { type: "number" },
  },
  required: ["routeId", "_id"],
};

const updateRouteDriverBody = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: { type: "string" },
    status: { type: "string" },
  },
};
export const updateRouteDriverSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonUpdateRouteDriverSchema,
    body: updateRouteDriverBody,
    // response: {
    //   200: updateRouteDriverResponse,
    // },
  },
};
const queryStringJsonLoadRouteDriverByPageSchema = listQuerySchema(
  listFilters.RouteDriver
);
const loadRouteDriverByPageResponse = {
  type: "object",
  properties: {
    routeDrivers: {
      type: "array",
      maxItems: 10,
      items: {
        type: "object",
        properties: {
          _id: idSchema,
          name: { type: "string" },
          status: { type: "string" },
          routeId: idSchema,
          active: { type: "boolean" },
          createdById: { type: "string" },
          createdAt: { type: "string" },
        },
      },
    },
    total: { type: "integer" },
  },
};
export const loadRouteDriverByPageGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadRouteDriverByPageSchema,
    response: {
      200: loadRouteDriverByPageResponse,
    },
  },
};
