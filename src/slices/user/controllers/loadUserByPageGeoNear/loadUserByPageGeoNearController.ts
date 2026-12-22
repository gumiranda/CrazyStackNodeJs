/* eslint-disable no-unsafe-optional-chaining */
import {
  HttpRequest,
  HttpResponse,
  Validation,
  badRequest,
  ok,
} from "@/application/helpers";
import { Controller } from "@/application/infra/contracts";
import { LoadUserByPageGeoNear } from "@/slices/user/useCases";

/** GeoJSON stores the longitude first. */
const [LNG, LAT] = [0, 1];

export class LoadUserByPageGeoNearController extends Controller {
  constructor(
    private readonly validation: Validation,
    private readonly loadUserByPageGeoNear: LoadUserByPageGeoNear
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
      limitPerPage = 10,
      ...rest
    } = httpRequest?.query || {};
    const fields = {
      ...rest,
      lng:
        httpRequest?.userLogged?.coord?.coordinates?.[LNG] ??
        httpRequest?.userLogged?.coord?.lng,
      lat:
        httpRequest?.userLogged?.coord?.coordinates?.[LAT] ??
        httpRequest?.userLogged?.coord?.lat,
    };
    const sort = { [sortBy]: typeSort === "asc" ? 1 : -1 };
    const options = { sort, page, userLoggedId: httpRequest?.userId, limitPerPage };
    const userLoaded = await this.loadUserByPageGeoNear({
      fields,
      options,
    });
    return ok(userLoaded);
  }
}
