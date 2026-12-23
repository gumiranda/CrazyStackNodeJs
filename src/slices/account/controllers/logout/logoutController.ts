import {
  HttpRequest,
  HttpResponse,
  Validation,
  badRequest,
  ok,
} from "@/application/helpers";
import { hashToken } from "@/application/helpers/utils/generateToken";
import { Controller } from "@/application/infra/contracts";
import { DeleteAccount } from "@/slices/account/useCases";

export class LogoutController extends Controller {
  constructor(
    private readonly validation: Validation,
    private readonly deleteAccount: DeleteAccount
  ) {
    super();
  }
  /** Closes the session of the token or, with `everywhere`, the ones of all devices. */
  async execute(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    const errors = this.validation.validate(httpRequest?.query);
    if (errors?.length > 0) {
      return badRequest(errors);
    }
    const createdById = httpRequest?.userId;
    const refreshToken = hashToken(httpRequest?.headers?.refreshtoken);
    const closed = await this.deleteAccount({
      fields: httpRequest?.query?.everywhere
        ? { createdById }
        : { createdById, refreshToken },
      options: {},
    });
    return ok({ closed: !!closed });
  }
}
