import { AccessDeniedError, InvalidParamError } from "@/application/errors";
import { sameId } from "@/application/helpers/http/accessScope";
import { ScheduleBlockData, ScheduleBlockEntity } from "@/slices/scheduleBlock/entities";
import { AddScheduleBlockRepository } from "@/slices/scheduleBlock/repositories";
import { findOwner, LoadOwnerRepository } from "@/slices/owner/repositories";
import { Requester, worksFor } from "@/slices/request/validators/permission/permission";
import { LoadUserRepository } from "@/slices/user/repositories";

export type AddScheduleBlock = (
  data: ScheduleBlockData,
  requester: Requester
) => Promise<ScheduleBlockData | null>;
export type AddScheduleBlockSignature = (
  addScheduleBlock: AddScheduleBlockRepository,
  ownerRepository: LoadOwnerRepository,
  userRepository: LoadUserRepository
) => AddScheduleBlock;

const minutes = (time: string) => {
  const [hours, rest] = time.split(":").map(Number);
  return hours * 60 + rest;
};
const checkPeriod = ({ initDate, endDate, hourStart, hourEnd }: ScheduleBlockData) => {
  const [init, end] = [initDate, endDate].map((date) => new Date(date).getTime());
  if (!(end > init) || end <= Date.now()) {
    throw new InvalidParamError("endDate");
  }
  if (!!hourStart !== !!hourEnd) {
    throw new InvalidParamError(hourStart ? "hourEnd" : "hourStart");
  }
  if (hourStart && hourEnd && minutes(hourEnd) <= minutes(hourStart)) {
    throw new InvalidParamError("hourEnd");
  }
};

/**
 * The owner blocks the salon or anyone of the team; a professional blocks only their own
 * agenda. What was already booked in the period stays booked: the block stops new bookings.
 */
export const addScheduleBlock: AddScheduleBlockSignature =
  (addScheduleBlockRepository, ownerRepository, userRepository) =>
  async (data, { userId, role }) => {
    const owner = await findOwner(ownerRepository, data?.ownerId);
    if (!owner?._id) {
      throw new InvalidParamError("ownerId");
    }
    const { professionalId } = data;
    const isTheOwner = role === "admin" || sameId(owner.createdById, userId);
    const isTheirOwn = role === "professional" && sameId(professionalId, userId);
    if (!isTheOwner && !isTheirOwn) {
      throw new AccessDeniedError();
    }
    if (professionalId) {
      const professional = await userRepository.loadUser({
        fields: { _id: professionalId },
        options: {},
      });
      if (!worksFor(professional, owner)) {
        throw new InvalidParamError("professionalId");
      }
    }
    checkPeriod(data);
    return addScheduleBlockRepository.addScheduleBlock(
      new ScheduleBlockEntity({
        ...data,
        ownerId: owner._id,
        createdById: userId as string,
      })
    );
  };
