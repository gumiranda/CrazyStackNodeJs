import { ConflictError } from "@/application/errors";
import { addDays } from "@/application/helpers";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import type { Transaction } from "@/application/infra/database/transaction";
import {
  LoadChargeRepository,
  UpdateChargeRepository,
} from "@/slices/payment/charge/repositories";
import { PostData } from "@/slices/payment/transaction/entities";
import { LoadUserRepository, UpdateUserRepository } from "@/slices/user/repositories";
import { UserData } from "@/slices/user/entities";
import { AddTransaction } from "../addTransaction";

const PAID_EVENT = "OPENPIX:CHARGE_COMPLETED";
const PAID_STATUS = "COMPLETED";

/** Tells if the event changed something: false when it was ignored or already processed. */
export type ConfirmPayment = (event: PostData) => Promise<boolean>;
export type ConfirmPaymentSignature = (
  addTransaction: AddTransaction,
  chargeRepository: LoadChargeRepository & UpdateChargeRepository,
  userRepository: LoadUserRepository & UpdateUserRepository,
  runInTransaction: Transaction
) => ConfirmPayment;

export const confirmPayment: ConfirmPaymentSignature =
  (addTransaction, chargeRepository, userRepository, runInTransaction) =>
  async (event: PostData) => {
    const { charge } = event ?? {};
    if (!charge?.correlationID) {
      // Woovi sends an event without charge to test the webhook
      return false;
    }
    const isPaid = event.event === PAID_EVENT && charge.status === PAID_STATUS;

    const process = async () => {
      const storedCharge = await chargeRepository.loadCharge({
        fields: { correlationID: charge.correlationID },
        options: {},
      });
      const payer = await loadPayer(storedCharge?.createdById);
      if (!payer?._id) {
        if (isPaid) {
          // Woovi sends it again: the charge may still be being stored. Never lose a payment.
          throw new Error("Payment received without a known payer");
        }
        return false;
      }
      // The reference is unique: a repeated event stops here and undoes the transaction
      await addTransaction({
        ...event,
        createdById: payer._id,
        name: payer.name,
        reference: `${event.event}:${charge.correlationID}`,
      });
      if (storedCharge?._id) {
        await chargeRepository.updateCharge(
          { fields: { _id: storedCharge._id }, options: {} },
          { status: charge.status } as any
        );
      }
      const isMonthlyPayment =
        Number(charge.value) >= Number(whiteLabel.valueMonth) &&
        (!storedCharge || Number(storedCharge.value) === Number(charge.value));
      if (isPaid && isMonthlyPayment) {
        await renew(payer);
      }
      return true;
    };

    const loadPayer = (createdById?: string) =>
      userRepository.loadUser({
        fields: createdById
          ? { _id: createdById }
          : // Charges of the subscription are created by Woovi, for the customer of the user
            { customerID: charge.customer?.correlationID ?? "" },
        options: { projection: { password: 0 } },
      });

    const renew = async ({ _id, payDay }: UserData) => {
      const now = new Date();
      const paidUntil = new Date(payDay ?? now);
      const start = paidUntil > now ? paidUntil : now;
      const renewed = await userRepository.updateUser(
        // Only if nobody else changed it since it was read
        { fields: { _id, payDay: payDay ?? null }, options: {} },
        { payDay: addDays(start, whiteLabel.paymentDaysDue) }
      );
      if (!renewed) {
        throw new Error("payDay changed while the payment was being confirmed");
      }
    };

    try {
      return await runInTransaction(process);
    } catch (error) {
      if (error instanceof ConflictError) {
        return false;
      }
      throw error;
    }
  };
