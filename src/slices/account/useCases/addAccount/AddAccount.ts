import { subDays } from "@/application/helpers/dateFns";
import { SESSION_DAYS } from "@/application/helpers/auth/session";
import {
  AddAccountRepository,
  DeleteAccountRepository,
} from "@/slices/account/repositories";
import { AccountEntity, AccountData } from "@/slices/account/entities";

export type AddAccount = (data: AccountData) => Promise<AccountEntity | null>;
export type AddAccountSignature = (
  addAccount: AddAccountRepository & DeleteAccountRepository
) => AddAccount;
export const addAccount: AddAccountSignature =
  (accountRepository: AddAccountRepository & DeleteAccountRepository) =>
  async (data: AccountData) => {
    if (data?.createdById) {
      // The other devices stay logged. The renewed tokens are kept until they would expire
      // by themselves, to find out if someone uses a copy of them
      await accountRepository.deleteAccount({
        fields: {
          createdById: data.createdById,
          isPastexpiresAt: new Date(subDays(new Date(), SESSION_DAYS)),
        },
        options: {},
      });
    }
    return accountRepository.addAccount(new AccountEntity(data));
  };
