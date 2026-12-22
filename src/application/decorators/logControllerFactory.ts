import { Controller } from "@/application/infra/contracts";
import { LogMongoRepository } from "@/application/infra/database/mongodb/repository";
import { LogPostgresRepository } from "@/application/infra/database/postgres/repository";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import { LogController } from "@/application/decorators";

export const makeLogController = (domain: string, controller: Controller): Controller => {
  const logRepository =
    whiteLabel.database === "mongodb"
      ? new LogMongoRepository()
      : new LogPostgresRepository();
  return new LogController(domain, controller, logRepository);
};
