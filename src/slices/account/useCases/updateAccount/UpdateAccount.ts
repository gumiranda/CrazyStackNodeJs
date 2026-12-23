import { UpdateAccountRepository } from "@/slices/account/repositories";
import { AccountData } from "@/slices/account/entities";
import { Query } from "@/application/types";

export type UpdateAccount = (
  query: Query,
  data: Partial<AccountData>
) => Promise<AccountData | null>;
export type UpdateAccountSignature = (
  updateAccount: UpdateAccountRepository
) => UpdateAccount;
export const updateAccount: UpdateAccountSignature =
  (updateAccountRepository: UpdateAccountRepository) =>
  async (query: Query, data: Partial<AccountData>) => {
    return updateAccountRepository.updateAccount(query, data);
  };
