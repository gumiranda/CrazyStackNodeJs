import { describeError } from "./describeError";

describe("describeError", () => {
  test("should keep what helps and hide what is secret", () => {
    const secrets = [
      "maria.da-silva+x@mail.example.com",
      "postgres://admin:p4ss@db.example.com/prod",
      ["eyJ" + "a".repeat(20), "b".repeat(20), "c".repeat(20)].join("."),
      "$2b$12$" + "a".repeat(53),
      "123.456.789-01",
      "12345678901",
      "f".repeat(64),
    ];
    const text = describeError(new Error(`duplicate key ${secrets.join(" ; ")} in users`));
    expect(text).toContain("duplicate key");
    expect(text).toContain("in users");
    expect(text).toContain("describeError.spec");
    for (const secret of [...secrets, "admin:p4ss"]) {
      expect(text).not.toContain(secret);
    }
  });
  test("should accept anything that was thrown", () => {
    expect(describeError("plain")).toBe("plain");
    expect(describeError(null)).toBe("null");
    expect(describeError({ message: "object" })).toBe("object");
  });
});
