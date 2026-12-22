import { makeDatabaseInstance } from "@/application/infra";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import { runInTransaction } from "@/application/infra/database/transaction";
import { ChargeRepository } from "@/slices/payment/charge/repositories";
import { UserRepository } from "@/slices/user/repositories";
import { makeAddTransactionFactory } from "../addTransaction";
import { confirmPayment, ConfirmPayment } from "./ConfirmPayment";

export const makeConfirmPaymentFactory = (): ConfirmPayment =>
  confirmPayment(
    makeAddTransactionFactory(),
    new ChargeRepository(makeDatabaseInstance(whiteLabel.database, "charge")),
    new UserRepository(makeDatabaseInstance(whiteLabel.database, "users")),
    runInTransaction
  );
