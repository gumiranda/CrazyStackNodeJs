import { makeLogController } from "@/application/decorators/logControllerFactory";
import { makeValidationComposite } from "@/application/factories";
import { Controller } from "@/application/infra/contracts";
import { makeDeleteAccountFactory } from "@/slices/account/useCases";
import { LogoutController } from "@/slices/account/controllers";

export const makeLogoutController = (): Controller =>
  makeLogController(
    "logout",
    new LogoutController(makeValidationComposite([]), makeDeleteAccountFactory())
  );
