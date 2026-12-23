import { startOfBusinessDay } from "@/application/helpers/date";
import { QueryVerifyAvailableTimes } from "@/slices/appointment/entities/AppointmentEntity";
import { LoadAvailableTimes } from "@/slices/appointment/useCases/loadAvailableTimes";

const MINUTE = 60 * 1000;

export type ValidateAvailableTimes = (
  query: QueryVerifyAvailableTimes
) => Promise<boolean>;
/**
 * Tells if the interval is enough for the service and fits in one free gap of the
 * professional. This is only the friendly answer: who guarantees a single booking per slot
 * is the database (bookedSlots).
 */
export const validateAvailableTimes =
  (loadAvailableTimes: LoadAvailableTimes): ValidateAvailableTimes =>
  async (query) => {
    const start = new Date(query?.initDate ?? NaN).getTime();
    const end = new Date(query?.endDate ?? NaN).getTime();
    if (!(end > start) || start < Date.now()) {
      return false;
    }
    const { timeAvailableProfessional, duration } =
      (await loadAvailableTimes({
        ...query,
        date: startOfBusinessDay(new Date(start)).toISOString(),
      })) || {};
    if (end - start < duration * MINUTE) {
      return false;
    }
    return !!timeAvailableProfessional?.some(
      (gap: any) =>
        new Date(gap.initDate).getTime() <= start && end <= new Date(gap.endDate).getTime()
    );
  };
