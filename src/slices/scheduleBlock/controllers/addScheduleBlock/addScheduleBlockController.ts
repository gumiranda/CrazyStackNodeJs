import {
  HttpRequest,
  HttpResponse,
  Validation,
  badRequest,
  ok,
} from "@/application/helpers";
import { Controller } from "@/application/infra/contracts";
import { AddScheduleBlock } from "@/slices/scheduleBlock/useCases";

export class AddScheduleBlockController extends Controller {
  constructor(
    private readonly validation: Validation,
    private readonly addScheduleBlock: AddScheduleBlock
  ) {
    super();
  }
  async execute(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    const errors = this.validation.validate(httpRequest?.body);
    if (errors?.length > 0) {
      return badRequest(errors);
    }
    const scheduleBlockCreated = await this.addScheduleBlock(httpRequest?.body, {
      userId: httpRequest?.userId,
      role: httpRequest?.userLogged?.role,
    });
    return ok(scheduleBlockCreated);
  }
}
