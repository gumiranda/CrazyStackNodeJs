import { authLogged, authProfessional } from "@/application/infra/middlewares";
import {
  addCategoryAdapter,
  loadCategoryAdapter,
  deleteCategoryAdapter,
  updateCategoryAdapter,
  loadCategoryByPageAdapter,
} from "./categoryAdapter";
import {
  addCategoryPostSchema,
  loadCategoryGetSchema,
  deleteCategorySchema,
  updateCategorySchema,
  loadCategoryByPageGetSchema,
} from "./categorySchema";

async function category(fastify: any, options: any) {
  fastify.addHook("preHandler", authLogged());
  fastify.post(
    "/category/add",
    { ...addCategoryPostSchema, preHandler: authProfessional() },
    addCategoryAdapter()
  );
  fastify.get("/category/load", loadCategoryGetSchema, loadCategoryAdapter());
  fastify.get(
    "/category/loadByPage",
    loadCategoryByPageGetSchema,
    loadCategoryByPageAdapter()
  );
  fastify.delete(
    "/category/delete",
    { ...deleteCategorySchema, preHandler: authProfessional() },
    deleteCategoryAdapter()
  );
  fastify.patch(
    "/category/update",
    { ...updateCategorySchema, preHandler: authProfessional() },
    updateCategoryAdapter()
  );
}
export { category };
