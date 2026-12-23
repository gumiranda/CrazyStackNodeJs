import { makeLogController } from "@/application/decorators/logControllerFactory";
import { makeValidationComposite } from "@/application/factories";
import { Controller } from "@/application/infra/contracts";
import { makeLoadScheduleBlockByPageFactory } from "@/slices/scheduleBlock/useCases";
import { LoadScheduleBlockByPageController } from "@/slices/scheduleBlock/controllers";

export const makeLoadScheduleBlockByPageController = (): Controller =>
  makeLogController(
    "loadScheduleBlockByPage",
    new LoadScheduleBlockByPageController(
      makeValidationComposite(["page"]),
      makeLoadScheduleBlockByPageFactory()
    )
  );
