import { parseJSON } from "@/application/helpers";
import { makeSubscribeOwnerFactory } from "@/slices/payment/subscription/useCases";
import { makeCompleteOwnerFactory, makeLoadUserFactory } from "@/slices/user/useCases";

/**
 * The message only identifies the user: everything else, the password hash included, is
 * read from the database. Both steps can run again without duplicating anything.
 */
export const newOwnerConsumer = {
  topic: "newOwner",
  callback: async (message: string) => {
    const { _id, email } = parseJSON(message)?.userCreated ?? {};
    if (!_id && !email) {
      throw new Error("Message without user");
    }
    const user = await makeLoadUserFactory()({
      fields: _id ? { _id } : { email },
      options: { projection: { password: 0 } },
    });
    if (!user?._id) {
      return;
    }
    await makeCompleteOwnerFactory()(user._id);
    await makeSubscribeOwnerFactory()(user._id);
  },
};
