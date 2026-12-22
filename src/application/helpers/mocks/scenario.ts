import { addDays } from "date-fns";
import { sign } from "jsonwebtoken";
import { ObjectId } from "mongodb";
import { env, MongoHelper } from "@/application/infra";

/** Two salons, their teams and clients, written straight in the test database. */
const insert = async (collection: string, data: any): Promise<any> => {
  const document = { createdAt: new Date(), updatedAt: new Date(), active: true, ...data };
  await (await MongoHelper.getCollection(collection)).insertOne(document);
  return document;
};

export type Person = { _id: ObjectId; token: string } & Record<string, any>;

let sequence = 0;
export const makePerson = async (role: string, data: any = {}): Promise<Person> => {
  const _id = new ObjectId();
  const user = await insert("users", {
    _id,
    createdById: _id,
    name: `${role} ${++sequence}`,
    email: `${role}${sequence}@example.com`,
    password: "hash",
    role,
    payDay: addDays(new Date(), 30),
    appointmentsTotal: 0,
    ...data,
  });
  return { ...user, token: `Bearer ${sign({ _id }, env.jwtSecret)}` };
};

const EVERY_DAY = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const days = (suffix: number, open: boolean) =>
  Object.fromEntries(EVERY_DAY.map((day) => [`${day}${suffix}`, open]));

export const makeSalon = async () => {
  const ownerId = new ObjectId();
  const owner = await makePerson("owner", { ownerId });
  await insert("owner", {
    _id: ownerId,
    createdById: owner._id,
    name: "Salon",
    minimumTimeForReSchedule: 30,
    hourStart1: "8:00",
    hourEnd1: "20:00",
    days1: days(1, true),
    days2: days(2, false),
    days3: days(3, false),
    appointmentsTotal: 0,
  });
  const professional = await makePerson("professional", {
    ownerId,
    myOwnerId: owner._id,
    createdById: owner._id,
  });
  const service = await insert("service", {
    name: "Corte",
    price: 50,
    duration: 60,
    createdById: owner._id,
    appointmentsTotal: 0,
  });
  return { owner, ownerId, professional, service };
};
export type Salon = Awaited<ReturnType<typeof makeSalon>>;

export const makeClient = async () => {
  const user = await makePerson("client");
  const record = await insert("client", {
    name: user.name,
    createdById: user._id,
    userId: user._id,
    appointmentsTotal: 0,
  });
  return { ...user, clientId: record._id as ObjectId };
};
export type Client = Awaited<ReturnType<typeof makeClient>>;

/** Same day for everyone, inside the business hours (8h to 20h in the test time zone). */
export const at = (time: string) => `2043-02-23T${time}:00.000Z`;

export const requestBody = (salon: Salon, client: Client, init: string, end: string) => ({
  message: "Olá",
  serviceId: String(salon.service._id),
  ownerId: String(salon.ownerId),
  clientId: String(client.clientId),
  clientUserId: String(client._id),
  professionalId: String(salon.professional._id),
  createdForId: String(salon.owner._id),
  initDate: at(init),
  endDate: at(end),
  haveDelivery: false,
  haveRecurrence: false,
  haveFidelity: false,
  haveRide: false,
  status: 0,
  duration: 60,
});

export const makeApi =
  (fastify: any) =>
  async (person: { token: string } | null, method: string, url: string, body?: any) => {
    const response = await fastify.inject({
      method,
      url: `/api${url}`,
      headers: person ? { authorization: person.token } : {},
      ...(body ? { payload: body } : {}),
    });
    let data = response.body;
    try {
      data = JSON.parse(response.body);
    } catch (error) {
      // Empty or plain text body
    }
    return { status: response.statusCode, data, text: response.body as string };
  };

export const find = async (collection: string, query: any = {}) =>
  (await MongoHelper.getCollection(collection)).find(query).toArray();
export const findById = async (collection: string, _id: any) =>
  (await MongoHelper.getCollection(collection)).findOne({ _id: new ObjectId(String(_id)) });
