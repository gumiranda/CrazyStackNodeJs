import type { CreateIndexesOptions, IndexSpecification } from "mongodb";
import { MongoHelper } from "./mongodb-helper";

const DUPLICATE_KEY = 11000;
const INVALID_POINT = 16755;
/** The same index already exists, created by hand with another name. */
const INDEX_WITH_OTHER_NAME = 85;
const text = { $type: "string" };

/**
 * Rules that only the database can guarantee under concurrency. The partial filter leaves
 * out the documents created before the field existed.
 */
const uniqueIndexes: Array<[string, IndexSpecification, CreateIndexesOptions]> = [
  [
    "appointment",
    { professionalId: 1, slots: 1 },
    {
      name: "one_active_appointment_per_slot",
      partialFilterExpression: { active: true, slots: { $exists: true } },
    },
  ],
  [
    "request",
    { pendingKey: 1 },
    {
      name: "one_pending_request",
      partialFilterExpression: { status: 0, pendingKey: text },
    },
  ],
  [
    "users",
    { email: 1 },
    { name: "one_user_per_email", partialFilterExpression: { email: text } },
  ],
  [
    "transaction",
    { reference: 1 },
    { name: "one_transaction_per_event", partialFilterExpression: { reference: text } },
  ],
  [
    "charge",
    { correlationID: 1 },
    {
      name: "one_charge_per_identifier",
      partialFilterExpression: { correlationID: text },
    },
  ],
  [
    "photo",
    { key: 1 },
    { name: "one_record_per_file", partialFilterExpression: { key: text } },
  ],
];

/** Read at every search for times and at every booking. */
const agendaIndexes: Array<[string, IndexSpecification, CreateIndexesOptions]> = [
  ["scheduleBlock", { professionalId: 1, endDate: 1 }, { name: "blocks_of_professional" }],
  ["scheduleBlock", { ownerId: 1, endDate: 1 }, { name: "blocks_of_salon" }],
  ["request", { status: 1, initDate: 1 }, { name: "requests_waiting_answer" }],
];

/** Without it MongoDB refuses `$geoNear`. */
const geoIndexes: Array<[string, IndexSpecification, CreateIndexesOptions]> = [
  ["users", { coord: "2dsphere" }, { name: "users_by_distance" }],
  ["place", { coord: "2dsphere" }, { name: "places_by_distance" }],
];

const ensureIndex = async (
  name: string,
  keys: IndexSpecification,
  options: CreateIndexesOptions
) => {
  const collection = await MongoHelper.getCollection(name);
  try {
    await collection.createIndex(keys, options);
  } catch (error: any) {
    if (error?.code === INDEX_WITH_OTHER_NAME && !options.unique) {
      return;
    }
    if (![DUPLICATE_KEY, INVALID_POINT, INDEX_WITH_OTHER_NAME].includes(error?.code)) {
      throw error;
    }
    // Old data or an old index breaks the rule. Stopping the API would not fix it.
    console.error(
      `ATTENTION: the index ${options.name} of "${name}" was not created ` +
        `(${error.codeName}). Correct the documents or drop the old index, and restart.`
    );
  }
};

export const ensureMongoIndexes = async (): Promise<void> => {
  for (const [name, keys, options] of uniqueIndexes) {
    await ensureIndex(name, keys, { ...options, unique: true });
  }
  for (const index of [...geoIndexes, ...agendaIndexes]) {
    await ensureIndex(...index);
  }
  await ensureIndex("outbox", { nextAttemptAt: 1 }, { name: "next_message_to_deliver" });
};
