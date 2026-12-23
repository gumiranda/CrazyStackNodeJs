import { numberFields } from "@/application/helpers/utils/numberFields";

const text = { type: "string" };
const bool = { type: "boolean" };
const int = { type: "integer" };
const num = { type: "number" };
const ID = "([0-9a-fA-F]{24}|[0-9a-fA-F-]{36})";
export const idsSchema = { type: "string", pattern: `^${ID}(,${ID})*$` };

type ListFilters = Record<string, { type: string; pattern?: string }>;

const period = { initDate: text, endDate: text };
const base = { _id: text, createdById: text };
const named = { ...base, name: text, active: bool };

/**
 * Allowlist of what each public list can be filtered and sorted by.
 * Never add credentials or personal data (password, token, cpf, cnpj, email, phone, taxID):
 * a filter on a hidden field leaks it through `total`, even if the field is not returned.
 */
export const listFilters = {
  Appointment: {
    ...named,
    ...period,
    serviceId: text,
    ownerId: text,
    clientId: text,
    requestId: text,
    clientUserId: text,
    professionalId: text,
    createdForId: text,
    haveDelivery: bool,
    haveRecurrence: bool,
    haveFidelity: bool,
    haveRide: bool,
    cancelled: bool,
    type: text,
    status: int,
  },
  Category: named,
  CategoryPlace: named,
  Charge: { ...named, status: text, value: num, correlationID: text },
  Client: {
    ...named,
    userId: text,
    ownerId: text,
    myOwnerId: text,
    appointmentsTotal: int,
  },
  Customer: { ...named, correlationID: text },
  Fidelity: { ...named, ownerId: text, requestId: text, clientId: text, points: num },
  Follow: { ...base, userId: text },
  MapRoute: { ...named, distance: num, duration: num },
  Order: {
    ...named,
    paymentForm: text,
    orderPaidByClient: bool,
    comissionPaidByOwner: bool,
    comissionValue: num,
    totalValue: num,
    professionalId: text,
    ownerId: text,
    requestId: text,
    clientId: text,
    haveFidelity: bool,
    haveDelivery: bool,
    appointmentDate: text,
  },
  Owner: {
    ...named,
    haveDelivery: bool,
    typeTax: text,
    appointmentsTotal: int,
    ratingsTotal: int,
    minimumTimeForReSchedule: int,
  },
  Photo: { ...base, active: bool, provider: text },
  Place: { ...named, ownerId: text, categoryPlaceId: text },
  Product: { ...named, quantity: num },
  Rating: { ...named, ratingType: text },
  RatingResult: {
    ...named,
    ratingId: text,
    requestId: text,
    ratingType: text,
    ratingForId: text,
  },
  Recurrence: {
    ...named,
    ...period,
    type: int,
    accept: bool,
    professionalId: text,
    requestId: text,
    clientId: text,
    ownerId: text,
    serviceId: text,
  },
  Request: {
    ...named,
    ...period,
    serviceId: text,
    ownerId: text,
    clientId: text,
    clientUserId: text,
    professionalId: text,
    createdForId: text,
    status: int,
    read: bool,
    haveDelivery: bool,
    haveRecurrence: bool,
    haveFidelity: bool,
    haveRide: bool,
  },
  Ride: { ...named, ...period, requestId: text, driverUserType: text, status: int },
  RouteDriver: { ...named, routeId: text, status: text },
  ScheduleBlock: { ...base, ...period, name: text, ownerId: text, professionalId: text },
  Service: {
    ...named,
    categoryId: text,
    productId: text,
    price: num,
    finalPrice: num,
    promotionalPrice: num,
    comission: num,
    duration: int,
    productsQuantityNeeded: num,
    appointmentsTotal: int,
    havePromotionalPrice: bool,
    hasFidelityGenerator: bool,
    canPayWithFidelityPoints: bool,
  },
  Subscription: { ...named, globalID: text },
  Transaction: { ...base, event: text },
  Trend: { _id: text, hashtag: text, counter: int },
  Tweet: { ...base, tweetId: text, userSlug: text },
  Tweetlike: { ...base, tweetId: text, userSlug: text },
  User: {
    ...named,
    role: text,
    slug: text,
    ownerId: text,
    myOwnerId: text,
    photoId: text,
    serviceIds: idsSchema,
    city: text,
    uf: text,
    appointmentsTotal: int,
  },
} as const satisfies Record<string, ListFilters>;

const NUMBER_OPERATORS = ["gt", "gte", "lt", "lte", "ne"];

/**
 * Closed querystring for `loadByPage` routes: only the entity's own allowlist can be
 * filtered or sorted, and partial text search exists for `name` only.
 */
export const listQuerySchema = (
  filters: ListFilters,
  extraProperties: Record<string, any> = {}
) => {
  const fields = Object.keys(filters);
  const properties: Record<string, any> = {
    ...filters,
    page: { type: "integer", minimum: 1 },
    limitPerPage: { type: "integer", minimum: 1, maximum: 1000 },
    sortBy: { type: "string", enum: [...fields, "createdAt", "updatedAt"] },
    typeSort: { type: "string" },
    ...extraProperties,
  };
  if (fields.includes("name")) {
    properties.nametextregex = { type: "string", minLength: 1, maxLength: 100 };
  }
  for (const field of fields.filter((name) => numberFields.includes(name))) {
    for (const operator of NUMBER_OPERATORS) {
      properties[`${field}operator${operator}`] = { type: "number" };
    }
  }
  for (const field of fields.filter((name) => ["initDate", "endDate"].includes(name))) {
    properties[`isPast${field}`] = { type: "string" };
    properties[`isFuture${field}`] = { type: "string" };
  }
  return {
    type: "object",
    additionalProperties: false,
    properties,
    required: ["page"],
  };
};
