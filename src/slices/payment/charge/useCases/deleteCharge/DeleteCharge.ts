import {
  DeleteChargeRepository,
  LoadChargeRepository,
} from "@/slices/payment/charge/repositories";
import { ChargeData } from "@/slices/payment/charge/entities";
import { Query } from "@/application/types";
import { PaymentGateway } from "@/application/infra/contracts";

export type DeleteCharge = (query: Query) => Promise<ChargeData | null>;
export type DeleteChargeSignature = (
  deleteCharge: DeleteChargeRepository & LoadChargeRepository,
  paymentProvider: PaymentGateway
) => DeleteCharge;
export const deleteCharge: DeleteChargeSignature =
  (
    chargeRepository: DeleteChargeRepository & LoadChargeRepository,
    paymentProvider: PaymentGateway
  ) =>
  async (query: Query) => {
    // The gateway knows nothing about our users: check the owner before calling it.
    const charge = await chargeRepository.loadCharge(query);
    if (!charge?.correlationID) return null;
    const response = await paymentProvider.deleteCharge(charge.correlationID);
    if (response?.status !== "OK") return null;
    return chargeRepository.deleteCharge(query);
  };
