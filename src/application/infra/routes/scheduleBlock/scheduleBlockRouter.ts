import { authProfessional } from "@/application/infra/middlewares";
import {
  addScheduleBlockAdapter,
  deleteScheduleBlockAdapter,
  loadScheduleBlockByPageAdapter,
} from "./scheduleBlockAdapter";
import {
  addScheduleBlockPostSchema,
  deleteScheduleBlockSchema,
  loadScheduleBlockByPageGetSchema,
} from "./scheduleBlockSchema";

async function scheduleBlock(fastify: any, options: any) {
  fastify.addHook("preHandler", authProfessional());
  fastify.post(
    "/scheduleBlock/add",
    addScheduleBlockPostSchema,
    addScheduleBlockAdapter()
  );
  fastify.get(
    "/scheduleBlock/loadByPage",
    loadScheduleBlockByPageGetSchema,
    loadScheduleBlockByPageAdapter()
  );
  fastify.delete(
    "/scheduleBlock/delete",
    deleteScheduleBlockSchema,
    deleteScheduleBlockAdapter()
  );
}
export { scheduleBlock };
