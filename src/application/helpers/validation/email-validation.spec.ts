import { InvalidParamError } from "@/application/errors";
import { EmailValidation } from "./email-validation";

describe("EmailValidation", () => {
  const validate = (email: any) => new EmailValidation("email").validate({ email });

  test.each([
    "maria@example.com",
    "maria.silva@example.com",
    "maria.da.silva+salao@mail.example.com.br",
    "maria_silva-2@my-salon.com",
    "o'brien@example.com",
  ])("should accept %s", (email) => {
    expect(validate(email)).toEqual([]);
  });
  test.each([
    "",
    "maria",
    "maria@example",
    "@example.com",
    ".maria@example.com",
    "maria..silva@example.com",
    "maria silva@example.com",
    "maria@example.com\nbcc: x@example.com",
    `${"a".repeat(250)}@example.com`,
    null,
    undefined,
    { $ne: null },
  ])("should refuse %j", (email) => {
    expect(validate(email)).toEqual([new InvalidParamError("email")]);
  });
});
