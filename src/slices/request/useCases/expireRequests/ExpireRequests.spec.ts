import { mock, MockProxy } from "jest-mock-extended";
import MockDate from "mockdate";
import {
  LoadRequestByPageRepository,
  UpdateRequestRepository,
} from "@/slices/request/repositories";
import { expireRequests } from "./ExpireRequests";

describe("expireRequests", () => {
  let repository: MockProxy<LoadRequestByPageRepository & UpdateRequestRepository>;
  let waiting: any[];
  const now = new Date("2043-02-23T12:00:00.000Z");
  beforeEach(() => {
    MockDate.set(now);
    repository = mock();
    repository.loadRequestByPage.mockImplementation(async ({ fields }: any) => {
      const found = waiting.filter(({ status }) => status === fields.status);
      return { requests: found.slice(0, 10), total: found.length };
    });
    repository.updateRequest.mockImplementation(async ({ fields }: any, data: any) => {
      const request = waiting.find(
        ({ _id, status }) => _id === fields._id && status === fields.status
      );
      return request ? Object.assign(request, data) : null;
    });
  });
  afterEach(() => MockDate.reset());

  test("should close every request that nobody answered, of any page", async () => {
    waiting = Array.from({ length: 25 }, (_, index) => ({
      _id: String(index),
      status: [0, 5, 6][index % 3],
      initDate: "2043-02-23T11:00:00.000Z",
    }));
    await expect(expireRequests(repository)()).resolves.toBe(25);
    expect(waiting.every(({ status }) => status === 4)).toBe(true);
    expect(repository.loadRequestByPage.mock.calls[0][0].fields).toEqual({
      status: 0,
      isPastinitDate: now,
    });
  });
  test("should not touch a time to come, even if the database returns it", async () => {
    // 11:30 in Brasília is 14:30Z, but as text it comes before 12:00
    waiting = [{ _id: "1", status: 0, initDate: "2043-02-23T11:30:00-03:00" }];
    await expect(expireRequests(repository)()).resolves.toBe(0);
    expect(waiting[0].status).toBe(0);
  });
  test("should stop when someone answers in the meantime", async () => {
    waiting = [{ _id: "1", status: 0, initDate: "2043-02-23T11:00:00.000Z" }];
    repository.updateRequest.mockResolvedValue(null);
    await expect(expireRequests(repository)()).resolves.toBe(0);
    expect(repository.updateRequest).toHaveBeenCalledTimes(1);
  });
  test("should do nothing when the database has no answer", async () => {
    repository.loadRequestByPage.mockResolvedValue(null);
    await expect(expireRequests(repository)()).resolves.toBe(0);
  });
});
