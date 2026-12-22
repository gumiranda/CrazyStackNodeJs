import { UserRepository } from "@/slices/user/repositories";
import { CompleteOwner, completeOwner } from "./CompleteOwner";
import { makeDatabaseInstance } from "@/application/infra";
import { runInTransaction } from "@/application/infra/database/transaction";
import { makeAddCategoryFactory } from "@/slices/category/useCases";
import { makeAddServiceFactory } from "@/slices/service/useCases";
import { makeAddOwnerFactory } from "@/slices/owner/useCases";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import { makeLoadCategoryPlaceFactory } from "@/slices/categoryPlace/useCases";
import { makeAddPlaceFactory } from "@/slices/place/useCases";

export const makeCompleteOwnerFactory = (): CompleteOwner => {
  const repository = new UserRepository(
    makeDatabaseInstance(whiteLabel.database, "users")
  );
  return completeOwner(
    repository,
    makeAddCategoryFactory(),
    makeAddServiceFactory(),
    makeAddOwnerFactory(),
    makeLoadCategoryPlaceFactory(),
    makeAddPlaceFactory(),
    runInTransaction
  );
};
