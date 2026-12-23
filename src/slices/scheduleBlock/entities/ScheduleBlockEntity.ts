/**
 * Time when nobody can be booked: day off, holiday, vacation or pause. It is of one
 * professional or, without `professionalId`, of the whole salon.
 *
 * It lasts from `initDate` to `endDate`. With `hourStart` and `hourEnd` it takes only that
 * part of each day of the period, and with `weekDays` only those days: "every Wednesday,
 * from 14:00 to 18:00, until December".
 */
export type ScheduleBlockData = {
  _id?: string;
  createdById: string;
  ownerId: string;
  professionalId?: string | null;
  /** Reason, seen only by the salon. */
  name: string;
  initDate: Date;
  endDate: Date;
  hourStart?: string | null;
  hourEnd?: string | null;
  weekDays?: string[] | null;
  createdAt?: Date;
  updatedAt?: Date;
};

export type ScheduleBlockPaginated = {
  scheduleBlocks: ScheduleBlockData[];
  total: number;
};

export type QueryScheduleBlocks = {
  ownerId: string;
  professionalId: string;
  initDay: string;
  endDay: string;
};

export class ScheduleBlockEntity {
  createdById: string;
  ownerId: string;
  professionalId: string | null;
  name: string;
  initDate: Date;
  endDate: Date;
  hourStart: string | null;
  hourEnd: string | null;
  weekDays: string[] | null;
  createdAt: Date;
  updatedAt: Date;
  constructor(data: ScheduleBlockData) {
    this.createdById = data.createdById;
    this.ownerId = data.ownerId;
    this.professionalId = data.professionalId ?? null;
    this.name = data.name;
    this.initDate = new Date(data.initDate);
    this.endDate = new Date(data.endDate);
    this.hourStart = data.hourStart ?? null;
    this.hourEnd = data.hourEnd ?? null;
    this.weekDays = data.weekDays?.length ? data.weekDays : null;
    this.createdAt = new Date();
    this.updatedAt = new Date();
  }
}
