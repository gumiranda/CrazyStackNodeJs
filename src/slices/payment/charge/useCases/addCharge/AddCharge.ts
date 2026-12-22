import {
  AddChargeRepository,
  LoadChargeRepository,
} from "@/slices/payment/charge/repositories";
import { ChargeEntity, ChargeData } from "@/slices/payment/charge/entities";
import { PaymentGateway } from "@/application/infra/contracts";
import { ConflictError } from "@/application/errors";
import { sameId } from "@/application/helpers";

export type AddCharge = (data: ChargeData) => Promise<ChargeEntity | null>;
export type AddChargeSignature = (
  chargeRepository: AddChargeRepository & LoadChargeRepository,
  paymentProvider: PaymentGateway
) => AddCharge;
export const addCharge: AddChargeSignature =
  (
    chargeRepository: AddChargeRepository & LoadChargeRepository,
    paymentProvider: PaymentGateway
  ) =>
  async (data: ChargeData) => {
    // The gateway returns the charge that already has this identifier, whoever created it
    const existing = await chargeRepository.loadCharge({
      fields: { correlationID: data?.correlationID },
      options: {},
    });
    if (existing) {
      if (!sameId(existing.createdById, data?.createdById)) throw new ConflictError();
      return existing;
    }
    const response = await paymentProvider.createCharge(data);
    if (!response?.charge) return null;
    return chargeRepository.addCharge(
      new ChargeEntity({
        ...data,
        gatewayDetails: response?.charge,
        ...response?.charge,
        correlationID: response?.charge?.id ?? data?.correlationID,
      })
    );
  };
