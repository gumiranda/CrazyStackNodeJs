import {
  bookedTime,
  loadBookedServices,
  LoadServiceRepository,
} from "@/slices/service/repositories";
import { LoadAvailableTimesRepository } from "@/slices/appointment/repositories";
import { QueryAvailableTimes } from "@/slices/appointment/entities";
import {
  getArrayTimes,
  getDateWithCustomHourAndMinutes,
  queryDateGenerator,
  Schedule,
} from "@/application/helpers/date";
import { findOwner, LoadOwnerRepository } from "@/slices/owner/repositories";
import { ScheduleBlockData } from "@/slices/scheduleBlock/entities";
import { LoadScheduleBlocksRepository } from "@/slices/scheduleBlock/repositories";
import { LoadUserRepository } from "@/slices/user/repositories";
import { worksFor } from "@/slices/request/validators/permission/permission";
import { areFromSalon, canPerform } from "@/slices/service/validators/canPerform";

export type LoadAvailableTimes = (query: QueryAvailableTimes) => Promise<any | null>;
export type LoadAvailableTimesSignature = (
  loadAvailableTimesRepository: LoadAvailableTimesRepository,
  serviceRepository: LoadServiceRepository,
  ownerRepository: LoadOwnerRepository,
  userRepository: LoadUserRepository,
  scheduleBlockRepository: LoadScheduleBlocksRepository
) => LoadAvailableTimes;
/**
 * When the professional can do the services in that day. It is the only rule of what can be
 * booked: the times shown to the client and the check of a request both come from here.
 */
export const loadAvailableTimes: LoadAvailableTimesSignature =
  (
    loadAvailableTimesRepository,
    serviceRepository,
    ownerRepository,
    userRepository,
    scheduleBlockRepository
  ) =>
  async (query: QueryAvailableTimes) => {
    const { date, serviceId, serviceIds, professionalId, ownerId, ignoredRequestId } =
      query || {};
    if (!date || !serviceId || !professionalId || !ownerId) {
      return null;
    }
    const day = queryDateGenerator(date);
    if (!day) {
      return null;
    }
    const [services, owner, professional] = await Promise.all([
      loadBookedServices(serviceRepository, { serviceId, serviceIds }),
      findOwner(ownerRepository, ownerId),
      userRepository.loadUser({ fields: { _id: professionalId }, options: {} }),
    ]);
    if (!services || !owner?.days1 || !owner?.hourStart1 || !owner?.hourEnd1) {
      return null;
    }
    if (
      !worksFor(professional, owner) ||
      !canPerform(professional, services) ||
      !(await areFromSalon(services, owner, userRepository))
    ) {
      return null;
    }
    const { dayOfWeekFound, endDay, initDay } = day;
    const dateQuery = day.dateQuery as Date;
    const [booked, blocks] = await Promise.all([
      loadAvailableTimesRepository.loadAvailableTimes({
        professionalId,
        endDay,
        initDay,
        ...(ignoredRequestId ? { ignoredRequestId } : {}),
      }),
      scheduleBlockRepository.loadScheduleBlocks({
        ownerId: owner._id as string,
        professionalId,
        initDay,
        endDay,
      }),
    ]);
    const { duration, interval } = bookedTime(services);
    const times = getArrayTimes({
      infoOwner: owner as any,
      appointments: booked?.data ?? [],
      blocks: blocks
        .filter(({ weekDays }) => !weekDays?.length || weekDays.includes(dayOfWeekFound))
        .map((block) => blockedPart(block, dateQuery)),
      dateQuery,
      dayOfWeekFound,
      duration,
      interval,
    });
    return { ...times, duration };
  };

/** What the block takes from the day: everything it covers, or only its hours. */
const blockedPart = (
  { initDate, endDate, hourStart, hourEnd }: ScheduleBlockData,
  date: Date
): Schedule => {
  if (!hourStart || !hourEnd) {
    return { initDate, endDate };
  }
  const [init, end] = [hourStart, hourEnd].map((time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return getDateWithCustomHourAndMinutes({ date, hours, minutes }).getTime();
  });
  return {
    initDate: new Date(Math.max(init, new Date(initDate).getTime())),
    endDate: new Date(Math.min(end, new Date(endDate).getTime())),
  };
};
