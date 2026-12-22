import { randomUUID } from "crypto";
import { at, Client, insert, makeClient, requestBody, Salon } from "./scenario";

const PLACE = { name: "Centro", location: { lat: -5.79, lng: -35.2 } };
let sequence = 0;

/** What each entity needs to exist on both databases, besides its creator. */
const contents: Record<string, (context: any) => any> = {
  category: () => ({}),
  charge: ({ key }) => ({ value: 1, status: "ACTIVE", correlationID: key }),
  client: ({ ownerId, createdById }) => ({ ownerId, userId: createdById }),
  customer: ({ key }) => ({
    email: "customer@example.com",
    phone: "84999999999",
    taxID: { taxID: "00000000000", type: "BR:CPF" },
    correlationID: key,
  }),
  fidelity: ({ participants }) => ({ ...participants, points: 10 }),
  mapRoute: () => ({
    source: PLACE,
    destination: PLACE,
    distance: 1,
    duration: 1,
    directions: "{}",
  }),
  order: ({ participants }) => ({ ...participants, totalValue: 10 }),
  photo: () => ({
    url: "https://storage/file",
    key: `uploads/${randomUUID()}`,
    provider: "cloudflare_r2",
  }),
  place: ({ ownerId }) => ({ ownerId }),
  product: () => ({ quantity: 1 }),
  rating: () => ({ ratingType: "service", ratings: [{ value: 5 }] }),
  ratingResult: ({ requestId, ratingId, createdById }) => ({
    requestId,
    ratingId,
    ratingType: "service",
    ratingForId: createdById,
  }),
  recurrence: ({ participants, professionalId, serviceId }) => ({
    ...participants,
    professionalId,
    serviceId,
    accept: false,
    appointmentsWasInserted: false,
    frequency: 1,
    type: 0,
    initDate: at("12:00"),
    endDate: at("13:00"),
  }),
  ride: ({ requestId }) => ({
    requestId,
    driverUserType: "owner",
    origin: PLACE,
    destiny: PLACE,
    status: 0,
    distance: 1,
    distanceTime: 1,
    maxCostEstimated: 1,
    minCostEstimated: 1,
    finalCost: 1,
    initDate: at("12:00"),
    endDateEstimated: at("13:00"),
  }),
  routeDriver: ({ routeId }) => ({ routeId, points: [], status: "started" }),
  service: ({ categoryId }) => ({ categoryId, price: 1, comission: 1, duration: 30 }),
  subscription: ({ key }) => ({ value: 1, globalID: key }),
};
const IDENTIFIERS: Record<string, string> = {
  charge: "correlationID",
  customer: "correlationID",
  subscription: "globalID",
};

export const makeRequest = async (
  salon: Salon,
  client: Client,
  init = "12:00",
  end = "13:00"
) => {
  const ids = {
    serviceId: salon.service._id,
    ownerId: salon.ownerId,
    clientId: client.clientId,
    clientUserId: client._id,
    professionalId: salon.professional._id,
    createdForId: salon.owner._id,
  };
  return insert("request", {
    ...requestBody(salon, client, init, end),
    ...ids,
    active: true,
    createdById: client._id,
  });
};

/** A record of the salon, and the query string that identifies it in the routes. */
export const makeRecord = async (name: string, salon: Salon, data: any = {}) => {
  const createdById = data.createdById ?? salon.owner._id;
  const needsRequest = ["fidelity", "order", "ratingResult", "recurrence", "ride"];
  const client = needsRequest.includes(name) ? await makeClient(salon) : null;
  const request = client ? await makeRequest(salon, client) : null;
  const key = `${name}-${++sequence}`;
  const record = await insert(name, {
    ...(name === "photo" ? {} : { name: "original" }),
    createdById,
    active: true,
    ...contents[name]({
      key,
      createdById,
      ownerId: salon.ownerId,
      professionalId: salon.professional._id,
      serviceId: salon.service._id,
      categoryId: salon.category._id,
      requestId: request?._id,
      ratingId: name === "ratingResult" ? (await makeRecord("rating", salon))._id : null,
      routeId: name === "routeDriver" ? (await makeRecord("mapRoute", salon))._id : null,
      participants: {
        ownerId: salon.ownerId,
        requestId: request?._id,
        clientId: client?.clientId,
      },
    }),
    ...data,
  });
  const identifier = IDENTIFIERS[name] ?? "_id";
  return { ...record, query: `${identifier}=${record[identifier]}` };
};
