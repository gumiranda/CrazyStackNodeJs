import { LogRepository } from "@/application/infra/contracts";
import { describeError } from "@/application/helpers/utils/describeError";
import { PostgresRepository } from "./pg-repository";

export class LogPostgresRepository implements LogRepository {
  async logError(domain: string, error: any): Promise<void> {
    await new PostgresRepository("errors").insertOne({
      domain,
      stack: describeError(error),
      date: new Date(),
    });
  }
}
