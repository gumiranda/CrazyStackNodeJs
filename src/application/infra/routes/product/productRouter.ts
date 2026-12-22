import { authLogged, authProfessional } from "@/application/infra/middlewares";
import {
  addProductAdapter,
  loadProductAdapter,
  deleteProductAdapter,
  updateProductAdapter,
  loadProductByPageAdapter,
} from "./productAdapter";
import {
  addProductPostSchema,
  loadProductGetSchema,
  deleteProductSchema,
  updateProductSchema,
  loadProductByPageGetSchema,
} from "./productSchema";

async function product(fastify: any, options: any) {
  fastify.addHook("preHandler", authLogged());
  fastify.post(
    "/product/add",
    { ...addProductPostSchema, preHandler: authProfessional() },
    addProductAdapter()
  );
  fastify.get("/product/load", loadProductGetSchema, loadProductAdapter());
  fastify.get(
    "/product/loadByPage",
    loadProductByPageGetSchema,
    loadProductByPageAdapter()
  );
  fastify.delete(
    "/product/delete",
    { ...deleteProductSchema, preHandler: authProfessional() },
    deleteProductAdapter()
  );
  fastify.patch(
    "/product/update",
    { ...updateProductSchema, preHandler: authProfessional() },
    updateProductAdapter()
  );
}
export { product };
