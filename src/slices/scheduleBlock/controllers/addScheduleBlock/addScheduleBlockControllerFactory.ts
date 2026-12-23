import { makeLogController } from "@/application/decorators/logControllerFactory";
import { makeValidationComposite } from "@/application/factories";
import { Controller } from "@/application/infra/contracts";
import { makeAddScheduleBlockFactory } from "@/slices/scheduleBlock/useCases";
import { AddScheduleBlockController } from "@/slices/scheduleBlock/controllers";

export const makeAddScheduleBlockController = (): Controller =>
  makeLogController(
    "addScheduleBlock",
    new AddScheduleBlockController(
      makeValidationComposite(["name", "ownerId", "initDate", "endDate"]),
      makeAddScheduleBlockFactory()
    )
  );
