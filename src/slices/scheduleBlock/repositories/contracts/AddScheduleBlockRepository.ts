import { ScheduleBlockData } from "@/slices/scheduleBlock/entities";

export interface AddScheduleBlockRepository {
  addScheduleBlock(scheduleBlock: ScheduleBlockData): Promise<ScheduleBlockData | null>;
}
