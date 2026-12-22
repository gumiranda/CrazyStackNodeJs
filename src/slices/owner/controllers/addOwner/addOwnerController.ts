/* eslint-disable no-unsafe-optional-chaining */
import {
  HttpRequest,
  HttpResponse,
  Validation,
  badRequest,
  ok,
} from "@/application/helpers";
import { Controller } from "@/application/infra/contracts";
import type { Transaction } from "@/application/infra/database/transaction";
import { AddOwner, LoadOwner } from "@/slices/owner/useCases";
import { daysValidator, handleHoursErrors } from "@/slices/owner/validations";
import { UpdateUser } from "@/slices/user/useCases";

export class AddOwnerController extends Controller {
  constructor(
    private readonly validation: Validation,
    private readonly addOwner: AddOwner,
    private readonly loadOwner: LoadOwner,
    private readonly updateUser: UpdateUser,
    private readonly runInTransaction: Transaction
  ) {
    super();
  }
  async execute(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    const errors = this.validation.validate(httpRequest?.body);
    daysValidator({ errors, body: httpRequest?.body });
    handleHoursErrors({ errors, body: httpRequest?.body });
    if (errors?.length > 0) {
      return badRequest(errors);
    }
    const userId = httpRequest?.userId;
    // The user that points to no business could not try again: "Owner already exists"
    return this.runInTransaction(async () => {
      const ownerExists = await this.loadOwner({
        fields: { createdById: userId },
        options: {},
      });
      if (ownerExists && httpRequest?.userLogged?.role !== "admin") {
        return badRequest([{ field: "createdById", message: "Owner already exists" }]);
      }
      const ownerCreated = await this.addOwner({
        ...httpRequest?.body,
        createdById: userId,
      });
      if (ownerCreated) {
        const userUpdated = await this.updateUser(
          { fields: { _id: userId }, options: {} },
          { ownerId: ownerCreated._id, myOwnerId: userId }
        );
        if (!userUpdated) {
          throw new Error("User not updated");
        }
      }
      return ok(ownerCreated);
    });
  }
}
