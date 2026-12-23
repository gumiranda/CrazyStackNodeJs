import { makeDatabaseInstance } from "@/application/infra";
import { makeValidateAvailableTimesFactory } from "@/slices/appointment/useCases";
import { ClientRepository } from "@/slices/client/repositories";
import { OwnerRepository } from "@/slices/owner/repositories";
import { RequestRepository } from "@/slices/request/repositories";
import { ServiceRepository } from "@/slices/service/repositories";
import { UserRepository } from "@/slices/user/repositories";
import { addRequest, AddRequest } from "@/slices/request/useCases";
import { whiteLabel } from "@/application/infra/config/whiteLabel";

export const makeAddRequestFactory = (): AddRequest => {
  return addRequest(
    new RequestRepository(makeDatabaseInstance(whiteLabel.database, "request")),
    new OwnerRepository(makeDatabaseInstance(whiteLabel.database, "owner")),
    new UserRepository(makeDatabaseInstance(whiteLabel.database, "users")),
    new ClientRepository(makeDatabaseInstance(whiteLabel.database, "client")),
    new ServiceRepository(makeDatabaseInstance(whiteLabel.database, "service")),
    makeValidateAvailableTimesFactory()
  );
};
