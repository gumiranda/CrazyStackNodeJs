import { parseJSON } from "@/application/helpers/utils";
import { makeUpdateRouteDriverController } from "@/slices/routeDriver/controllers";
import { makeUpdateRouteDriverFactory } from "@/slices/routeDriver/useCases";

export const updatePositionConsumer = {
  topic: "updatePosition",
  callback: async (message: string) => {
    const { userId, routeDriverId, lat, lng, route_id } = parseJSON(message) ?? {};
    if (!userId) {
      return;
    }
    const { statusCode } = await makeUpdateRouteDriverController().handle({
      body: { updatedAt: new Date() },
      params: {},
      headers: {},
      userId,
      query: { _id: routeDriverId, lat, lng, routeId: route_id },
      userLogged: {},
    });
    // The controller already logged the reason: the broker only has to deliver it again
    if (statusCode >= 500) {
      throw new Error("Position not stored");
    }
  },
};
export const routeDriverFinishedConsumer = {
  topic: "routeDriverFinished",
  callback: async (message: string) => {
    const { routeDriverId, routeId, newStatus, currentStatus, userId } =
      parseJSON(message) ?? {};
    if (!routeDriverId || !userId || currentStatus === "finished") {
      return;
    }
    await makeUpdateRouteDriverFactory()(
      {
        fields: { _id: routeDriverId, routeId, createdById: userId },
        options: {},
      },
      { status: newStatus } as any
    );
  },
};
