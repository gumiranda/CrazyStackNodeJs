/* eslint-disable no-unsafe-optional-chaining */
import {
  HttpRequest,
  HttpResponse,
  Validation,
  badRequest,
  ok,
} from "@/application/helpers";
import { Controller } from "@/application/infra/contracts";
import { type LoadUser } from "@/slices/user/useCases";
import type { PublishMessage } from "@/application/infra/messaging";

export class ResendVerificationEmailController extends Controller {
  constructor(
    private readonly validation: Validation,
    private readonly loadUser: LoadUser,
    private readonly publishMessage: PublishMessage
  ) {
    super();
  }
  async execute(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    const errors = this.validation.validate(httpRequest?.body);
    if (errors?.length > 0) {
      return badRequest(errors);
    }
    const { email } = httpRequest?.body;
    const user = await this.loadUser({
      fields: { email },
      options: { projection: { password: 0 } },
    });
    // The answer is the same without an account: it must not tell who has one
    if (user) {
      await this.publishMessage({
        topic: "resendEmailVerification",
        message: JSON.stringify({ userCreated: { email } }),
      });
    }
    return ok({ message: "Email sent successfully" });
  }
}
