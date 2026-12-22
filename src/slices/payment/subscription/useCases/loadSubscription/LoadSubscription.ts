import { Query } from "@/application/types";
import { PaymentGateway } from "@/application/infra/contracts/paymentGateway";
import { SubscriptionData } from "../../entities";
import { LoadSubscriptionRepository } from "../../repositories";

export type LoadSubscription = (query: Query) => Promise<SubscriptionData | null>;
export type LoadSubscriptionSignature = (
  loadSubscription: LoadSubscriptionRepository,
  paymentProvider: PaymentGateway
) => LoadSubscription;
export const loadSubscription: LoadSubscriptionSignature =
  (
    loadSubscriptionRepository: LoadSubscriptionRepository,
    paymentProvider: PaymentGateway
  ) =>
  async (query: Query) => {
    // The gateway knows nothing about our users: check the owner before calling it.
    const stored = await loadSubscriptionRepository.loadSubscription(query);
    if (!stored?.globalID) return null;
    const response = await paymentProvider.getSubscription(stored.globalID);
    return response?.subscription ? stored : null;
  };
