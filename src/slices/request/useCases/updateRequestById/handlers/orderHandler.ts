import { UpdateClientRepository } from "@/slices/client/repositories";
import { AddOrderRepository } from "@/slices/order/repositories";
import { bookedServiceIds, UpdateServiceRepository } from "@/slices/service/repositories";
import { UpdateUserRepository } from "@/slices/user/repositories";
import { AbstractHandler } from "../contracts";

export class OrderHandler extends AbstractHandler {
  constructor(
    private readonly orderRepository: AddOrderRepository,
    private readonly serviceRepository: UpdateServiceRepository,
    private readonly userRepository: UpdateUserRepository,
    private readonly clientRepository: UpdateClientRepository,
    private readonly ownerUserId?: string
  ) {
    super();
  }
  override async handle(request: any): Promise<any> {
    if (request?.status === 10) {
      const orderAdded = await this.orderRepository.addOrder({
        requestId: request?._id,
        name: "pedidoEfetivado",
        createdById: request?.createdById,
        createdAt: new Date(),
        updatedAt: new Date(),
        percentageAdopted: request?.order?.percentageAdopted,
        paymentForm: request?.order?.paymentForm,
        orderPaidByClient: request?.order?.orderPaidByClient,
        comissionPaidByOwner: request?.order?.comissionPaidByOwner,
        comissionValue: request?.order?.comissionValue,
        totalValue: request?.order?.totalValue,
        professionalId: request?.professionalId,
        ownerId: request?.ownerId,
        clientId: request?.clientId,
        extraCost: request?.order?.extraCost,
        normalCost: request?.order?.normalCost,
        haveFidelity: request?.order?.haveFidelity,
        haveDelivery: request?.haveDelivery,
        pointsUsed: request?.order?.pointsUsed,
        appointmentDate: request?.order?.appointmentDate,
        active: true,
      });
      if (!orderAdded) {
        throw new Error("Não foi possível criar o pedido");
      }
      for (const _id of bookedServiceIds(request)) {
        const incrementAppointmentsService =
          await this.serviceRepository.incrementAppointmentsTotal({
            fields: { _id },
            options: {},
          });
        if (!incrementAppointmentsService) {
          throw new Error("Erro ao incrementar o total de agendamentos da tabela service");
        }
      }
      // The owner may also be the professional: each user counts the appointment once
      const users = new Map(
        [
          [request?.professionalId, "professional"],
          [this.ownerUserId, "owner"],
          [request?.clientUserId, "client"],
        ].map(([userId, party]) => [String(userId), { userId, party }])
      );
      for (const { userId, party } of users.values()) {
        const incrementAppointmentsUser =
          await this.userRepository.incrementAppointmentsTotal({
            fields: { _id: userId },
            options: {},
          });
        if (!incrementAppointmentsUser) {
          throw new Error(
            `Erro ao incrementar o total de agendamentos da tabela user para ${party}`
          );
        }
      }
      const incrementAppointmentsClientId =
        await this.clientRepository.incrementAppointmentsTotal({
          fields: { _id: request?.clientId },
          options: {},
        });
      if (!incrementAppointmentsClientId) {
        throw new Error(
          "Erro ao incrementar o total de agendamentos da tabela client para client"
        );
      }
    }
    return super.handle(request);
  }
}
