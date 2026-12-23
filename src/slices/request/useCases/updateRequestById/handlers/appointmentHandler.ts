import {
  AddAppointmentRepository,
  LoadAppointmentRepository,
  UpdateAppointmentRepository,
} from "@/slices/appointment/repositories";
import { ConflictError, SlotTakenError } from "@/application/errors";
import { AppointmentData } from "@/slices/appointment/entities";
import {
  bookedTime,
  loadBookedServices,
  LoadServiceRepository,
} from "@/slices/service/repositories";
import { AbstractHandler } from "../contracts";

export class AppointmentHandler extends AbstractHandler {
  constructor(
    private readonly appointmentRepository: AddAppointmentRepository &
      LoadAppointmentRepository &
      UpdateAppointmentRepository,
    private readonly serviceRepository: LoadServiceRepository
  ) {
    super();
  }
  override async handle(request: any): Promise<any> {
    if (request?.status === 1 || request?.status === 7) {
      const appointmentCreated = await this.addAppointment({
        requestId: request?._id,
        name: "agendamentoCriado",
        message: request?.message,
        serviceId: request?.serviceId,
        serviceIds: request?.serviceIds,
        ownerId: request?.ownerId,
        professionalId: request?.professionalId,
        clientId: request?.clientId,
        createdById: request?.createdById,
        createdAt: new Date(),
        updatedAt: new Date(),
        status: 1,
        active: true,
        read: false,
        push: false,
        email: false,
        initDate: request?.initDate,
        endDate: request?.endDate,
        busyUntil: await this.busyUntil(request),
        cancelled: false,
        serviceName: request?.serviceName,
        professionalName: request?.professionalName,
        clientName: request?.clientName,
        ownerName: request?.ownerName,
      });
      if (!appointmentCreated) {
        throw new Error("Não foi possível criar o agendamento");
      }
    } else if (
      request?.status === 5 ||
      request?.status === 6 ||
      request?.status === 2 ||
      request?.status === 3
    ) {
      const appointmentFound = await this.appointmentRepository.loadAppointment({
        fields: { requestId: request?._id, active: true },
        options: {},
      });
      if (appointmentFound?._id) {
        const appointmentUpdated = await this.appointmentRepository.updateAppointment(
          {
            fields: { _id: appointmentFound?._id },
            options: {},
          },
          {
            status: request?.status,
            cancelledAt: new Date(),
            updatedAt: new Date(),
            cancelled: true,
            active: false,
            cancelledById: request?.updatedById,
          } as AppointmentData
        );
        if (!appointmentUpdated) {
          throw new Error("Não foi possível cancelar o agendamento");
        }
      }
    }
    return super.handle(request);
  }
  /** The next client cannot start before the professional cleans and prepares. */
  private async busyUntil(request: any): Promise<Date | undefined> {
    const services = await loadBookedServices(this.serviceRepository, request);
    const { interval } = bookedTime(services ?? []);
    return interval > 0
      ? new Date(new Date(request.endDate).getTime() + interval * 60 * 1000)
      : undefined;
  }
  /** The database refuses a second active appointment on the same slot. */
  private async addAppointment(appointment: AppointmentData) {
    try {
      return await this.appointmentRepository.addAppointment(appointment);
    } catch (error) {
      throw error instanceof ConflictError ? new SlotTakenError() : error;
    }
  }
}
