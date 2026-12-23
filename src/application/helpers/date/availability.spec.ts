import MockDate from "mockdate";
import { env } from "@/application/infra/config/env";
import { getArrayTimes, queryDateGenerator, startOfBusinessDay } from "./date";

const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];
const everyDay = Object.fromEntries(DAYS.map((day) => [`${day}1`, true]));
const withoutLunch = { days1: everyDay, hourStart1: "8:00", hourEnd1: "18:00" };
const withLunch = { ...withoutLunch, hourLunchStart1: "12:00", hourLunchEnd1: "13:00" };

/** Times of the salon, in Brasília (UTC-3). */
const at = (time: string, day = "2043-02-23") => new Date(`${day}T${time}:00.000-03:00`);
const hour = (date: any, day = "2043-02-23") => {
  const minutes = (new Date(date).getTime() - at("00:00", day).getTime()) / 60000;
  return [Math.floor(minutes / 60), minutes % 60]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
};
type Options = {
  hours?: any;
  booked?: [string, string][];
  duration?: number;
  date?: Date;
};
/** What a client who asks for the day sees: the free gaps and the times to choose. */
const availability = ({
  hours = withoutLunch,
  booked = [],
  duration = 60,
  date = at("00:00"),
}: Options = {}) => {
  const { dayOfWeekFound, dateQuery } = queryDateGenerator(date.toISOString()) as any;
  const { timeAvailable, timeAvailableProfessional } = getArrayTimes({
    infoOwner: hours,
    dayOfWeekFound,
    dateQuery,
    duration,
    appointments: booked.map(([init, end]) => ({
      initDate: at(init).toISOString(),
      endDate: at(end).toISOString(),
    })),
  });
  return {
    gaps: timeAvailableProfessional.map(({ initDate, endDate }) => [
      hour(initDate),
      hour(endDate),
    ]),
    times: timeAvailable.map(({ time }) => hour(time)),
  };
};

describe("what the client sees is what can be booked", () => {
  afterEach(() => MockDate.reset());

  test("a day without the time is the day of the salon", () => {
    MockDate.set(at("10:07"));
    const sent = (date: string) => queryDateGenerator(date);
    expect(sent("2043-02-24")).toEqual(sent(at("00:00", "2043-02-24").toISOString()));
    expect(sent("2043-02-24")?.dayOfWeekFound).toBe("tuesday");
    // Today is still open, even though its first minute has passed
    expect(sent("2043-02-23")?.dateQuery).toEqual(at("10:07"));
    expect(sent("2043-02-22")).toBeNull();
    expect(sent("2043-02-31")).toBeNull();
  });

  test("today, a salon that opened hours ago still offers the rest of the day", () => {
    MockDate.set(at("10:07"));
    expect(availability({ date: new Date() })).toEqual({
      gaps: [["10:07", "18:00"]],
      times: ["11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00"],
    });
  });
  test("today, asking for the day (midnight) does not offer the times that passed", () => {
    MockDate.set(at("16:30"));
    expect(availability({ date: at("00:00") }).times).toEqual(["17:00"]);
  });
  test("today, after closing, there is nothing", () => {
    MockDate.set(at("18:30"));
    expect(availability()).toEqual({ gaps: [], times: [] });
  });
  test("an appointment left after the new closing time does not extend the day", () => {
    expect(availability({ booked: [["20:00", "21:00"]] }).gaps).toEqual([
      ["08:00", "18:00"],
    ]);
    expect(availability({ hours: withLunch, booked: [["20:00", "21:00"]] }).gaps).toEqual([
      ["08:00", "12:00"],
      ["13:00", "18:00"],
    ]);
  });
  test("an appointment that starts before opening only takes its part", () => {
    expect(availability({ hours: withLunch, booked: [["07:00", "09:00"]] }).gaps).toEqual([
      ["09:00", "12:00"],
      ["13:00", "18:00"],
    ]);
  });
  test("an appointment over the lunch keeps what is left of both halves", () => {
    expect(availability({ hours: withLunch, booked: [["11:00", "14:00"]] }).gaps).toEqual([
      ["08:00", "11:00"],
      ["14:00", "18:00"],
    ]);
  });
  test("an appointment inside another does not open a gap", () => {
    expect(
      availability({
        booked: [
          ["09:00", "15:00"],
          ["10:00", "11:00"],
        ],
      }).gaps
    ).toEqual([
      ["08:00", "09:00"],
      ["15:00", "18:00"],
    ]);
  });
  test("a service of nine hours is offered when it fits", () => {
    expect(availability({ duration: 540 }).times).toEqual(["08:00"]);
    expect(availability({ duration: 601 }).times).toEqual([]);
  });
});

