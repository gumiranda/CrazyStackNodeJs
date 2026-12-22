import { DeleteRequestRepository } from "@/slices/request/repositories";
import { RequestData } from "@/slices/request/entities";
import { Query } from "@/application/types";

export type DeleteRequest = (query: Query) => Promise<RequestData | null>;
export type DeleteRequestSignature = (
  deleteRequest: DeleteRequestRepository
) => DeleteRequest;
export const deleteRequest: DeleteRequestSignature =
  (deleteRequestRepository: DeleteRequestRepository) => (query: Query) => {
    return deleteRequestRepository.deleteRequest({
      ...query,
      fields: { ...query?.fields, status: { $in: STATUS_ARRAY_WITHOUT_APPOINTMENT } },
    });
  };
/** A booked or finished request keeps its appointment and order: cancel it instead. */
const STATUS_ARRAY_WITHOUT_APPOINTMENT = [0, 2, 3, 4, 5, 6, 8];
