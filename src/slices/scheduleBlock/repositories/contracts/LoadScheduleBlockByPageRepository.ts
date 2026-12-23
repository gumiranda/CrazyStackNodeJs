import { ScheduleBlockPaginated } from "@/slices/scheduleBlock/entities";
import { Query } from "@/application/types";

export interface LoadScheduleBlockByPageRepository {
  loadScheduleBlockByPage(query: Query): Promise<ScheduleBlockPaginated | null>;
}
