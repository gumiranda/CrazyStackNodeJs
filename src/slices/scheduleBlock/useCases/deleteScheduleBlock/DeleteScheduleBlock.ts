import { DeleteScheduleBlockRepository } from "@/slices/scheduleBlock/repositories";
import { Query } from "@/application/types";

export type DeleteScheduleBlock = (query: Query) => Promise<boolean>;
export type DeleteScheduleBlockSignature = (
  deleteScheduleBlock: DeleteScheduleBlockRepository
) => DeleteScheduleBlock;
export const deleteScheduleBlock: DeleteScheduleBlockSignature =
  (deleteScheduleBlockRepository) => async (query) =>
    deleteScheduleBlockRepository.deleteScheduleBlock(query);
