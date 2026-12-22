/* eslint-disable no-unsafe-optional-chaining */
import {
  HttpRequest,
  HttpResponse,
  Validation,
  badRequest,
  ok,
} from "@/application/helpers";
import { Controller } from "@/application/infra/contracts";
import { IUpdateRequestById } from "@/slices/request/useCases";

export class DeleteAppointmentController extends Controller {
  constructor(
    private readonly validation: Validation,
    private readonly updateRequest: IUpdateRequestById
  ) {
    super();
  }
  async execute(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    const errors = this.validation.validate(httpRequest?.query);
    if (errors?.length > 0) {
      return badRequest(errors);
    }
    await this.updateRequest.cancelRequestById(httpRequest?.query?.requestId, {
      userId: httpRequest?.userId,
      role: httpRequest?.userLogged?.role,
    });
    return ok(true);
  }
}
