import { authLogged, authOwner } from "@/application/infra/middlewares";
import {
  addOwnerAdapter,
  loadOwnerAdapter,
  deleteOwnerAdapter,
  updateOwnerAdapter,
  loadOwnerByPageAdapter,
} from "./ownerAdapter";
import {
  addOwnerPostSchema,
  loadOwnerGetSchema,
  deleteOwnerSchema,
  updateOwnerSchema,
  loadOwnerByPageGetSchema,
} from "./ownerSchema";

async function owner(fastify: any, options: any) {
  fastify.addHook("preHandler", authLogged());
  fastify.post(
    "/owner/add",
    { ...addOwnerPostSchema, preHandler: authOwner() },
    addOwnerAdapter()
  );
  fastify.get("/owner/load", loadOwnerGetSchema, loadOwnerAdapter());
  fastify.get("/owner/loadByPage", loadOwnerByPageGetSchema, loadOwnerByPageAdapter());
  fastify.delete(
    "/owner/delete",
    { ...deleteOwnerSchema, preHandler: authOwner() },
    deleteOwnerAdapter()
  );
  fastify.patch(
    "/owner/update",
    { ...updateOwnerSchema, preHandler: authOwner() },
    updateOwnerAdapter()
  );
}
export { owner };
