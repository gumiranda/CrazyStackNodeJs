import { makeLogController } from "@/application/decorators/logControllerFactory";
import { makeValidationComposite } from "@/application/factories";
import { Controller } from "@/application/infra/contracts";
import { DeleteAppointmentController } from "@/slices/appointment/controllers";
import { makeUpdateRequestByIdFactory } from "@/slices/request/useCases";

export const makeDeleteAppointmentController = (): Controller => {
  const requiredFields = ["requestId"];
  return makeLogController(
    "deleteAppointment",
    new DeleteAppointmentController(
      makeValidationComposite(requiredFields),
      makeUpdateRequestByIdFactory()
    )
  );
};
