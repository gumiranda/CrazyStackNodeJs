import { MongoHelper } from "./mongodb-helper";

/**
 * Rules that only the database can guarantee under concurrency. The partial filter leaves
 * out the appointments created before `slots` existed, so it never fails on old data.
 */
export const ensureMongoIndexes = async (): Promise<void> => {
  const appointment = await MongoHelper.getCollection("appointment");
  await appointment.createIndex(
    { professionalId: 1, slots: 1 },
    {
      name: "one_active_appointment_per_slot",
      unique: true,
      partialFilterExpression: { active: true, slots: { $exists: true } },
    }
  );
};
