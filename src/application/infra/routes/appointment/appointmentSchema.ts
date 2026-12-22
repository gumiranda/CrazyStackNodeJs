import { idSchema } from "@/application/types/id";
import { listFilters, listQuerySchema } from "../listQuerySchema";

const bodyAddAppointmentJsonSchema = {
  type: "object",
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
    "type",
    "requestId",
    "status",
  ],
  properties: {
    message: { type: "string" },
    serviceId: idSchema,
    ownerId: idSchema,
    clientId: idSchema,
    requestId: idSchema,
    clientUserId: idSchema,
    professionalId: idSchema,
    createdForId: idSchema,
    endDate: { type: "string" },
    initDate: { type: "string" },
    haveDelivery: { type: "boolean" },
    haveRecurrence: { type: "boolean" },
    haveFidelity: { type: "boolean" },
    haveRide: { type: "boolean" },
    type: { type: "string" },
    status: { type: "integer" },
  },
};
const headersJsonSchema = {
  type: "object",
  properties: {
    authorization: { type: "string" },
  },
  required: ["authorization"],
};
const addAppointmentResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    message: { type: "string" },
    serviceId: idSchema,
    ownerId: idSchema,
    clientId: idSchema,
    requestId: idSchema,
    clientUserId: idSchema,
    professionalId: idSchema,
    createdForId: idSchema,
    endDate: { type: "string" },
    initDate: { type: "string" },
    haveDelivery: { type: "boolean" },
    haveRecurrence: { type: "boolean" },
    haveFidelity: { type: "boolean" },
    haveRide: { type: "boolean" },
    type: { type: "string" },
    status: { type: "integer" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
  },
};
export const addAppointmentPostSchema = {
  schema: {
    body: bodyAddAppointmentJsonSchema,
    response: { 200: addAppointmentResponse },
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
  },
};

const queryStringJsonLoadAppointmentSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
    requestId: idSchema,
  },
  required: ["requestId"],
};
const loadAppointmentResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    message: { type: "string" },
    serviceId: idSchema,
    ownerId: idSchema,
    clientId: idSchema,
    requestId: idSchema,
    clientUserId: idSchema,
    professionalId: idSchema,
    createdForId: idSchema,
    endDate: { type: "string" },
    initDate: { type: "string" },
    haveDelivery: { type: "boolean" },
    haveRecurrence: { type: "boolean" },
    haveFidelity: { type: "boolean" },
    haveRide: { type: "boolean" },
    type: { type: "string" },
    status: { type: "integer" },
    active: { type: "boolean" },
    createdById: { type: "string" },
    createdAt: { type: "string" },
  },
};
export const loadAppointmentGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadAppointmentSchema,
    response: {
      200: loadAppointmentResponse,
    },
  },
};

const queryStringJsonloadAvailableTimesSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    professionalId: idSchema,
    serviceId: idSchema,
    ownerId: idSchema,
    date: { type: "string" },
  },
  required: ["professionalId", "date", "serviceId", "ownerId"],
};
const loadAvailableTimesResponse = {
  type: "object",
  nullable: true,
  properties: {
    timeAvailableProfessional: { type: "array" },
    timeAvailable: { type: "array" },
  },
};
export const loadAvailableTimesSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonloadAvailableTimesSchema,
    response: {
      200: loadAvailableTimesResponse,
    },
  },
};
const deleteAppointmentResponse = { type: "boolean" };
const queryStringJsonDeleteAppointmentSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
    requestId: idSchema,
  },
  required: ["requestId"],
};
export const deleteAppointmentSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonDeleteAppointmentSchema,
    response: {
      200: deleteAppointmentResponse,
    },
  },
};
const queryStringJsonUpdateAppointmentSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    _id: idSchema,
    requestId: idSchema,
  },
  required: ["requestId"],
};
const updateAppointmentResponse = {
  type: "object",
  properties: {
    _id: idSchema,
    message: { type: "string" },
    serviceId: idSchema,
    ownerId: idSchema,
    clientId: idSchema,
    requestId: idSchema,
    clientUserId: idSchema,
    professionalId: idSchema,
    createdForId: idSchema,
    endDate: { type: "string" },
    initDate: { type: "string" },
    haveDelivery: { type: "boolean" },
    haveRecurrence: { type: "boolean" },
    haveFidelity: { type: "boolean" },
    haveRide: { type: "boolean" },
    type: { type: "string" },
    status: { type: "integer" },
    createdById: { type: "string" },
  },
};
const updateAppointmentBody = {
  type: "object",
  properties: {
    message: { type: "string" },
    serviceId: idSchema,
    ownerId: idSchema,
    clientId: idSchema,
    requestId: idSchema,
    clientUserId: idSchema,
    professionalId: idSchema,
    createdForId: idSchema,
    endDate: { type: "string" },
    initDate: { type: "string" },
    haveDelivery: { type: "boolean" },
    haveRecurrence: { type: "boolean" },
    haveFidelity: { type: "boolean" },
    haveRide: { type: "boolean" },
    type: { type: "string" },
    status: { type: "integer" },
  },
};
export const updateAppointmentSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonUpdateAppointmentSchema,
    body: updateAppointmentBody,
    response: {
      200: updateAppointmentResponse,
    },
  },
};
const queryStringJsonLoadAppointmentByPageSchema = listQuerySchema(listFilters.Appointment);
export const loadInvoiceSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: {
      type: "object",
      additionalProperties: false,
      properties: {
        initDate: { type: "string" },
        endDate: { type: "string" },
      },
      required: ["initDate", "endDate"],
    },
    response: {
      // 200: {
      //   type: "object",
      //   properties: {
      //     appointments: {
      //       type: "array",
      //       items: {
      //         type: "object",
      //         properties: {
      //           _id: { type: "string" },
      //           total: { type: "number" },
      //         },
      //       },
      //     },
      //   },
      // },
    },
  },
};
const loadAppointmentByPageResponse = {
  type: "object",
  properties: {
    appointments: {
      type: "array",
      maxItems: 10,
      items: {
        type: "object",
        properties: {
          _id: idSchema,
          message: { type: "string" },
          serviceId: idSchema,
          ownerId: idSchema,
          clientId: idSchema,
          requestId: idSchema,
          clientUserId: idSchema,
          professionalId: idSchema,
          createdForId: idSchema,
          endDate: { type: "string" },
          initDate: { type: "string" },
          haveDelivery: { type: "boolean" },
          haveRecurrence: { type: "boolean" },
          haveFidelity: { type: "boolean" },
          haveRide: { type: "boolean" },
          type: { type: "string" },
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
export const loadAppointmentByPageGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: queryStringJsonLoadAppointmentByPageSchema,
    response: {
      200: loadAppointmentByPageResponse,
    },
  },
};
