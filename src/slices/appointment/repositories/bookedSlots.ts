import { InvalidParamError } from "@/application/errors";

const MINUTE = 60 * 1000;
const MAX_MINUTES = 24 * 60;

/**
 * Every minute taken by an appointment. With the unique index on professionalId + slots
 * MongoDB itself refuses a second active appointment that shares any minute; the end is
 * exclusive, so back-to-back appointments are fine. PostgreSQL uses an EXCLUDE constraint.
 */
export const bookedSlots = (initDate: any, endDate: any): number[] => {
  const first = Math.floor(new Date(initDate).getTime() / MINUTE);
  const last = Math.ceil(new Date(endDate).getTime() / MINUTE);
  const minutes = last - first;
  if (!(minutes > 0 && minutes <= MAX_MINUTES)) {
    throw new InvalidParamError("endDate");
  }
  return Array.from({ length: minutes }, (_, index) => first + index);
};
