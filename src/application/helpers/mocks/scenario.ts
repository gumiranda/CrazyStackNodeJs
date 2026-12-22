import { randomUUID } from "crypto";
import { readFileSync } from "fs";
import { addDays } from "date-fns";
import { sign } from "jsonwebtoken";
import { ObjectId } from "mongodb";
import { makeFastifyInstance } from "@/index";
import {
  env,
  MongoHelper,
  MongoRepository,
  PostgresRepository,
} from "@/application/infra";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import { pool } from "@/application/infra/database/postgres";

/**
 * Salons, teams and clients written straight in the test database, so that the same tests
 * run on MongoDB (`yarn test:t`) and on PostgreSQL (`yarn test:external`).
 */
export const isMongo = whiteLabel.database === "mongodb";

const TEST_DATABASE = /^postgres:\/\/[^@]+@127\.0\.0\.1:56432\/crazystack_test(\?|$)/;
export const resetPostgres = async () => {
  if (!TEST_DATABASE.test(env.databaseUrl)) {
    throw new Error("Only the database of docker-compose.test.yml can be erased");
  }
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await pool.query(readFileSync("scripts.sql", "utf8"));
};

export const newId = (): any => (isMongo ? new ObjectId() : randomUUID());
const toId = (id: any): any => (isMongo ? new ObjectId(String(id)) : String(id));
const collectionOf = (table: string) => MongoHelper.getCollection(table);
const withId = ({ _id, ...query }: any) => (_id ? { ...query, _id: toId(_id) } : query);

export const insert = async (table: string, data: any): Promise<any> => {
  const record = { _id: newId(), ...data };
  if (isMongo) {
    await (await collectionOf(table)).insertOne(record);
    return record;
  }
  return { ...record, ...(await new PostgresRepository(table).insertOne(record)) };
};
export const find = async (table: string, filter: any = {}): Promise<any[]> => {
  const query = withId(filter);
  if (isMongo) {
    return (await collectionOf(table)).find(query).toArray();
  }
  const keys = Object.keys(query);
  const where = keys.map((key, index) => `"${key}" = $${index + 1}`).join(" AND ");
  const text = `SELECT * FROM "${table}" ${where && `WHERE ${where}`}`;
  return (await pool.query(text, Object.values(query))).rows;
};
export const findById = async (table: string, _id: any): Promise<any> =>
  (await find(table, { _id }))[0] ?? null;
/** Changes every record of the table that matches the query. */
export const change = async (table: string, query: any, data: any): Promise<void> => {
  if (isMongo) {
    await (await collectionOf(table)).updateMany(withId(query), { $set: data });
    return;
  }
  for (const { _id } of await find(table, query)) {
    await new PostgresRepository(table).update({ _id }, data);
  }
};
export const clear = async (...tables: string[]): Promise<void> => {
  if (isMongo) {
    for (const table of tables) await (await collectionOf(table)).deleteMany({});
    return;
  }
  await pool.query(`TRUNCATE ${tables.map((table) => `"${table}"`).join(", ")} CASCADE`);
};
/** Makes the next write of a repository in this table fail, as a database down would. */
export const failOnce = (
  method: "add" | "update" | "increment",
  table: string,
  skip = 0
) => {
  const prototype: any = isMongo
    ? MongoRepository.prototype
    : PostgresRepository.prototype;
  const original = prototype[method];
  let calls = 0;
  const spy = jest.spyOn(prototype, method).mockImplementation(function (
    this: any,
    ...args: any[]
  ) {
    const name = this.collectionName ?? this.tableName;
    if (name === table && calls++ === skip) {
      return Promise.reject(new Error(`${table} unavailable`));
    }
    return original.apply(this, args);
  });
  return () => spy.mockRestore();
};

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
export type Api = ReturnType<typeof makeApi>;

/** The whole API over an empty database. */
export const startApi = async () => {
  if (!isMongo) {
    await resetPostgres();
  }
  const client = isMongo ? await MongoHelper.connect(process.env.MONGO_URL as string) : {};
  const fastify: any = await makeFastifyInstance(client);
  await fastify.ready();
  return {
    fastify,
    api: makeApi(fastify),
    stop: async () => {
      await fastify.close();
      await (isMongo ? MongoHelper.disconnect() : pool.end());
    },
  };
};

export type Person = { _id: any; token: string } & Record<string, any>;

let sequence = 0;
export const makePerson = async (role: string, data: any = {}): Promise<Person> => {
  const _id = newId();
  const user = await insert("users", {
    _id,
    createdById: _id,
    name: `${role} ${++sequence}`,
    email: `${role}${sequence}@example.com`,
    password: "hash",
    role,
    active: true,
    payDay: addDays(new Date(), 30).toISOString(),
    appointmentsTotal: 0,
    ...data,
  });
  return { ...user, token: `Bearer ${sign({ _id }, env.jwtSecret)}` };
};

const EVERY_DAY = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];
const days = (suffix: number, open: boolean) =>
  Object.fromEntries(EVERY_DAY.map((day) => [`${day}${suffix}`, open]));

export const makeSalon = async () => {
  const ownerId = newId();
  const owner = await makePerson("owner");
  await insert("owner", {
    _id: ownerId,
    createdById: owner._id,
    name: "Salon",
    active: true,
    minimumTimeForReSchedule: 30,
    hourStart1: "8:00",
    hourEnd1: "20:00",
    days1: days(1, true),
    days2: days(2, false),
    days3: days(3, false),
    appointmentsTotal: 0,
  });
  // The user and the business point at each other
  Object.assign(owner, { ownerId, myOwnerId: owner._id });
  await change("users", { _id: owner._id }, { ownerId, myOwnerId: owner._id });
  const professional = await makePerson("professional", {
    ownerId,
    myOwnerId: owner._id,
    createdById: owner._id,
  });
  const category = await insert("category", { name: "Cabelo", createdById: owner._id });
  const service = await insert("service", {
    name: "Corte",
    price: 50,
    comission: 50,
    duration: 60,
    active: true,
    categoryId: category._id,
    createdById: owner._id,
    appointmentsTotal: 0,
  });
  return { owner, ownerId, professional, category, service };
};
export type Salon = Awaited<ReturnType<typeof makeSalon>>;

export const makeClient = async (salon?: Salon) => {
  const { ownerId } = salon ?? (await makeSalon());
  const user = await makePerson("client");
  const record = await insert("client", {
    name: user.name,
    createdById: user._id,
    userId: user._id,
    ownerId,
    active: true,
    appointmentsTotal: 0,
  });
  return { ...user, clientId: record._id };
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
