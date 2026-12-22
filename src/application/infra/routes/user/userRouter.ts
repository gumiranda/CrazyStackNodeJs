import { authLogged, authOwner } from "@/application/infra/middlewares";
import {
  addUserAdapter,
  loadUserAdapter,
  deleteUserAdapter,
  updateUserAdapter,
  loadUserByPageAdapter,
  loadUserByGeoNearAdapter,
} from "./userAdapter";
import {
  addUserPostSchema,
  loadUserGetSchema,
  deleteUserSchema,
  updateUserSchema,
  loadUserByPageGetSchema,
  loadUserByGeoNearSchema,
} from "./userSchema";

async function user(fastify: any) {
  fastify.addHook("preHandler", authLogged());
  fastify.post(
    "/user/add",
    { ...addUserPostSchema, preHandler: authOwner() },
    addUserAdapter()
  );
  fastify.get("/user/load", loadUserGetSchema, loadUserAdapter());
  fastify.get("/user/loadByPage", loadUserByPageGetSchema, loadUserByPageAdapter());
  fastify.get("/user/loadByGeoNear", loadUserByGeoNearSchema, loadUserByGeoNearAdapter());
  fastify.delete(
    "/user/delete",
    { ...deleteUserSchema, preHandler: authOwner() },
    deleteUserAdapter()
  );
  fastify.patch("/user/update", updateUserSchema, updateUserAdapter());
}
export { user };
