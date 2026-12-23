import { QueryScheduleBlocks, ScheduleBlockData } from "@/slices/scheduleBlock/entities";

export interface LoadScheduleBlocksRepository {
  /** What blocks the professional in the period: their own blocks and the salon's. */
  loadScheduleBlocks(query: QueryScheduleBlocks): Promise<ScheduleBlockData[]>;
}
