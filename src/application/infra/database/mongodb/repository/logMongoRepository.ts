import { MongoHelper } from "@/application/infra";
import { LogRepository } from "@/application/infra/contracts";
import { describeError } from "@/application/helpers/utils/describeError";

export class LogMongoRepository implements LogRepository {
  async logError(domain: string, error: any): Promise<void> {
    const errorCollection = await MongoHelper.getCollection("errors");
    await errorCollection.insertOne({
      domain,
      stack: describeError(error),
      date: new Date(),
    });
  }
}
