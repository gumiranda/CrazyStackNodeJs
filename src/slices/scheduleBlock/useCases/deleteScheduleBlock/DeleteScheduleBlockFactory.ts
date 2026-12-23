import { makeDatabaseInstance } from "@/application/infra";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import { ScheduleBlockRepository } from "@/slices/scheduleBlock/repositories";
import { deleteScheduleBlock, DeleteScheduleBlock } from "@/slices/scheduleBlock/useCases";

export const makeDeleteScheduleBlockFactory = (): DeleteScheduleBlock =>
  deleteScheduleBlock(
    new ScheduleBlockRepository(makeDatabaseInstance(whiteLabel.database, "scheduleBlock"))
  );
