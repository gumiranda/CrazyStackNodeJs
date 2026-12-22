import { PaymentGateway } from "@/application/infra/contracts";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import { sameId } from "@/application/helpers";
import { AddCustomer } from "@/slices/payment/customer/useCases";
import { LoadSubscriptionRepository } from "@/slices/payment/subscription/repositories";
import { LoadUserRepository, UpdateUserRepository } from "@/slices/user/repositories";
import { UserData } from "@/slices/user/entities";
import { AddSubscription } from "../addSubscription";

/**
 * Registers the monthly fee of an owner in the gateway. Everything is identified by the id
 * of the user, so running it again continues from where it stopped.
 */
export type SubscribeOwner = (userId: string) => Promise<void>;
export type SubscribeOwnerSignature = (
  userRepository: LoadUserRepository & UpdateUserRepository,
  subscriptionRepository: LoadSubscriptionRepository,
  addCustomer: AddCustomer,
  addSubscription: AddSubscription,
  paymentProvider: PaymentGateway
) => SubscribeOwner;

export const subscribeOwner: SubscribeOwnerSignature =
  (
    userRepository,
    subscriptionRepository,
    addCustomer,
    addSubscription,
    paymentProvider
  ) =>
  async (userId: string) => {
    const user = await userRepository.loadUser({
      fields: { _id: userId },
      options: { projection: { password: 0 } },
    });
    const taxID = user?.cpf || user?.cnpj;
    if (!user?._id || !taxID || user.globalID) {
      return;
    }
    const query = { fields: { _id: user._id }, options: {} };
    if (!user.customerID) {
      const customerID = await findOrAddCustomer(user, taxID);
      if (!customerID) {
        return;
      }
      await userRepository.updateUser(query, { customerID });
    }
    const subscription =
      (await subscriptionRepository.loadSubscription({
        fields: { createdById: user._id },
        options: {},
      })) ??
      (await addSubscription({
        createdById: user._id,
        name: user.name,
        customer: { name: user.name, email: user.email, phone: user.phone, taxID } as any,
        value: whiteLabel.valueMonth,
        comment: "",
        additionalInfo: [],
        dayGenerateCharge: new Date().getDate(),
        correlationID: String(user._id),
      } as any));
    if (!subscription?.globalID) {
      throw new Error("Subscription refused by the gateway");
    }
    await userRepository.updateUser(query, { globalID: subscription.globalID });

    async function findOrAddCustomer(
      { _id, name, email, phone }: UserData,
      taxID: string
    ): Promise<string | null> {
      const correlationID = String(_id);
      const added: any = await addCustomer({
        createdById: _id,
        name,
        email,
        phone: phone ?? "",
        taxID,
        correlationID,
      } as any);
      if (added?.correlationID) {
        return added.correlationID;
      }
      // Refused: an earlier attempt or another system already registered this tax ID
      const { customer } = (await paymentProvider.getCustomer(taxID)) ?? {};
      if (!customer?.correlationID) {
        throw new Error("Customer refused by the gateway");
      }
      const holder = await userRepository.loadUser({
        fields: { customerID: customer.correlationID },
        options: { projection: { password: 0 } },
      });
      if (holder && !sameId(holder._id, _id)) {
        console.error(`Owner ${_id} not subscribed: the tax ID belongs to another user`);
        return null;
      }
      return customer.correlationID;
    }
  };
