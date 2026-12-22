import { whiteLabel } from "../config/whiteLabel";
import { MongoHelper } from "./mongodb";
import { runInPostgresTransaction } from "./postgres";

/** Everything the repositories write inside `work` is committed together or not at all. */
export type Transaction = <T>(work: () => Promise<T>) => Promise<T>;

export const runInTransaction: Transaction = (work) =>
  whiteLabel.database === "mongodb"
    ? MongoHelper.runInTransaction(work)
    : runInPostgresTransaction(work);
