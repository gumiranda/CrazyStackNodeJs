import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import { env } from "@/application/infra/config/env";
import { OwnerAppointmentInfo } from "@/slices/appointment/entities";

export type QueryDate = {
  dayOfWeekFound: string;
  endDay: string;
  initDay: string;
  dateQuery: string | Date;
};

export type BusinessHoursInput = {
  infoOwner: OwnerAppointmentInfo;
  dayOfWeekFound: string;
  dateQuery: Date;
};

export type BusinessHoursOutput = {
  hourStart: Date;
  hourEnd: Date;
  hourLunchStart: Date | null;
  hourLunchEnd: Date | null;
  haveLunchTime: boolean;
};
export type GetHoursObjectInput = OwnerAppointmentInfo & {
  dayOfWeek1: string;
  dayOfWeek2: string;
  dayOfWeek3: string;
};
export type GetHoursObjectOutput = {
  hourStart: string[];
  hourEnd: string[];
  hourLunchStart: string[];
  hourLunchEnd: string[];
};
export type GetDateWithCustomHourAndMinutesInput = {
  hours: number;
  minutes: number;
  date: Date;
};
export type GetArrayTimesInput = {
  infoOwner: OwnerAppointmentInfo;
  dayOfWeekFound: string;
  dateQuery: Date;
  appointments: Array<any>;
  duration: number;
  /** Minutes that the professional needs free after this service, to clean and prepare. */
  interval?: number;
  /** Days off, holidays and pauses. */
  blocks?: Schedule[];
};
export type AvailableTimesModel = {
  timeAvailable: Array<any>;
  timeAvailableProfessional: Array<any>;
};
export type Schedule = {
  initDate: any;
  endDate: any;
};
export const getHoursObject = (
  getHoursInput: GetHoursObjectInput
): GetHoursObjectOutput => {
  const {
    hourEnd1,
    hourLunchEnd1,
    hourLunchStart1,
    hourStart1,
    hourEnd2,
    hourEnd3,
    hourLunchEnd2,
    hourLunchEnd3,
    hourLunchStart2,
    hourLunchStart3,
    hourStart2,
    hourStart3,
    days1,
    days2,
    days3,
    dayOfWeek1,
    dayOfWeek2,
    dayOfWeek3,
  } = getHoursInput || {};
  if (days1 && days1[dayOfWeek1] === true) {
    return {
      hourStart: hourStart1?.split?.(":"),
      hourEnd: hourEnd1?.split?.(":"),
      hourLunchStart: hourLunchStart1?.split?.(":"),
      hourLunchEnd: hourLunchEnd1?.split?.(":"),
    };
  } else if (days2 && days2[dayOfWeek2] === true) {
    return {
      hourStart: hourStart2?.split?.(":"),
      hourEnd: hourEnd2?.split?.(":"),
      hourLunchStart: hourLunchStart2?.split?.(":"),
      hourLunchEnd: hourLunchEnd2?.split?.(":"),
    };
  } else if (days3 && days3[dayOfWeek3] === true) {
    return {
      hourStart: hourStart3?.split?.(":"),
      hourEnd: hourEnd3?.split?.(":"),
      hourLunchStart: hourLunchStart3?.split?.(":"),
      hourLunchEnd: hourLunchEnd3?.split?.(":"),
    };
  }
  return { hourStart: [], hourEnd: [], hourLunchStart: [], hourLunchEnd: [] };
};
const MINUTE = 60 * 1000;
const ISO_WITH_ZONE = "yyyy-MM-dd'T'HH:mm:ssXXX";

/**
 * The business hours are a wall clock in the time zone of the salons (BUSINESS_TIMEZONE),
 * wherever the server runs. Every calculation of day, week day and hour goes through here.
 */
const inBusinessZone = (date: number | Date, pattern: string): string =>
  formatInTimeZone(date, env.businessTimezone, pattern);

