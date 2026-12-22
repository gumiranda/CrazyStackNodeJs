import { idSchema } from "@/application/types/id";
import { listFilters, listQuerySchema } from "../listQuerySchema";

const bodyAddFidelityJsonSchema = {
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
const addFidelityResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
  },
};
export const addFidelityPostSchema = {
  schema: {
    body: bodyAddFidelityJsonSchema,
    response: { 200: addFidelityResponse },
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
  },
};

const queryStringJsonLoadFidelitySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
const loadFidelityResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
  },
};
export const loadFidelityGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadFidelitySchema,
    response: {
      200: loadFidelityResponse,
    },
  },
};
const deleteFidelityResponse = { type: "boolean" };
const queryStringJsonDeleteFidelitySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
export const deleteFidelitySchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonDeleteFidelitySchema,
    response: {
      200: deleteFidelityResponse,
    },
  },
};
const queryStringJsonUpdateFidelitySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
const updateFidelityResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    createdById: { type: "string" },
  },
};
const updateFidelityBody = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: { type: "string" },
    points: { type: "number" },
  },
};
export const updateFidelitySchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonUpdateFidelitySchema,
    body: updateFidelityBody,
    response: {
      200: updateFidelityResponse,
    },
  },
};
const queryStringJsonLoadFidelityByPageSchema = listQuerySchema(listFilters.Fidelity);
const loadFidelityByPageResponse = {
  type: "object",
  properties: {
    fidelitys: {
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
export const loadFidelityByPageGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadFidelityByPageSchema,
    response: {
      200: loadFidelityByPageResponse,
    },
  },
};
