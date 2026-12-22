import { makeDatabaseInstance, runInTransaction } from "@/application/infra";
import { makeValidateAvailableTimesFactory } from "@/slices/appointment/useCases";
import { AppointmentRepository } from "@/slices/appointment/repositories";
import { ClientRepository } from "@/slices/client/repositories";
import { FidelityRepository } from "@/slices/fidelity/repositories";
import { OrderRepository } from "@/slices/order/repositories";
import { OwnerRepository } from "@/slices/owner/repositories";
import { RecurrenceRepository } from "@/slices/recurrence/repositories";
import { RequestRepository } from "@/slices/request/repositories";
import { RideRepository } from "@/slices/ride/repositories";
import { ServiceRepository } from "@/slices/service/repositories";
import { UserRepository } from "@/slices/user/repositories";
import { IUpdateRequestById } from "./contracts";
import { UpdateRequestById } from "./UpdateRequestById";
import { whiteLabel } from "@/application/infra/config/whiteLabel";

export const makeUpdateRequestByIdFactory = (): IUpdateRequestById => {
  return new UpdateRequestById(
    new RequestRepository(makeDatabaseInstance(whiteLabel.database, "request")),
    new OrderRepository(makeDatabaseInstance(whiteLabel.database, "order")),
    new AppointmentRepository(makeDatabaseInstance(whiteLabel.database, "appointment")),
    new ServiceRepository(makeDatabaseInstance(whiteLabel.database, "service")),
    new UserRepository(makeDatabaseInstance(whiteLabel.database, "users")),
    new RideRepository(makeDatabaseInstance(whiteLabel.database, "ride")),
    new RecurrenceRepository(makeDatabaseInstance(whiteLabel.database, "recurrence")),
    new FidelityRepository(makeDatabaseInstance(whiteLabel.database, "fidelity")),
    new ClientRepository(makeDatabaseInstance(whiteLabel.database, "client")),
    new OwnerRepository(makeDatabaseInstance(whiteLabel.database, "owner")),
    makeValidateAvailableTimesFactory(),
    runInTransaction
  );
};