export const getDateWithCustomHourAndMinutes = ({
  hours,
  minutes,
  date,
}: GetDateWithCustomHourAndMinutesInput): Date => {
  const day = inBusinessZone(date, "yyyy-MM-dd");
  // 24:00 is the midnight that ends the day
  const wallClock = new Date(`${day}T00:00:00.000Z`).setUTCHours(hours, minutes);
  const result = zonedTimeToUtc(
    new Date(wallClock).toISOString().slice(0, 19),
    env.businessTimezone
  );
  // An hour skipped by the daylight saving time: 00:00 that does not exist becomes 01:00
  const skipped =
    wallClock - Date.parse(inBusinessZone(result, "yyyy-MM-dd'T'HH:mm:ss'Z'"));
  return skipped > 0 ? new Date(result.getTime() + skipped) : result;
};

/** First instant of the day of the salon that contains the date. */
export const startOfBusinessDay = (date: Date): Date =>
  getDateWithCustomHourAndMinutes({ date, hours: 0, minutes: 0 });

export const mapBusinessHours = (
  businessHoursInput: BusinessHoursInput
): BusinessHoursOutput | null => {
  const { infoOwner, dayOfWeekFound, dateQuery } = businessHoursInput;
  const dayOfWeek1 = dayOfWeekFound + "1";
  const dayOfWeek2 = dayOfWeekFound + "2";
  const dayOfWeek3 = dayOfWeekFound + "3";
  const {
    hourStart: hourStartMapped,
    hourEnd: hourEndMapped,
    hourLunchStart: hourLunchStartMapped,
    hourLunchEnd: hourLunchEndMapped,
  } = getHoursObject({
    ...infoOwner,
    dayOfWeek1,
    dayOfWeek2,
    dayOfWeek3,
  });
  if (hourStartMapped?.length < 2 || hourEndMapped?.length < 2) {
    return null;
  }
  const hoursStart = Number(hourStartMapped[0]);
  const minutesStart = Number(hourStartMapped[1]);
  const hourStart = getDateWithCustomHourAndMinutes({
    hours: hoursStart,
    minutes: minutesStart,
    date: dateQuery,
  });
  const hoursEnd = Number(hourEndMapped[0]);
  const minutesEnd = Number(hourEndMapped[1]);
  const hourEnd = getDateWithCustomHourAndMinutes({
    hours: hoursEnd,
    minutes: minutesEnd,
    date: dateQuery,
  });
  const haveLunchTime =
    hourLunchStartMapped?.length === 2 && hourLunchEndMapped?.length === 2;
  if (haveLunchTime) {
    const hoursLunchStart = Number(hourLunchStartMapped[0]);
    const minutesLunchStart = Number(hourLunchStartMapped[1]);
    const hourLunchStart = getDateWithCustomHourAndMinutes({
      hours: hoursLunchStart,
      minutes: minutesLunchStart,
      date: dateQuery,
    });
    const hoursLunchEnd = Number(hourLunchEndMapped[0]);
    const minutesLunchEnd = Number(hourLunchEndMapped[1]);
    const hourLunchEnd = getDateWithCustomHourAndMinutes({
      hours: hoursLunchEnd,
      minutes: minutesLunchEnd,
      date: dateQuery,
    });
    return { hourStart, hourEnd, hourLunchStart, hourLunchEnd, haveLunchTime: true };
  }
  return {
    hourStart,
    hourEnd,
    hourLunchStart: null,
    hourLunchEnd: null,
    haveLunchTime: false,
  };
};
const toInterval = ({ initDate, endDate }: Schedule, before = 0): [number, number] => [
  new Date(initDate).getTime() - before,
  new Date(endDate).getTime(),
];
/** What is left of the free intervals without the busy one. */
const subtract = (free: [number, number][], [start, end]: [number, number]) =>
  free.flatMap(([init, finish]): [number, number][] =>
    end <= init || start >= finish
      ? [[init, finish]]
      : [
          ...(start > init ? [[init, start] as [number, number]] : []),
          ...(end < finish ? [[end, finish] as [number, number]] : []),
        ]
  );

