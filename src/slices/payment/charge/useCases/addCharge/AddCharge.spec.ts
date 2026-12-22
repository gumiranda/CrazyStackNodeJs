import { ConflictError } from "@/application/errors";
import { addCharge } from "./AddCharge";

describe("AddCharge", () => {
  const data: any = { correlationID: "order-1", value: 2990, createdById: "me" };
  const repository = { loadCharge: jest.fn(), addCharge: jest.fn() };
  const gateway: any = { createCharge: jest.fn() };
  const testInstance = addCharge(repository as any, gateway);
  beforeEach(() => {
    repository.loadCharge.mockResolvedValue(null);
    repository.addCharge.mockImplementation(async (charge) => charge);
    gateway.createCharge.mockResolvedValue({ charge: { status: "ACTIVE", value: 2990 } });
  });

  test("should store the charge that the gateway created", async () => {
    expect(await testInstance(data)).toMatchObject({ ...data, status: "ACTIVE" });
  });
  test("should not charge again when the same request is repeated", async () => {
    const stored = { ...data, status: "ACTIVE" };
    repository.loadCharge.mockResolvedValueOnce(stored);
    expect(await testInstance(data)).toBe(stored);
    expect(gateway.createCharge).not.toHaveBeenCalled();
  });
  test("should not give the charge of someone else", async () => {
    repository.loadCharge.mockResolvedValueOnce({ ...data, createdById: "other" });
    await expect(testInstance(data)).rejects.toThrow(ConflictError);
    expect(gateway.createCharge).not.toHaveBeenCalled();
  });
  test("should not store a charge that the gateway did not create", async () => {
    gateway.createCharge.mockResolvedValueOnce({ error: "refused" });
    expect(await testInstance(data)).toBeNull();
    gateway.createCharge.mockRejectedValueOnce(new Error("network"));
    await expect(testInstance(data)).rejects.toThrow("network");
    expect(repository.addCharge).not.toHaveBeenCalled();
  });
});
