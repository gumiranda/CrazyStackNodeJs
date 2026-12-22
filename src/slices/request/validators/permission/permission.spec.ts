import { canChangeStatus, getSides, worksFor } from "./permission";

const request = { professionalId: "pro", clientUserId: "cli", createdById: "cli" };
const owner = { _id: "salon", createdById: "own" } as any;
const EVERY_STATUS = Array.from({ length: 12 }, (_, status) => status);

describe("Permission over a request", () => {
  const allowed = (userId: string, role: string, data: any = request) => {
    const sides = getSides(data, owner, { userId, role });
    return EVERY_STATUS.filter((status) => canChangeStatus(sides, status));
  };
  test("the salon and the client should have their own status", () => {
    const salon = [1, 2, 4, 5, 7, 8, 10];
    expect(allowed("own", "owner")).toEqual(salon);
    expect(allowed("pro", "professional")).toEqual(salon);
    expect(allowed("cli", "client")).toEqual([1, 3, 4, 6, 7, 8, 9, 11]);
    expect(allowed("adm", "admin")).toEqual(EVERY_STATUS.slice(1));
  });
  test("who is outside should not change anything", () => {
    for (const role of ["owner", "professional", "client"]) {
      expect(allowed("other", role)).toEqual([]);
    }
    expect(getSides(null, null, {})).toEqual({ salon: false, client: false });
  });
  test("a client should not become the salon by filling the professional", () => {
    const forged = { ...request, professionalId: "cli" };
    expect(allowed("cli", "client", forged)).not.toContain(10);
  });
  test("only who works in the salon should attend", () => {
    const works = (user: any) => worksFor(user, owner);
    expect(works({ _id: "own", role: "owner" })).toBe(true);
    expect(works({ role: "professional", ownerId: "salon" })).toBe(true);
    expect(works({ role: "professional", ownerId: "other" })).toBe(false);
    expect(works({ role: "client", ownerId: "salon" })).toBe(false);
    expect(works(null)).toBe(false);
  });
});
