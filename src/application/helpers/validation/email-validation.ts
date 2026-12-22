import { InvalidParamError } from "@/application/errors";
import { Validation } from "@/application/helpers/contracts";
import { env } from "@/application/infra/config/env";

const EMAIL_FORMAT = /^\w+([-+.']\w+)*@\w+([-.]\w+)*\.\w+([-.]\w+)*$/;
const MAX_EMAIL_LENGTH = 254;

export class EmailValidation implements Validation {
  constructor(private readonly fieldName: string) {
    this.fieldName = fieldName;
  }
  validate(input: any): Error[] {
    const email = input[this.fieldName];
    if (
      typeof email !== "string" ||
      email.length > MAX_EMAIL_LENGTH ||
      !EMAIL_FORMAT.test(email)
    ) {
      return [new InvalidParamError(this.fieldName)];
    }
    return [];
  }
}
export const isValidUUID = (uuid: string) => {
  if (env.database === "mongodb") {
    return uuid?.length > 20;
  }
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
};
