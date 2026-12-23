import {
  LoadRequestByPageRepository,
  UpdateRequestRepository,
} from "@/slices/request/repositories";
import { RequestData } from "@/slices/request/entities";

const UNAVAILABLE = 4;
/** Asked, by the client or as a new time by one of the sides, and never answered. */
const WAITING_STATUS_ARRAY = [0, 5, 6];

export type ExpireRequests = () => Promise<number>;
export type ExpireRequestsSignature = (
  requestRepository: LoadRequestByPageRepository & UpdateRequestRepository
) => ExpireRequests;
/** The time of the request came and nobody answered: it stops waiting. */
export const expireRequests: ExpireRequestsSignature = (requestRepository) => async () => {
  const now = new Date();
  const expirePage = async (status: number): Promise<number> => {
    const page = await requestRepository.loadRequestByPage({
      fields: { status, isPastinitDate: now },
      options: { page: 1, sort: { initDate: 1 } },
    });
    let expired = 0;
    for (const { _id, initDate } of page?.requests ?? []) {
      // MongoDB compares old dates, written with an offset, as text
      if (new Date(initDate) > now) {
        continue;
      }
      const updated = await requestRepository.updateRequest(
        // Only over the same status: an answer given meanwhile wins
        { fields: { _id, status }, options: {} },
        { status: UNAVAILABLE, updatedAt: now } as RequestData
      );
      expired += updated ? 1 : 0;
    }
    return expired;
  };
  let total = 0;
  for (const status of WAITING_STATUS_ARRAY) {
    let expired: number;
    do {
      expired = await expirePage(status);
      total += expired;
    } while (expired > 0);
  }
  return total;
};
