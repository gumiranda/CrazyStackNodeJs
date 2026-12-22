import { AddSubscriptionRepository } from "@/slices/payment/subscription/repositories";
import {
  SubscriptionEntity,
  SubscriptionData,
} from "@/slices/payment/subscription/entities";
import { PaymentGateway } from "@/application/infra/contracts";
import { whiteLabel } from "@/application/infra/config/whiteLabel";

export type AddSubscription = (
  data: SubscriptionData
) => Promise<SubscriptionEntity | null>;
export type AddSubscriptionSignature = (
  addSubscription: AddSubscriptionRepository,
  paymentProvider: PaymentGateway
) => AddSubscription;
export const addSubscription: AddSubscriptionSignature =
  (
    addSubscriptionRepository: AddSubscriptionRepository,
    paymentProvider: PaymentGateway
  ) =>
  async (data: SubscriptionData) => {
    // Refused when the customer already exists: the subscription goes with the same data
    const { customer } =
      (await paymentProvider.createCustomer({ ...data.customer })) ?? {};
    const created = await paymentProvider.createSubscription({
      customer: customer ?? data.customer,
      value: Number(data.value),
      comment: data.comment,
      additionalInfo: data.additionalInfo,
      dayGenerateCharge: Number(data?.dayGenerateCharge ?? 5),
      chargeType: "DYNAMIC",
      dayDue: whiteLabel.paymentDaysDue,
      priceId: data?.priceId,
      pagarmeSubscription: data?.pagarmeSubscription,
      // Sent again after a failure, the same identifier never creates a second one
      ...(data?.correlationID ? { correlationID: data.correlationID } : {}),
    });
    // Refused because an earlier attempt, whose answer was lost, already created it
    const { subscription } =
      !created?.subscription && data?.correlationID
        ? ((await paymentProvider.getSubscription(data.correlationID)) ?? {})
        : (created ?? {});
    if (!subscription) return null;
    return addSubscriptionRepository.addSubscription(
      new SubscriptionEntity({
        ...data,
        ...subscription,
        gatewayDetails: subscription,
        globalID: subscription?.id ?? subscription?.globalID ?? data?.globalID,
      })
    );
  };
