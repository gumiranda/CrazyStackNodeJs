import { makeLogController } from "@/application/decorators/logControllerFactory";
import { makeValidationComposite } from "@/application/factories";
import { Controller } from "@/application/infra/contracts";
import { makeDeleteScheduleBlockFactory } from "@/slices/scheduleBlock/useCases";
import { DeleteScheduleBlockController } from "@/slices/scheduleBlock/controllers";

export const makeDeleteScheduleBlockController = (): Controller =>
  makeLogController(
    "deleteScheduleBlock",
    new DeleteScheduleBlockController(
      makeValidationComposite(["_id"]),
      makeDeleteScheduleBlockFactory()
    )
  );
