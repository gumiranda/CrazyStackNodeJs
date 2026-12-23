import { makeDatabaseInstance } from "@/application/infra";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import { AccountRepository } from "@/slices/account/repositories";
import { RequestRepository } from "@/slices/request/repositories";
import { UserRepository } from "@/slices/user/repositories";
import { deleteUser, DeleteUser } from "@/slices/user/useCases";

export const makeDeleteUserFactory = (): DeleteUser =>
  deleteUser(
    new UserRepository(makeDatabaseInstance(whiteLabel.database, "users")),
    new AccountRepository(makeDatabaseInstance(whiteLabel.database, "account")),
    new RequestRepository(makeDatabaseInstance(whiteLabel.database, "request"))
  );
