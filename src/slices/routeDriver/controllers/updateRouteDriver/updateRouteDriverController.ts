/* eslint-disable no-unsafe-optional-chaining */
import {
  HttpRequest,
  HttpResponse,
  Validation,
  badRequest,
  ok,
} from "@/application/helpers";
import { Controller } from "@/application/infra/contracts";
import { UpdateRouteDriver } from "@/slices/routeDriver/useCases";
import { LoadMapRoute } from "@/slices/mapRoute/useCases";
import { DirectionsResponseData } from "@googlemaps/google-maps-services-js";
import type { PublishMessage } from "@/application/infra/messaging";
import { parseJSON } from "@/application/helpers/utils/parseJSON";

export class UpdateRouteDriverController extends Controller {
  constructor(
    private readonly validationQuery: Validation,
    private readonly validationBody: Validation,
    private readonly updateRouteDriver: UpdateRouteDriver,
    private readonly loadMapRoute: LoadMapRoute,
    private readonly publishMessage: PublishMessage
  ) {
    super();
  }
  async execute(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    const errorsBody = this.validationBody.validate(httpRequest?.body);
    if (errorsBody?.length > 0) {
      return badRequest(errorsBody);
    }
    const errorsQuery = this.validationQuery.validate(httpRequest?.query);
    if (errorsQuery?.length > 0) {
      return badRequest(errorsQuery);
    }
    const [routeDriverOutput, routeOutput] = await Promise.all([
      this.updateRouteDriver(
        {
          fields: {
            ...httpRequest?.query,
            createdById: httpRequest?.userId,
          },
          options: {},
        },
        httpRequest?.body
      ),
      this.loadMapRoute({ fields: { _id: httpRequest?.query?.routeId }, options: {} }),
    ]);
    const { routeDriver, countRouteDriver } = routeDriverOutput;
    const directions: DirectionsResponseData | null = parseJSON(routeOutput?.directions);
    const lastPoint =
      directions?.routes?.[0]?.legs?.[0]?.steps?.slice(-1)[0]?.end_location;
    const hasArrived =
      !!lastPoint &&
      lastPoint.lat === httpRequest?.query?.lat &&
      lastPoint.lng === httpRequest?.query?.lng;
    if (hasArrived && routeDriver && routeDriver.status !== "finished") {
      await this.publishMessage({
        topic: "routeDriverFinished",
        message: JSON.stringify({
          routeDriverId: routeDriver._id,
          routeId: routeDriver.routeId,
          newStatus: "finished",
          currentStatus: routeDriver.status,
          userId: httpRequest?.userId,
        }),
      });
    }
    return ok({ routeDriverOutput, routeDriver, countRouteDriver });
  }
}
