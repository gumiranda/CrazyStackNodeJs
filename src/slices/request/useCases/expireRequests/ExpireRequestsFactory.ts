import { makeDatabaseInstance } from "@/application/infra";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import { RequestRepository } from "@/slices/request/repositories";
import { expireRequests, ExpireRequests } from "@/slices/request/useCases";

export const makeExpireRequestsFactory = (): ExpireRequests =>
  expireRequests(
    new RequestRepository(makeDatabaseInstance(whiteLabel.database, "request"))
  );
