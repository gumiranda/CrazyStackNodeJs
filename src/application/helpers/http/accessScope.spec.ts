import { ObjectId } from "mongodb";
import { AccessDeniedError } from "@/application/errors";
import { assertOwnBusiness, canAccess, sameId, scopeToUser } from "./accessScope";

const as = (role: string, data: any = {}) => ({
  userId: "me",
  userLogged: { role, ownerId: "salon", myOwnerId: "boss" },
  ...data,
});

describe("Access scope", () => {
  test("ids should be equal whatever their type, and nothing equals nothing", () => {
    const id = new ObjectId();
    expect(sameId(id, id.toString())).toBe(true);
    expect(sameId("a", "b")).toBe(false);
    expect(sameId(undefined, undefined)).toBe(false);
    expect(sameId(null, null)).toBe(false);
  });
  test("what the user asks should never replace the scope", () => {
    const asked = { createdById: "victim", ownerId: "victim", name: "x" };
    expect(scopeToUser(as("client"), asked)).toMatchObject({ createdById: "me" });
    expect(scopeToUser(as("owner"), asked, { byBusiness: true })).toMatchObject({
      ownerId: "salon",
    });
    expect(scopeToUser(as("professional"), asked, { byBusiness: true })).toMatchObject({
      createdById: "me",
    });
    expect(scopeToUser(as("admin"), asked)).toEqual(asked);
  });
  test("an owner without a business should see only what they created", () => {
    const request = { userId: "me", userLogged: { role: "owner" } };
    expect(scopeToUser(request, {}, { byBusiness: true })).toEqual({ createdById: "me" });
  });
  test("nobody should write in the name of another business", () => {
    const write = (role: string, ownerId?: string) => () =>
      assertOwnBusiness(as(role, { body: { ownerId } }));
    expect(write("owner", "other")).toThrow(AccessDeniedError);
    expect(write("client", "me")).toThrow(AccessDeniedError);
    for (const mine of ["salon", "boss", "me", undefined]) {
      expect(write("owner", mine)).not.toThrow();
    }
    expect(write("admin", "other")).not.toThrow();
  });
  test("a record should open for its parties, its salon and the admin", () => {
    const record = { createdById: "x", clientUserId: "me", ownerId: "salon" };
    expect(canAccess(as("client"), record)).toBe(false);
    expect(canAccess(as("client"), record, ["clientUserId"])).toBe(true);
    expect(canAccess(as("owner"), record)).toBe(true);
    expect(canAccess(as("owner"), { ...record, ownerId: "other" })).toBe(false);
    expect(canAccess(as("admin"), {})).toBe(true);
    expect(canAccess({}, {})).toBe(false);
  });
});
