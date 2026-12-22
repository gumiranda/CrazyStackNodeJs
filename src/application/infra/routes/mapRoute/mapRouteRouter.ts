import { authLogged } from "@/application/infra/middlewares";
import {
  addMapRouteAdapter,
  loadMapRouteAdapter,
  deleteMapRouteAdapter,
  updateMapRouteAdapter,
  loadMapRouteByPageAdapter,
  loadDirectionsAdapter,
  loadPlacesAdapter,
} from "./mapRouteAdapter";
import {
  addMapRoutePostSchema,
  loadMapRouteGetSchema,
  deleteMapRouteSchema,
  updateMapRouteSchema,
  loadMapRouteByPageGetSchema,
  loadDirectionsGetSchema,
  loadPlacesGetSchema,
} from "./mapRouteSchema";
import {
  disconnectRedis,
  invalidateRedis,
  onSendRedis,
  preHandlerRedis,
} from "../../redis";

async function mapRoute(fastify: any) {
  fastify.addHook("preHandler", authLogged());
  fastify.addHook(
    "preHandler",
    preHandlerRedis([
      {
        domain: "mapRoute",
        endpoints: ["load", "loadByPage"],
        seconds: 60,
        records: true,
      },
      // Answers of Google Maps: the same for everyone
      { domain: "mapRoute", endpoints: ["directions", "places"], seconds: 60 * 60 },
    ])
  );
  fastify.addHook("onSend", onSendRedis);
  fastify.addHook("onSend", invalidateRedis("mapRoute"));
  fastify.addHook("onClose", async () => disconnectRedis());
  fastify.post("/mapRoute/add", addMapRoutePostSchema, addMapRouteAdapter());
  fastify.get("/mapRoute/load", loadMapRouteGetSchema, loadMapRouteAdapter());
  fastify.get("/mapRoute/directions", loadDirectionsGetSchema, loadDirectionsAdapter());
  fastify.get("/mapRoute/places", loadPlacesGetSchema, loadPlacesAdapter());
  fastify.get(
    "/mapRoute/loadByPage",
    loadMapRouteByPageGetSchema,
    loadMapRouteByPageAdapter()
  );
  fastify.delete("/mapRoute/delete", deleteMapRouteSchema, deleteMapRouteAdapter());
  fastify.patch("/mapRoute/update", updateMapRouteSchema, updateMapRouteAdapter());
}
export { mapRoute };
