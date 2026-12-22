import { makeDatabaseInstance } from "@/application/infra";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import { makePaymentAdapter } from "@/application/infra/payment/paymentAdapter";
import { makeAddCustomerFactory } from "@/slices/payment/customer/useCases";
import { SubscriptionRepository } from "@/slices/payment/subscription/repositories";
import { UserRepository } from "@/slices/user/repositories";
import { makeAddSubscriptionFactory } from "../addSubscription";
import { subscribeOwner, SubscribeOwner } from "./SubscribeOwner";

export const makeSubscribeOwnerFactory = (): SubscribeOwner =>
  subscribeOwner(
    new UserRepository(makeDatabaseInstance(whiteLabel.database, "users")),
    new SubscriptionRepository(makeDatabaseInstance(whiteLabel.database, "subscription")),
    makeAddCustomerFactory(),
    makeAddSubscriptionFactory(),
    makePaymentAdapter(whiteLabel.gatewayPix)
  );
