import { authLogged, authProfessional } from "@/application/infra/middlewares";
import {
  addAppointmentAdapter,
  loadAppointmentAdapter,
  deleteAppointmentAdapter,
  updateAppointmentAdapter,
  loadAppointmentByPageAdapter,
  loadAvailableTimesAdapter,
  loadInvoiceAdapter,
} from "./appointmentAdapter";
import {
  addAppointmentPostSchema,
  loadAppointmentGetSchema,
  deleteAppointmentSchema,
  updateAppointmentSchema,
  loadAppointmentByPageGetSchema,
  loadAvailableTimesSchema,
  loadInvoiceSchema,
} from "./appointmentSchema";

async function appointment(fastify: any, options: any) {
  fastify.addHook("preHandler", authLogged());
  // A client books through /request/add, and the salon answers
  fastify.post(
    "/appointment/add",
    { ...addAppointmentPostSchema, preHandler: authProfessional() },
    addAppointmentAdapter()
  );
  fastify.get("/appointment/load", loadAppointmentGetSchema, loadAppointmentAdapter());
  fastify.get("/appointment/loadInvoice", loadInvoiceSchema, loadInvoiceAdapter());
  fastify.get(
    "/appointment/loadAvailableTimes",
    loadAvailableTimesSchema,
    loadAvailableTimesAdapter()
  );
  fastify.get(
    "/appointment/loadByPage",
    loadAppointmentByPageGetSchema,
    loadAppointmentByPageAdapter()
  );
  fastify.delete(
    "/appointment/delete",
    deleteAppointmentSchema,
    deleteAppointmentAdapter()
  );
  fastify.patch(
    "/appointment/update",
    updateAppointmentSchema,
    updateAppointmentAdapter()
  );
}
export { appointment };
