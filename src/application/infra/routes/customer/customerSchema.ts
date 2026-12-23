import { idSchema } from "@/application/types/id";
import { listFilters, listQuerySchema } from "../listQuerySchema";

const pagarmeCustomer = {
  type: "object",
  properties: {
    phones: {
      type: "object",
      properties: {
        home_phone: {},
        mobile_phone: {},
      },
      required: ["home_phone", "mobile_phone"],
    },
    birthdate: { type: "string" },
    gender: { type: "string", enum: ["male", "female"] },
    type: { type: "string", enum: ["individual", "company"] },
    document_type: { type: "string", enum: ["CPF", "CNPJ", "PASSPORT"] },
    document: { type: "string" },
    code: { type: "string" },
    address: {
      type: "object",
      properties: {
        zip_code: { type: "string" },
        line_1: { type: "string" },
        line_2: { type: "string" },
        city: { type: "string" },
        state: { type: "string" },
        country: { type: "string" },
      },
      required: [],
    },
    metadata: { type: "string" },
  },
  required: [],
};
const bodyAddCustomerJsonSchema = {
  type: "object",
  // Closed: the whole body goes to the payment gateway
  additionalProperties: false,
  required: ["name", "email", "cpf", "phone", "correlationID"],
  properties: {
    name: { type: "string" },
    email: { type: "string" },
    phone: { type: "string" },
    cpf: { type: "string" },
    correlationID: { type: "string" },
    taxID: { type: "string" },
    address: { type: "object" },
    description: { type: "string" },
    pagarmeCustomer,
  },
};
const headersJsonSchema = {
  type: "object",
  properties: {
    authorization: { type: "string" },
  },
  required: ["authorization"],
};
const addCustomerResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
    email: { type: "string" },
    phone: { type: "string" },
    cpf: { type: "string" },
    correlationID: { type: "string" },
    gatewayDetails: {},
    error: {},
    pagarmeCustomer,
  },
};
export const addCustomerPostSchema = {
  schema: {
    body: bodyAddCustomerJsonSchema,
    response: { 200: addCustomerResponse },
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
  },
};

const queryStringJsonLoadCustomerSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    correlationID: { type: "string" },
  },
  required: ["correlationID"],
};
const loadCustomerResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
    email: { type: "string" },
    phone: { type: "string" },
    cpf: { type: "string" },
    correlationID: { type: "string" },
    gatewayDetails: {},
    pagarmeCustomer,
  },
};
export const loadCustomerGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadCustomerSchema,
    response: {
      200: loadCustomerResponse,
    },
  },
};
const deleteCustomerResponse = { type: "boolean" };
const queryStringJsonDeleteCustomerSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: { type: "string" },
  },
  required: ["_id"],
};
export const deleteCustomerSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonDeleteCustomerSchema,
    response: {
      200: deleteCustomerResponse,
    },
  },
};
const queryStringJsonUpdateCustomerSchema = {
  type: "object",
  additionalProperties: false,
  properties: { correlationID: { type: "string" } },
  required: ["correlationID"],
};
const updateCustomerResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    name: { type: "string" },
    createdById: { type: "string" },
    email: { type: "string" },
    phone: { type: "string" },
    cpf: { type: "string" },
    correlationID: { type: "string" },
    gatewayDetails: {},
    pagarmeCustomer,
  },
};
const updateCustomerBody = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: { type: "string" },
  },
};
export const updateCustomerSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonUpdateCustomerSchema,
    body: updateCustomerBody,
    response: {
      200: updateCustomerResponse,
    },
  },
};
const queryStringJsonLoadCustomerByPageSchema = listQuerySchema(listFilters.Customer);
const loadCustomerByPageResponse = {
  type: "object",
  properties: {
    customers: {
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
          email: { type: "string" },
          phone: { type: "string" },
          cpf: { type: "string" },
          correlationID: { type: "string" },
          gatewayDetails: {},
          pagarmeCustomer,
        },
      },
    },
    total: { type: "integer" },
  },
};
export const loadCustomerByPageGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadCustomerByPageSchema,
    response: {
      200: loadCustomerByPageResponse,
    },
  },
};
