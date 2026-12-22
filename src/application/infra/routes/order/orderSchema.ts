import { idSchema } from "@/application/types/id";
import { listFilters, listQuerySchema } from "../listQuerySchema";

const bodyAddOrderJsonSchema = {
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
const addOrderResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
  },
};
export const addOrderPostSchema = {
  schema: {
    body: bodyAddOrderJsonSchema,
    response: { 200: addOrderResponse },
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
  },
};

const queryStringJsonLoadOrderSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
const loadOrderResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
  },
};
export const loadOrderGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadOrderSchema,
    response: {
      200: loadOrderResponse,
    },
  },
};
const deleteOrderResponse = { type: "boolean" };
const queryStringJsonDeleteOrderSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
export const deleteOrderSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonDeleteOrderSchema,
    response: {
      200: deleteOrderResponse,
    },
  },
};
const queryStringJsonUpdateOrderSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
  },
  required: ["_id"],
};
const updateOrderResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    createdById: { type: "string" },
  },
};
const updateOrderBody = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: { type: "string" },
    percentageAdopted: { type: "number" },
    paymentForm: { type: "string" },
    orderPaidByClient: { type: "boolean" },
    comissionPaidByOwner: { type: "boolean" },
    comissionValue: { type: "number" },
    totalValue: { type: "number" },
    extraCost: { type: "number" },
    normalCost: { type: "number" },
    haveFidelity: { type: "boolean" },
    haveDelivery: { type: "boolean" },
    pointsUsed: { type: "number" },
    appointmentDate: { type: "string" },
  },
};
export const updateOrderSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonUpdateOrderSchema,
    body: updateOrderBody,
    response: {
      200: updateOrderResponse,
    },
  },
};
const queryStringJsonLoadOrderByPageSchema = listQuerySchema(listFilters.Order);
const loadOrderByPageResponse = {
  type: "object",
  properties: {
    orders: {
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
export const loadOrderByPageGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadOrderByPageSchema,
    response: {
      200: loadOrderByPageResponse,
    },
  },
};
