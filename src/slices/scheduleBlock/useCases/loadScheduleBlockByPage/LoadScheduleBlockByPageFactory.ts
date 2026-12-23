import { makeDatabaseInstance } from "@/application/infra";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import { ScheduleBlockRepository } from "@/slices/scheduleBlock/repositories";
import {
  loadScheduleBlockByPage,
  LoadScheduleBlockByPage,
} from "@/slices/scheduleBlock/useCases";

export const makeLoadScheduleBlockByPageFactory = (): LoadScheduleBlockByPage =>
  loadScheduleBlockByPage(
    new ScheduleBlockRepository(makeDatabaseInstance(whiteLabel.database, "scheduleBlock"))
  );
