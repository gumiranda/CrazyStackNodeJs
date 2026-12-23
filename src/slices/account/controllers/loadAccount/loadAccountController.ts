/* eslint-disable no-unsafe-optional-chaining */
import {
  Authentication,
  HttpRequest,
  HttpResponse,
  Validation,
  badRequest,
  unauthorized,
  ok,
} from "@/application/helpers";
import { sessionOf } from "@/application/helpers/auth/session";
import { hashToken } from "@/application/helpers/utils/generateToken";
import { Controller } from "@/application/infra/contracts";
import {
  LoadAccount,
  AddAccount,
  DeleteAccount,
  UpdateAccount,
} from "@/slices/account/useCases";

/** Several tabs renew at the same time with the same token: it still works for a while. */
const REUSE_WINDOW = 60 * 1000;

export class LoadAccountController extends Controller {
  constructor(
    private readonly validation: Validation,
    private readonly loadAccount: LoadAccount,
    private readonly addAccount: AddAccount,
    private readonly authentication: Authentication,
    private readonly updateAccount: UpdateAccount,
    private readonly deleteAccount: DeleteAccount
  ) {
    super();
  }
  /** Each token renews the session once and gives its place to the next one. */
  async execute(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    const errors = this.validation.validate(httpRequest?.body);
    if (errors?.length > 0) {
      return badRequest(errors);
    }
    const createdById = httpRequest?.userId as string;
    const session = await this.loadAccount({
      fields: {
        createdById,
        refreshToken: hashToken(httpRequest?.headers?.refreshtoken),
      },
      options: {},
    });
    if (!session) {
      return unauthorized();
    }
    const wasRenewed = session.active === false;
    if (new Date(session.expiresAt ?? 0) <= new Date()) {
      if (wasRenewed) {
        // Someone kept a copy of a token that was already replaced. It is not possible to
        // know who has the new one: every session of the user has to log in again
        await this.deleteAccount({ fields: { createdById }, options: {} });
      }
      return unauthorized();
    }
    const { accessToken = null, refreshToken = null } =
      (await this.authentication.authRefreshToken(createdById)) || {};
    if (!accessToken || !refreshToken) {
      return unauthorized();
    }
    if (!wasRenewed) {
      await this.updateAccount(
        { fields: { _id: session._id, active: true }, options: {} },
        {
          active: false,
          expiresAt: new Date(Date.now() + REUSE_WINDOW).toISOString(),
        }
      );
    }
    await this.addAccount(
      sessionOf({ _id: createdById, name: session.name }, refreshToken)
    );
    return ok({ accessToken, refreshToken });
  }
}
