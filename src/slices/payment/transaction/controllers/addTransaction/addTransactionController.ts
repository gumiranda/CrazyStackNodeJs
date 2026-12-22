import {
  HttpRequest,
  HttpResponse,
  Validation,
  badRequest,
  ok,
} from "@/application/helpers";
import { Controller } from "@/application/infra/contracts";
import { ConfirmPayment } from "@/slices/payment/transaction/useCases";

/** Receives the events of the payment gateway: only its webhook route uses it. */
export class AddTransactionController extends Controller {
  constructor(
    private readonly validation: Validation,
    private readonly confirmPayment: ConfirmPayment
  ) {
    super();
  }
  async execute(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    const errors = this.validation.validate(httpRequest?.body);
    if (errors?.length > 0) {
      return badRequest(errors);
    }
    const processed = await this.confirmPayment(httpRequest?.body);
    return ok({ processed });
  }
}
