import { addDays } from "@/application/helpers/dateFns";
import { hashToken } from "@/application/helpers/utils/generateToken";
import { AccountData } from "@/slices/account/entities";
import { UserData } from "@/slices/user/entities";

/** How long someone stays logged without opening the app. Same as the cookies of the fronts. */
export const SESSION_DAYS = 30;

/** One session, of one device. Who reads the database cannot use it: only the hash is there. */
export const sessionOf = (
  { _id, name }: Pick<UserData, "_id" | "name">,
  refreshToken: string
): AccountData => ({
  createdById: _id as string,
  name,
  refreshToken: hashToken(refreshToken),
  active: true,
  expiresAt: addDays(new Date(), SESSION_DAYS),
});
