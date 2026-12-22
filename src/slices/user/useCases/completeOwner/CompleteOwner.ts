import { AddOwner } from "@/slices/owner/useCases";
import { AddService } from "@/slices/service/useCases";
import { AddCategory } from "@/slices/category/useCases";
import type { LoadCategoryPlace } from "@/slices/categoryPlace/useCases";
import type { AddPlace } from "@/slices/place/useCases";
import type { Transaction } from "@/application/infra/database/transaction";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import {
  AddUserRepository,
  LoadUserRepository,
  UpdateUserRepository,
} from "@/slices/user/repositories";
import { UserEntity } from "@/slices/user/entities";

/** Creates the business of a new owner. Tells if it was created now. */
export type CompleteOwner = (userId: string) => Promise<boolean>;

export type CompleteOwnerSignature = (
  userRepository: AddUserRepository & LoadUserRepository & UpdateUserRepository,
  addCategory: AddCategory,
  addService: AddService,
  addOwner: AddOwner,
  loadCategoryPlace: LoadCategoryPlace,
  addPlace: AddPlace,
  runInTransaction: Transaction
) => CompleteOwner;

export const completeOwner: CompleteOwnerSignature =
  (
    userRepository,
    addCategory,
    addService,
    addOwner,
    loadCategoryPlace,
    addPlace,
    runInTransaction
  ) =>
  (userId: string) =>
    // One write at a time: a transaction does not accept parallel ones
    runInTransaction(async () => {
      const user = await userRepository.loadUser({ fields: { _id: userId }, options: {} });
      if (!user?._id || user.ownerId) {
        return false;
      }
      const { _id, name, email, password } = user;
      const services: any[] = [];
      for (const { services: items, ...item } of [...whiteLabel.categories]) {
        const category: any = await addCategory({
          name: item.name,
          description: item.description,
          active: true,
          createdById: _id,
        } as any);
        for (const service of items) {
          services.push(
            await addService({
              ...service,
              categoryId: category?._id ?? "",
              createdById: _id,
              active: true,
            })
          );
        }
      }
      const owner: any = await addOwner({
        name,
        createdById: _id,
        minimumTimeForReSchedule: 30,
        hourStart1: "9:00",
        hourEnd1: "18:00",
        hourStart2: "8:00",
        hourEnd2: "18:00",
        hourStart3: "8:00",
        hourEnd3: "18:00",
        hourLunchStart1: "12:00",
        hourLunchEnd1: "13:00",
        days1: {
          monday1: true,
          tuesday1: true,
          wednesday1: true,
          thursday1: true,
          friday1: true,
          saturday1: false,
          sunday1: false,
        },
        days2: {
          monday2: false,
          tuesday2: false,
          wednesday2: false,
          thursday2: false,
          friday2: false,
          saturday2: false,
          sunday2: false,
        },
        days3: {
          monday3: false,
          tuesday3: false,
          wednesday3: false,
          thursday3: false,
          friday3: false,
          saturday3: false,
          sunday3: false,
        },
        haveDelivery: false,
        appointmentsTotal: 0,
        ratingsTotal: 0,
        typeTax: "fixed",
        active: true,
      });
      const categoryPlace = await loadCategoryPlace({
        fields: { name: `Parceiros ${whiteLabel.systemName}` },
        options: {},
      });
      await addPlace({
        createdById: _id,
        ownerId: owner?._id ?? "",
        name: owner?.name ?? "",
        description: "",
        active: true,
        categoryPlaceId: categoryPlace?._id ?? null,
      } as any);

      const linked = {
        name,
        password,
        createdById: _id,
        myOwnerId: _id,
        ownerId: owner?._id,
      };
      const accounts = [
        {
          ...linked,
          email: `profissional${email}`,
          role: "professional",
          serviceIds: services.map((service) => String(service?._id)),
          serviceOptions: services.map((service) => ({
            value: String(service?._id),
            label: service?.name,
          })),
        },
        { ...linked, email: `cliente${email}`, role: "client" },
      ];
      for (const account of accounts) {
        const taken = await userRepository.loadUser({
          fields: { email: account.email },
          options: { projection: { password: 0 } },
        });
        if (taken) {
          console.error(
            `The ${account.role} of owner ${_id} was not created: e-mail in use`
          );
          continue;
        }
        // The password is already the hash: both accounts use the same one of the owner
        await userRepository.addUser(new UserEntity(account));
      }
      await userRepository.updateUser(
        { fields: { _id }, options: {} },
        { myOwnerId: _id, ownerId: owner?._id, createdById: _id }
      );
      return true;
    });
