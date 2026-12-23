import { Query } from "@/application/types";

export interface DeleteScheduleBlockRepository {
  deleteScheduleBlock(query: Query): Promise<boolean>;
}