describe("time to clean and prepare after the service", () => {
  const { timeAvailable, timeAvailableProfessional } = getArrayTimes({
    infoOwner: withoutLunch,
    dayOfWeekFound: "monday",
    dateQuery: at("00:00"),
    duration: 60,
    interval: 15,
    appointments: [{ initDate: at("12:00"), endDate: at("13:00") }],
  });
  test("the service and its interval end before the next appointment", () => {
    expect(
      timeAvailableProfessional.map(({ initDate, endDate }) => [
        hour(initDate),
        hour(endDate),
      ])
    ).toEqual([
      ["08:00", "11:45"],
      ["13:00", "18:00"],
    ]);
  });
  test("the times offered leave room for it, and it may pass the closing time", () => {
    expect(timeAvailable.map(({ time }) => hour(time))).toEqual([
      "08:00",
      "09:15",
      "10:30",
      "13:00",
      "14:15",
      "15:30",
      "16:45",
    ]);
  });
});

test("days off, holidays and pauses are not offered", () => {
  const free = (init: string, end: string) =>
    getArrayTimes({
      infoOwner: withoutLunch,
      dayOfWeekFound: "monday",
      dateQuery: at("00:00"),
      duration: 60,
      interval: 15,
      appointments: [],
      blocks: [{ initDate: at(init).toISOString(), endDate: at(end).toISOString() }],
    }).timeAvailableProfessional.map(({ initDate, endDate }) => [
      hour(initDate),
      hour(endDate),
    ]);
  expect(free("00:00", "23:59")).toEqual([]);
  expect(free("10:00", "11:00")).toEqual([
    ["08:00", "10:00"],
    ["11:00", "18:00"],
  ]);
});

describe("the hours are of the salon, not of the server", () => {
  test.each(["2043-02-23T02:30:00.000Z", "2043-02-22T03:00:00.000Z"])(
    "%s is still the 22nd in the salon",
    (instant) => {
      expect(queryDateGenerator(instant)).toEqual({
        dayOfWeekFound: "sunday",
        dateQuery: new Date("2043-02-22T03:00:00.000Z"),
        initDay: "2043-02-22T00:00:00-03:00",
        endDay: "2043-02-22T23:59:59-03:00",
      });
      expect(startOfBusinessDay(new Date(instant))).toEqual(
        new Date("2043-02-22T03:00:00.000Z")
      );
    }
  );
});

describe("daylight saving time", () => {
  const zone = env.businessTimezone;
  afterEach(() => {
    env.businessTimezone = zone;
    MockDate.reset();
  });
  const firstTime = (timeZone: string, instant: string) => {
    env.businessTimezone = timeZone;
    MockDate.set(new Date("2018-01-01T00:00:00.000Z"));
    const query = queryDateGenerator(instant) as any;
    const { timeAvailable } = getArrayTimes({
      infoOwner: withoutLunch,
      appointments: [],
      duration: 60,
      ...query,
    });
    return [query.dayOfWeekFound, timeAvailable[0].time.toISOString()];
  };
  test("8h is 8h on the wall, before and after the clock changes", () => {
    const zone = "America/Sao_Paulo";
    expect(firstTime(zone, "2018-11-03T15:00:00.000Z")).toEqual([
      "saturday",
      "2018-11-03T11:00:00.000Z",
    ]);
    // The day that has no midnight: 00:00 becomes 01:00
    expect(firstTime(zone, "2018-11-04T15:00:00.000Z")).toEqual([
      "sunday",
      "2018-11-04T10:00:00.000Z",
    ]);
    expect(firstTime("America/Manaus", "2018-11-04T15:00:00.000Z")).toEqual([
      "sunday",
      "2018-11-04T12:00:00.000Z",
    ]);
  });
  test("the day without midnight starts at its first instant", () => {
    env.businessTimezone = zone;
    const start = startOfBusinessDay(new Date("2018-11-04T15:00:00.000Z"));
    expect(start).toEqual(new Date("2018-11-04T03:00:00.000Z"));
    expect(startOfBusinessDay(start)).toEqual(start);
  });
});
