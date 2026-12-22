/* eslint-disable no-unsafe-optional-chaining */
import {
  Authentication,
  HttpRequest,
  HttpResponse,
  Validation,
  badRequest,
  forbidden,
  addDays,
  ok,
} from "@/application/helpers";
import { Controller } from "@/application/infra/contracts";
import { AddUser, LoadUser } from "@/slices/user/useCases";
import { AddAccount } from "@/slices/account/useCases";
import { ConflictError, EmailInUseError, InvalidParamError } from "@/application/errors";
import emailValidator from "deep-email-validator";
import type { PublishMessage } from "@/application/infra/messaging";
import type { Transaction } from "@/application/infra/database/transaction";
import slug from "slug";

export class SignupController extends Controller {
  constructor(
    private readonly validation: Validation,
    private readonly addUser: AddUser,
    private readonly loadUser: LoadUser,
    private readonly authentication: Authentication,
    private readonly addAccount: AddAccount,
    private readonly publishMessage: PublishMessage,
    private readonly runInTransaction: Transaction
  ) {
    super();
  }
  async execute(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    const errors = this.validation.validate(httpRequest?.body);
    if (errors?.length > 0) {
      return badRequest(errors);
    }
    const { email, password, role, cpf, cnpj } = httpRequest?.body;
    //  if (env.environment !== "test") {
    const { validators = null } = (await emailValidator(email)) || {};
    const {
      regex = null,
      typo = null,
      disposable = null,
      smtp = null,
      mx = null,
    } = validators || {};
    if (
      !regex?.valid ||
      !typo?.valid ||
      !disposable?.valid ||
      (!smtp?.valid && smtp?.reason !== "Timeout") ||
      !mx?.valid
    ) {
      return badRequest([new InvalidParamError("email")]);
    }
    // }
    const userValidation = [
      this.loadUser({
        fields: { email },
        options: { projection: { password: 0 } },
      }),
    ];
    if (cpf?.length > 0) {
      userValidation.push(
        this.loadUser({
          fields: { cpf },
          options: { projection: { password: 0 } },
        })
      );
    }
    if (cnpj?.length > 0) {
      userValidation.push(
        this.loadUser({
          fields: { cnpj },
          options: { projection: { password: 0 } },
        })
      );
    }
    const userValidationResult = await Promise.all(userValidation);
    for (const user of userValidationResult) {
      if (user) {
        return forbidden(new EmailInUseError());
      }
    }
    delete httpRequest?.body?.passwordConfirmation;
    let genSlug = true;
    let userSlug = slug(httpRequest?.body?.name);
    while (genSlug) {
      const hasSlug = await this.loadUser({
        fields: { slug: userSlug },
        options: { projection: { password: 0 } },
      });
      if (hasSlug) {
        const slugSuffix = Math.floor(Math.random() * 9999999).toString();
        userSlug = slug(`${httpRequest?.body?.name} ${slugSuffix}`);
      } else {
        genSlug = false;
      }
    }
    try {
      // Everything or nothing: an error never leaves a user without its business or its e-mail
      const signedUp = await this.runInTransaction(async () => {
        const user = await this.addUser({ ...httpRequest?.body, slug: userSlug });
        const { accessToken = null, refreshToken = null } =
          (await this.authentication.auth(email, password)) || {};
        if (!user?._id || !accessToken || !refreshToken) {
          throw new Error("The new user could not be authenticated");
        }
        await this.addAccount({
          createdById: user._id,
          name: user.name,
          refreshToken,
          active: true,
          expiresAt: addDays(new Date(), 1) as unknown as string,
        });
        const message = JSON.stringify({ userCreated: { _id: user._id, email } });
        if (role === "owner") {
          await this.publishMessage({ topic: "newOwner", message });
        }
        await this.publishMessage({ topic: "sendEmailVerification", message });
        return { user, accessToken, refreshToken };
      });
      return ok(signedUp);
    } catch (error) {
      // Two requests with the same e-mail at the same time
      if (error instanceof ConflictError) {
        return forbidden(new EmailInUseError());
      }
      throw error;
    }
  }
}
