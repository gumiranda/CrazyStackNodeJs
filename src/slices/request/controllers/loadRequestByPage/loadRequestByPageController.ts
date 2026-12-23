/* eslint-disable no-unsafe-optional-chaining */
import {
  HttpRequest,
  HttpResponse,
  Validation,
  badRequest,
  ok,
} from "@/application/helpers";
import { requestScope } from "@/application/helpers/http/accessScope";
import { Controller } from "@/application/infra/contracts";
import { LoadRequestByPage } from "@/slices/request/useCases";

export class LoadRequestByPageController extends Controller {
  constructor(
    private readonly validation: Validation,
    private readonly loadRequestByPage: LoadRequestByPage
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
      sortBy = "createdAt",
      typeSort = "asc",
      ...rest
    } = httpRequest?.query || {};
    const fields = requestScope(httpRequest, rest);
    const sort = { [sortBy]: typeSort === "asc" ? 1 : -1 };
    const options = { sort, page };
    const requestLoaded = await this.loadRequestByPage({
      fields,
      options,
    });
    return ok(requestLoaded);
  }
}
