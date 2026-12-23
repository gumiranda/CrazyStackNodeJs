import { ConflictError } from "@/application/errors";
import { Query } from "@/application/types";
import { DeleteAccountRepository } from "@/slices/account/repositories";
import { LoadRequestRepository } from "@/slices/request/repositories";
import { UserData } from "@/slices/user/entities";
import { DeleteUserRepository, LoadUserRepository } from "@/slices/user/repositories";

export type DeleteUser = (query: Query) => Promise<UserData | null>;
export type DeleteUserSignature = (
  userRepository: DeleteUserRepository & LoadUserRepository,
  accountRepository: DeleteAccountRepository,
  requestRepository: LoadRequestRepository
) => DeleteUser;
/** Who has bookings stays, for the history and for who booked. The sessions go together. */
export const deleteUser: DeleteUserSignature =
  (userRepository, accountRepository, requestRepository) => async (query: Query) => {
    const user = await userRepository.loadUser(query);
    if (user?._id) {
      for (const field of ["professionalId", "clientUserId"]) {
        const fields = { [field]: user._id };
        if (await requestRepository.loadRequest({ fields, options: {} })) {
          throw new ConflictError("Usuário possui agendamentos");
        }
      }
      await accountRepository.deleteAccount({
        fields: { createdById: user._id },
        options: {},
      });
    }
    return userRepository.deleteUser(query);
  };