/**
 * Free time of the professional in the day of `dateQuery`, from that instant on: the
 * business hours minus lunch, blocks and appointments. `timeAvailable` are the times
 * offered to the client, one after the other in each gap.
 */
export const getArrayTimes = (
  getArrayTimesInput: GetArrayTimesInput
): AvailableTimesModel => {
  const {
    infoOwner,
    dayOfWeekFound,
    dateQuery,
    appointments,
    duration,
    interval = 0,
    blocks = [],
  } = getArrayTimesInput || {};
  const businessHours = getArrayTimesInput
    ? mapBusinessHours({ infoOwner, dayOfWeekFound, dateQuery })
    : null;
  if (!businessHours) {
    //Nao tem horário cadastrado(disponível)
    return { timeAvailable: [], timeAvailableProfessional: [] };
  }
  const { hourStart, hourEnd, hourLunchStart, hourLunchEnd } = businessHours;
  const from = new Date(dateQuery).getTime();
  const busy = [
    ...(hourLunchStart && hourLunchEnd
      ? [toInterval({ initDate: hourLunchStart, endDate: hourLunchEnd })]
      : []),
    ...blocks.map((block) => toInterval(block)),
    // The interval after this service has to end before the next appointment
    ...(appointments ?? []).map((booked) => toInterval(booked, interval * MINUTE)),
  ];
  const gaps = busy
    .reduce(subtract, [[hourStart.getTime(), hourEnd.getTime()]] as [number, number][])
    .filter(([, end]) => end > from);
  const timeAvailable = gaps.flatMap(([start, end]) => {
    const times: { time: Date; available: boolean }[] = [];
    if (duration > 0) {
      for (
        let time = start;
        time + duration * MINUTE <= end;
        time += (duration + interval) * MINUTE
      ) {
        if (time >= from) times.push({ time: new Date(time), available: true });
      }
    }
    return times;
  });
  return {
    timeAvailable,
    timeAvailableProfessional: gaps.map(([start, end]) => ({
      initDate: new Date(Math.max(start, from)),
      endDate: new Date(end),
    })),
  };
};
/** The day of the salon that contains the date; from now on when it is today. */
export const queryDateGenerator = (date: string): QueryDate | null => {
  // A day without the time is a day of the salon, wherever the client is
  const requested = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? zonedTimeToUtc(date, env.businessTimezone)
    : new Date(date);
  const now = new Date();
  const today = startOfBusinessDay(now);
  if (isNaN(requested.getTime()) || requested < today) {
    return null;
  }
  const startOfRequested = startOfBusinessDay(requested);
  const isToday = startOfRequested.getTime() === today.getTime();
  const endOfRequested = new Date(
    getDateWithCustomHourAndMinutes({ date: requested, hours: 24, minutes: 0 }).getTime() -
      1
  );
  return {
    dayOfWeekFound: inBusinessZone(requested, "EEEE").toLowerCase(),
    dateQuery: isToday ? (requested > now ? requested : now) : startOfRequested,
    initDay: inBusinessZone(startOfRequested, ISO_WITH_ZONE),
    endDay: inBusinessZone(endOfRequested, ISO_WITH_ZONE),
  };
};
export const calculateDaysSinceRegister = (createdAt: string) => {
  if (!createdAt) return 9999;
  return Math.floor(
    (new Date().getTime() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24)
  );
};
export const calculateDaysToNextPayment = (payDay: string) => {
  if (!payDay) return 0;
  return Math.floor(
    (new Date(payDay).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
  );
};
export const daysSinceRegister = (user: any) =>
  user?.createdAt ? calculateDaysSinceRegister(user?.createdAt) : 9999;
export const userHaveToPay = ({ user, paidDaysAgo = 9999 }: any) =>
  user?.role === "owner" && paidDaysAgo > 30 && daysSinceRegister(user) > 30;
