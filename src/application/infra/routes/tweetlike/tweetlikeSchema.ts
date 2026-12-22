import { idSchema } from "@/application/types/id";
import { listFilters, listQuerySchema } from "../listQuerySchema";

const bodyToggleTweetlikeJsonSchema = {
  type: "object",
  required: ["userSlug", "tweetId"],
  properties: {
    userSlug: { type: "string" },
    tweetId: { type: "string" },
  },
};
const headersJsonSchema = {
  type: "object",
  properties: {
    authorization: { type: "string" },
  },
  required: ["authorization"],
};
const toggleTweetlikeResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    userSlug: { type: "string" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
    tweetId: { type: "string" },
  },
};
export const toggleTweetlikePostSchema = {
  schema: {
    body: bodyToggleTweetlikeJsonSchema,
    response: { 200: toggleTweetlikeResponse },
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
  },
};

const queryStringJsonLoadTweetlikeSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
const loadTweetlikeResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    userSlug: { type: "string" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
    tweetId: { type: "string" },
  },
};
export const loadTweetlikeGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadTweetlikeSchema,
    response: {
      200: loadTweetlikeResponse,
    },
  },
};
const deleteTweetlikeResponse = { type: "boolean" };
const queryStringJsonDeleteTweetlikeSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
export const deleteTweetlikeSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonDeleteTweetlikeSchema,
    response: {
      200: deleteTweetlikeResponse,
    },
  },
};
const queryStringJsonUpdateTweetlikeSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
const updateTweetlikeResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    userSlug: { type: "string" },
    createdById: { type: "string" },
    tweetId: { type: "string" },
  },
};
const updateTweetlikeBody = {
  type: "object",
  additionalProperties: false,
  properties: {
    userSlug: { type: "string" },
    tweetId: { type: "string" },
  },
};
export const updateTweetlikeSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonUpdateTweetlikeSchema,
    body: updateTweetlikeBody,
    response: {
      200: updateTweetlikeResponse,
    },
  },
};
const queryStringJsonLoadTweetlikeByPageSchema = listQuerySchema(listFilters.Tweetlike);
const loadTweetlikeByPageResponse = {
  type: "object",
  properties: {
    tweetlikes: {
      type: "array",
      maxItems: 10,
      items: {
        type: "object",
        properties: {
          _id: idSchema,
          userSlug: { type: "string" },
          active: { type: "boolean" },
          createdById: { type: "string" },
          createdAt: { type: "string" },
          tweetId: { type: "string" },
        },
      },
    },
    total: { type: "integer" },
  },
};
export const loadTweetlikeByPageGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadTweetlikeByPageSchema,
    response: {
      200: loadTweetlikeByPageResponse,
    },
  },
};
