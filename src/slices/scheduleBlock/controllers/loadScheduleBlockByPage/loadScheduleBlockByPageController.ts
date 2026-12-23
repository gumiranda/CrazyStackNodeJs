import {
  HttpRequest,
  HttpResponse,
  Validation,
  badRequest,
  ok,
} from "@/application/helpers";
import { teamScope } from "@/application/helpers/http/accessScope";
import { Controller } from "@/application/infra/contracts";
import { LoadScheduleBlockByPage } from "@/slices/scheduleBlock/useCases";

export class LoadScheduleBlockByPageController extends Controller {
  constructor(
    private readonly validation: Validation,
    private readonly loadScheduleBlockByPage: LoadScheduleBlockByPage
  ) {
    super();
  }
  async execute(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    const errors = this.validation.validate(httpRequest?.query);
    if (errors?.length > 0) {
      return badRequest(errors);
    }
    const {
      page,
      sortBy = "initDate",
      typeSort = "asc",
      limitPerPage = 10,
      ...rest
    } = httpRequest?.query || {};
    const scheduleBlocksLoaded = await this.loadScheduleBlockByPage({
      fields: teamScope(httpRequest, rest),
      options: { sort: { [sortBy]: typeSort === "asc" ? 1 : -1 }, page, limitPerPage },
    });
    return ok(scheduleBlocksLoaded);
  }
}
