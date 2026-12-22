import { RequestData } from "@/slices/request/entities";
import { Requester } from "@/slices/request/validators/permission/permission";

export interface IUpdateRequestById {
  updateRequestById(
    id: string,
    data: Partial<RequestData>,
    requester: Requester
  ): Promise<RequestData>;
  /** Cancels as the salon or as the client, depending on who is asking. */
  cancelRequestById(id: string, requester: Requester): Promise<RequestData>;
}
