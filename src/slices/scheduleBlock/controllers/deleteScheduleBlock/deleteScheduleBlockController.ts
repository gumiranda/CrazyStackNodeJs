import {
  HttpRequest,
  HttpResponse,
  Validation,
  badRequest,
  ok,
} from "@/application/helpers";
import { teamScope } from "@/application/helpers/http/accessScope";
import { Controller } from "@/application/infra/contracts";
import { DeleteScheduleBlock } from "@/slices/scheduleBlock/useCases";

export class DeleteScheduleBlockController extends Controller {
  constructor(
    private readonly validation: Validation,
    private readonly deleteScheduleBlock: DeleteScheduleBlock
  ) {
    super();
  }
  async execute(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    const errors = this.validation.validate(httpRequest?.query);
    if (errors?.length > 0) {
      return badRequest(errors);
    }
    const scheduleBlockDeleted = await this.deleteScheduleBlock({
      fields: teamScope(httpRequest, httpRequest?.query),
      options: {},
    });
    return ok(scheduleBlockDeleted);
  }
}
