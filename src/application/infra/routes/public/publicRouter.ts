import { loadCategoryPlaceByPageAdapter } from "../categoryPlace/categoryPlaceAdapter";
import { loadCategoryPlaceByPageGetSchema } from "../categoryPlace/categoryPlaceSchema";
import { loadOwnerAdapter, loadOwnerByPageAdapter } from "../owner/ownerAdapter";
import { loadOwnerByPageGetSchema, loadOwnerGetSchema } from "../owner/ownerSchema";
import { loadPlaceAdapter, loadPlaceByPageAdapter } from "../place/placeAdapter";
import { loadPlaceByPageGetSchema, loadPlaceGetSchema } from "../place/placeSchema";
import { loadServiceByPageAdapter } from "../service/serviceAdapter";
import { loadServiceByPageGetSchema } from "../service/serviceSchema";
import { loadUserByPageAdapter } from "../user/userAdapter";
import { loadUserByPageGetSchema } from "../user/userSchema";

/** Same contract as the private route, but nobody has to send a token. */
const withoutLogin = ({ schema: { headers, security, ...schema } }: any) => ({ schema });

async function publica(fastify: any) {
  fastify.get(
    "/public/user/loadByPage",
    withoutLogin(loadUserByPageGetSchema),
    loadUserByPageAdapter()
  );
  fastify.get("/public/owner/load", withoutLogin(loadOwnerGetSchema), loadOwnerAdapter());

  fastify.get(
    "/public/owner/loadByPage",
    withoutLogin(loadOwnerByPageGetSchema),
    loadOwnerByPageAdapter()
  );
  fastify.get(
    "/public/service/loadByPage",
    withoutLogin(loadServiceByPageGetSchema),
    loadServiceByPageAdapter()
  );
  fastify.get(
    "/public/place/loadByPage",
    withoutLogin(loadPlaceByPageGetSchema),
    loadPlaceByPageAdapter()
  );
  fastify.get("/public/place/load", withoutLogin(loadPlaceGetSchema), loadPlaceAdapter());
  fastify.get(
    "/public/categoryPlace/loadByPage",
    withoutLogin(loadCategoryPlaceByPageGetSchema),
    loadCategoryPlaceByPageAdapter()
  );
}
export { publica };
