import { LoadServiceRepository } from "@/slices/service/repositories";
import { LoadAvailableTimesRepository } from "@/slices/appointment/repositories";
import { OwnerAppointmentInfo, QueryAvailableTimes } from "@/slices/appointment/entities";
import { getArrayTimes, queryDateGenerator, Schedule } from "@/application/helpers/date";
import { findOwner, LoadOwnerRepository } from "@/slices/owner/repositories";

export type LoadAvailableTimes = (query: QueryAvailableTimes) => Promise<any | null>;
export type LoadAvailableTimesSignature = (
  loadAvailableTimesRepository: LoadAvailableTimesRepository,
  serviceRepository: LoadServiceRepository,
  ownerRepository: LoadOwnerRepository
) => LoadAvailableTimes;
export const loadAvailableTimes: LoadAvailableTimesSignature = (
  loadAvailableTimesRepository,
  serviceRepository,
  ownerRepository
) => {
  const loadBusinessHours = async (
    ownerId: string
  ): Promise<OwnerAppointmentInfo | null> => {
    const owner: any = await findOwner(ownerRepository, ownerId);
    return owner?.days1 && owner?.hourEnd1 && owner?.hourStart1 ? owner : null;
  };
  return async (query: QueryAvailableTimes) => {
    const { date, serviceId, professionalId, ownerId, ignoredRequestId } = query || {};
    if (!date || !serviceId || !professionalId) {
      return null;
    }
    const service = await serviceRepository.loadService({
      fields: { _id: serviceId },
      options: {},
    });
    if (!service?.duration) {
      return null;
    }
    const { dayOfWeekFound, endDay, initDay, dateQuery } = queryDateGenerator(date) || {};
    if (!dayOfWeekFound || !endDay || !initDay || !dateQuery) {
      return null;
    }
    const booked = await loadAvailableTimesRepository.loadAvailableTimes({
      professionalId,
      endDay,
      initDay,
      ...(ignoredRequestId ? { ignoredRequestId } : {}),
    });
    const infoOwner = booked?._id ?? (ownerId ? await loadBusinessHours(ownerId) : null);
    if (!infoOwner) {
      return null;
    }
    return getArrayTimes({
      infoOwner,
      appointments: mergeOverlapping(booked?.data ?? []),
      dateQuery: dateQuery as Date,
      dayOfWeekFound,
      duration: service.duration,
    });
  };
};
/** getArrayTimes offers the gap after each appointment: one inside another must not open it. */
const mergeOverlapping = (appointments: Schedule[]): Schedule[] =>
  appointments.reduce((merged: Schedule[], { initDate, endDate }) => {
    const last = merged[merged.length - 1];
    if (!last || new Date(initDate) >= new Date(last.endDate)) {
      return [...merged, { initDate, endDate }];
    }
    if (new Date(endDate) > new Date(last.endDate)) {
      last.endDate = endDate;
    }
    return merged;
  }, []);
