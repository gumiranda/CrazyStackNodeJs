import { idSchema } from "@/application/types/id";
import { listFilters, listQuerySchema } from "../listQuerySchema";

const bodyAddPhotoJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["key", "url", "provider", "expiresIn", "expiresInSeconds"],
  properties: {
    // Only the keys that the upload creates: who registers a key can read and delete the file
    key: {
      type: "string",
      pattern: "^uploads/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$",
    },
    url: { type: "string" },
    provider: { type: "string" },
    expiresIn: { type: "string" },
    expiresInSeconds: { type: "string" },
  },
};
const headersJsonSchema = {
  type: "object",
  properties: {
    authorization: { type: "string" },
  },
  required: ["authorization"],
};
const addPhotoResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    key: { type: "string" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
    url: { type: "string" },
    provider: { type: "string" },
    expiresIn: { type: "string" },
  },
};
export const addPhotoPostSchema = {
  schema: {
    body: bodyAddPhotoJsonSchema,
    response: { 200: addPhotoResponse },
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
  },
};

const queryStringJsonLoadPhotoSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
const loadPhotoResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    key: { type: "string" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
    url: { type: "string" },
    provider: { type: "string" },
    expiresIn: { type: "string" },
  },
};
export const loadPhotoGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadPhotoSchema,
    response: {
      200: loadPhotoResponse,
    },
  },
};
const deletePhotoResponse = { type: "boolean" };
const queryStringJsonDeletePhotoSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
export const deletePhotoSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonDeletePhotoSchema,
    response: {
      200: deletePhotoResponse,
    },
  },
};
const queryStringJsonLoadPhotoByPageSchema = listQuerySchema(listFilters.Photo);
const loadPhotoByPageResponse = {
  type: "object",
  properties: {
    photos: {
      type: "array",
      maxItems: 10,
      items: {
        type: "object",
        properties: {
          _id: idSchema,
          active: { type: "boolean" },
          createdById: { type: "string" },
          createdAt: { type: "string" },
          key: { type: "string" },
          url: { type: "string" },
          provider: { type: "string" },
          expiresIn: { type: "string" },
        },
      },
    },
    total: { type: "integer" },
  },
};
export const loadPhotoByPageGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadPhotoByPageSchema,
    response: {
      200: loadPhotoByPageResponse,
    },
  },
};
