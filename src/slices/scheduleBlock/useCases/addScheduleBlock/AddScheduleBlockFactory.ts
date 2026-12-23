import { makeDatabaseInstance } from "@/application/infra";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import { OwnerRepository } from "@/slices/owner/repositories";
import { ScheduleBlockRepository } from "@/slices/scheduleBlock/repositories";
import { addScheduleBlock, AddScheduleBlock } from "@/slices/scheduleBlock/useCases";
import { UserRepository } from "@/slices/user/repositories";

export const makeAddScheduleBlockFactory = (): AddScheduleBlock =>
  addScheduleBlock(
    new ScheduleBlockRepository(
      makeDatabaseInstance(whiteLabel.database, "scheduleBlock")
    ),
    new OwnerRepository(makeDatabaseInstance(whiteLabel.database, "owner")),
    new UserRepository(makeDatabaseInstance(whiteLabel.database, "users"))
  );
