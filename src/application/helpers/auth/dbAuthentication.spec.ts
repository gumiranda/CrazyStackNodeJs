import { DbAuthentication } from "./dbAuthentication";

describe("DbAuthentication", () => {
  const user = { _id: "me", password: "stored hash" };
  const repository = { loadUser: jest.fn() };
  const hash = { compare: jest.fn() };
  const token = { generate: jest.fn(async (id: string) => `token of ${id}`) };
  const testInstance = new DbAuthentication(
    repository as any,
    hash as any,
    token as any,
    token as any
  );
  beforeEach(() => {
    hash.compare.mockReset().mockResolvedValue(true);
    repository.loadUser.mockResolvedValue(user);
  });

  test("should give the tokens for the right password", async () => {
    const accessToken = "token of me";
    expect(await testInstance.auth("e-mail", "right")).toEqual({
      accessToken,
      refreshToken: accessToken,
    });
    expect(hash.compare).toHaveBeenCalledWith("right", "stored hash");
  });
  test("should give nothing for the wrong password", async () => {
    hash.compare.mockResolvedValueOnce(false);
    expect(await testInstance.auth("e-mail", "wrong")).toBeNull();
  });
  test.each([
    ["without an account", null],
    ["without a password", { ...user, password: "" }],
  ])("should take the same time and give nothing %s", async (_, found) => {
    repository.loadUser.mockResolvedValueOnce(found);
    expect(await testInstance.auth("e-mail", "any")).toBeNull();
    // The cost of 12 is the time that would tell who has an account
    expect(hash.compare).toHaveBeenCalledWith("any", expect.stringMatching(/^\$2b\$12\$/));
  });
});
