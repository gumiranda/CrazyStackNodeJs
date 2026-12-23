import { idSchema } from "@/application/types/id";
import { listFilters, listQuerySchema } from "../listQuerySchema";

const headersJsonSchema = {
  type: "object",
  properties: { authorization: { type: "string" } },
  required: ["authorization"],
};
const hourSchema = { type: "string", pattern: "^(([01]?\\d|2[0-3]):[0-5]\\d|24:00)$" };
const weekDaysSchema = {
  type: "array",
  maxItems: 7,
  uniqueItems: true,
  items: {
    type: "string",
    enum: ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"],
  },
};
const scheduleBlockResponse = {
  type: "object",
  nullable: true,
  properties: {
    _id: idSchema,
    name: { type: "string" },
    ownerId: idSchema,
    professionalId: { type: "string", nullable: true },
    initDate: { type: "string" },
    endDate: { type: "string" },
    hourStart: { type: "string", nullable: true },
    hourEnd: { type: "string", nullable: true },
    weekDays: { type: "array", nullable: true, items: { type: "string" } },
    createdById: idSchema,
    createdAt: { type: "string" },
  },
};
export const addScheduleBlockPostSchema = {
  schema: {
    body: {
      type: "object",
      additionalProperties: false,
      required: ["name", "ownerId", "initDate", "endDate"],
      properties: {
        name: { type: "string", minLength: 1, maxLength: 255 },
        ownerId: idSchema,
        professionalId: idSchema,
        initDate: { type: "string", format: "date-time" },
        endDate: { type: "string", format: "date-time" },
        hourStart: hourSchema,
        hourEnd: hourSchema,
        weekDays: weekDaysSchema,
      },
    },
    response: { 200: scheduleBlockResponse },
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
  },
};
export const deleteScheduleBlockSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: {
      type: "object",
      additionalProperties: false,
      properties: { _id: idSchema },
      required: ["_id"],
    },
    response: { 200: { type: "boolean" } },
  },
};
export const loadScheduleBlockByPageGetSchema = {
  schema: {
    headers: headersJsonSchema,
    security: [{ bearerAuth: [] }],
    querystring: listQuerySchema(listFilters.ScheduleBlock),
    response: {
      200: {
        type: "object",
        properties: {
          scheduleBlocks: { type: "array", items: scheduleBlockResponse },
          total: { type: "integer" },
        },
      },
    },
  },
};
