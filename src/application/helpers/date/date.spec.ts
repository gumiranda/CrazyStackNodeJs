import MockDate from "mockdate";

import {
  BusinessHoursInput,
  getArrayTimes,
  GetArrayTimesInput,
  getDateWithCustomHourAndMinutes,
  GetDateWithCustomHourAndMinutesInput,
  getHoursObject,
  GetHoursObjectInput,
  mapBusinessHours,
  queryDateGenerator,
} from "./date";

describe("date tests business rules", () => {
  let mockHoursObject: GetHoursObjectInput;
  let mockBusinessHoursInput: BusinessHoursInput;
  let mockGetDateFormatted: GetDateWithCustomHourAndMinutesInput;
  let mockGetArrayTimes: GetArrayTimesInput;
  beforeAll(async () => {
    MockDate.set(new Date());
  });
  beforeEach(async () => {
    const infoOwner = {
      hourStart1: "8:00",
      hourEnd1: "18:00",
      hourLunchEnd1: "13:00",
      hourLunchStart1: "12:00",
      hourStart2: "8:00",
      hourEnd2: "18:00",
      hourLunchEnd2: "13:00",
      hourLunchStart2: "12:00",
      hourStart3: "8:00",
      hourEnd3: "18:00",
      hourLunchEnd3: "13:00",
      hourLunchStart3: "12:00",
      days1: {
        monday1: true,
        sunday1: false,
        tuesday1: true,
        thursday1: true,
        friday1: true,
        wednsday1: false,
        saturday1: false,
      },
      days2: {
        monday2: false,
        sunday2: false,
        tuesday2: false,
        thursday2: false,
        friday2: false,
        wednsday2: true,
        saturday2: false,
      },
      days3: {
        monday3: false,
        sunday3: false,
        tuesday3: false,
        thursday3: false,
        friday3: false,
        wednsday3: false,
        saturday3: true,
      },
    };
    mockGetDateFormatted = {
      hours: 8,
      minutes: 0,
      date: new Date("2021-11-10T03:00:00.000Z"),
    };
    mockBusinessHoursInput = {
      infoOwner,
      dayOfWeekFound: "monday",
      dateQuery: new Date("2021-11-10T03:00:00.000Z"),
    };
    mockHoursObject = {
      hourStart1: "8:00",
      hourEnd1: "18:00",
      hourLunchEnd1: "13:00",
      hourLunchStart1: "12:00",
      hourStart2: "8:00",
      hourEnd2: "18:00",
      hourLunchEnd2: "13:00",
      hourLunchStart2: "12:00",
      hourStart3: "8:00",
      hourEnd3: "18:00",
      hourLunchEnd3: "13:00",
      hourLunchStart3: "12:00",
      days1: {
        monday1: true,
        sunday1: false,
        tuesday1: true,
        thursday1: true,
        friday1: true,
        wednsday1: false,
        saturday1: false,
      },
      days2: {
        monday2: false,
        sunday2: false,
        tuesday2: false,
        thursday2: false,
        friday2: false,
        wednsday2: true,
        saturday2: false,
      },
      days3: {
        monday3: false,
        sunday3: false,
        tuesday3: false,
        thursday3: false,
        friday3: false,
        wednsday3: false,
        saturday3: true,
      },
      dayOfWeek1: "monday1",
      dayOfWeek2: "monday2",
      dayOfWeek3: "monday3",
    };
    mockGetArrayTimes = {
      infoOwner,
      dayOfWeekFound: "monday",
      dateQuery: new Date("2021-11-10T03:00:00.000Z"),
      duration: 30,
      appointments: [],
    };
  });
  afterAll(async () => {
    MockDate.reset();
  });
  test("getHoursObject function when dayOfWeek matches in days1", async () => {
    expect(getHoursObject(mockHoursObject)).toEqual({
      hourStart: ["8", "00"],
      hourEnd: ["18", "00"],
      hourLunchEnd: ["13", "00"],
      hourLunchStart: ["12", "00"],
    });
  });
  test("getHoursObject function when dayOfWeek matches in days2", async () => {
    expect(
      getHoursObject({
        ...mockHoursObject,
        dayOfWeek1: "wednsday1",
        dayOfWeek2: "wednsday2",
        dayOfWeek3: "wednsday3",
      })
    ).toEqual({
      hourStart: ["8", "00"],
      hourEnd: ["18", "00"],
      hourLunchEnd: ["13", "00"],
      hourLunchStart: ["12", "00"],
    });
  });
  test("getHoursObject function when dayOfWeek matches in days3", async () => {
    expect(
      getHoursObject({
        ...mockHoursObject,
        dayOfWeek1: "saturday1",
        dayOfWeek2: "saturday2",
        dayOfWeek3: "saturday3",
      })
    ).toEqual({
      hourStart: ["8", "00"],
      hourEnd: ["18", "00"],
      hourLunchEnd: ["13", "00"],
      hourLunchStart: ["12", "00"],
    });
  });
  test("getHoursObject function when dayOfWeek matches in days3", async () => {
    expect(
      getHoursObject({
        ...mockHoursObject,
        dayOfWeek1: "saturday1",
        dayOfWeek2: "saturday2",
        dayOfWeek3: "saturday3",
      })
    ).toEqual({
      hourStart: ["8", "00"],
      hourEnd: ["18", "00"],
      hourLunchEnd: ["13", "00"],
      hourLunchStart: ["12", "00"],
    });
  });
  test("getHoursObject function when dayOfWeek matches in days3 without hourLunch", async () => {
    expect(
      getHoursObject({
        ...mockHoursObject,
        dayOfWeek1: "saturday1",
        dayOfWeek2: "saturday2",
        dayOfWeek3: "saturday3",
        hourLunchStart3: "",
        hourLunchEnd3: "",
      })
    ).toEqual({
      hourStart: ["8", "00"],
      hourEnd: ["18", "00"],
      hourLunchEnd: [""],
      hourLunchStart: [""],
    });
  });
  test("getHoursObject function when dayOfWeek matches in days3 with hourLunch null", async () => {
    expect(
      getHoursObject({
        ...mockHoursObject,
        dayOfWeek1: "saturday1",
        dayOfWeek2: "saturday2",
        dayOfWeek3: "saturday3",
        hourLunchStart3: null,
        hourLunchEnd3: null,
      })
    ).toEqual({
      hourStart: ["8", "00"],
      hourEnd: ["18", "00"],
      hourLunchEnd: undefined,
      hourLunchStart: undefined,
    });
  });
  test("getHoursObject function when function receives null", async () => {
    expect(getHoursObject(null as any)).toEqual({
      hourStart: [],
      hourEnd: [],
      hourLunchEnd: [],
      hourLunchStart: [],
    });
  });
  test("getHoursObject function when dayOfWeek matches nobody", async () => {
    expect(
      getHoursObject({
        ...mockHoursObject,
        dayOfWeek1: "sunday1",
        dayOfWeek2: "sunday2",
        dayOfWeek3: "sunday3",
      })
    ).toEqual({
      hourStart: [],
      hourEnd: [],
      hourLunchEnd: [],
      hourLunchStart: [],
    });
  });
  test("getDateWithCustomHourAndMinutes function ", async () => {
    expect(getDateWithCustomHourAndMinutes(mockGetDateFormatted)).toStrictEqual(
      new Date("2021-11-10T11:00:00.000Z")
    );
  });
  test("mapBusinessHours function when i pass null as infoOwner", async () => {
    expect(
      mapBusinessHours({ ...mockBusinessHoursInput, infoOwner: null as any })
    ).toBeNull();
  });
  test("mapBusinessHours function", async () => {
    expect(mapBusinessHours(mockBusinessHoursInput)).toStrictEqual({
      hourEnd: new Date("2021-11-10T21:00:00.000Z"),
      hourLunchEnd: new Date("2021-11-10T16:00:00.000Z"),
      hourLunchStart: new Date("2021-11-10T15:00:00.000Z"),
      hourStart: new Date("2021-11-10T11:00:00.000Z"),
      haveLunchTime: true,
    });
  });
  test("mapBusinessHours function without hourLunch", async () => {
    expect(
      mapBusinessHours({
        ...mockBusinessHoursInput,
        infoOwner: {
          hourStart1: "8:00",
          hourEnd1: "18:00",
          hourLunchEnd1: null,
          hourLunchStart1: null,
          hourStart2: "8:00",
          hourEnd2: "18:00",
          hourLunchEnd2: "13:00",
          hourLunchStart2: "12:00",
          hourStart3: "8:00",
          hourEnd3: "18:00",
          hourLunchEnd3: "13:00",
          hourLunchStart3: "12:00",
          days1: {
            monday1: true,
            sunday1: false,
            tuesday1: true,
            thursday1: true,
            friday1: true,
            wednsday1: false,
            saturday1: false,
          },
          days2: {
            monday2: false,
            sunday2: false,
            tuesday2: false,
            thursday2: false,
            friday2: false,
            wednsday2: true,
            saturday2: false,
          },
          days3: {
            monday3: false,
            sunday3: false,
            tuesday3: false,
            thursday3: false,
            friday3: false,
            wednsday3: false,
            saturday3: true,
          },
        },
      })
    ).toStrictEqual({
      hourEnd: new Date("2021-11-10T21:00:00.000Z"),
      hourLunchEnd: null,
      hourLunchStart: null,
      hourStart: new Date("2021-11-10T11:00:00.000Z"),
      haveLunchTime: false,
    });
  });
  test("getArrayTimes function with have lunch time", async () => {
    expect(getArrayTimes(mockGetArrayTimes)).toEqual({
      timeAvailable: [
        {
          available: true,
          time: new Date("2021-11-10T11:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T11:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T12:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T12:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T13:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T13:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T14:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T14:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T16:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T16:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T17:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T17:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T18:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T18:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T19:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T19:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T20:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T20:30:00.000Z"),
        },
      ],
      timeAvailableProfessional: [
        {
          endDate: new Date("2021-11-10T15:00:00.000Z"),
          initDate: new Date("2021-11-10T11:00:00.000Z"),
        },
        {
          endDate: new Date("2021-11-10T21:00:00.000Z"),
          initDate: new Date("2021-11-10T16:00:00.000Z"),
        },
      ],
    });
  });
  test("getArrayTimes function with have`t lunch time", async () => {
    expect(
      getArrayTimes({
        ...mockGetArrayTimes,
        infoOwner: {
          ...mockGetArrayTimes.infoOwner,
          hourLunchStart1: null,
          hourLunchEnd1: null,
        },
      })
    ).toEqual({
      timeAvailable: [
        {
          available: true,
          time: new Date("2021-11-10T11:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T11:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T12:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T12:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T13:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T13:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T14:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T14:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T15:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T15:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T16:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T16:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T17:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T17:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T18:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T18:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T19:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T19:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T20:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-11-10T20:30:00.000Z"),
        },
      ],
      timeAvailableProfessional: [
        {
          endDate: new Date("2021-11-10T21:00:00.000Z"),
          initDate: new Date("2021-11-10T11:00:00.000Z"),
        },
      ],
    });
  });
  test("getArrayTimes function when i pass infoOwner null", async () => {
    expect(getArrayTimes({ ...mockGetArrayTimes, infoOwner: null as any })).toEqual({
      timeAvailable: [],
      timeAvailableProfessional: [],
    });
  });
  test("getArrayTimes function when i passed null", async () => {
    expect(getArrayTimes(null as any)).toEqual({
      timeAvailable: [],
      timeAvailableProfessional: [],
    });
  });
  describe("free time of the professional", () => {
    const at = (time: string) => `2021-11-10T${time}:00.000Z`;
    const noLunch = { hourStart1: "10:00", hourEnd1: "18:30" };
    const lunch = {
      hourStart1: "8:00",
      hourEnd1: "19:00",
      hourLunchStart1: "11:00",
      hourLunchEnd1: "12:00",
    };
    // The hours are of the salon (UTC-3); the appointments and the answer are in UTC
    test.each([
      [
        "one appointment, no lunch",
        noLunch,
        [["14:00", "15:30"]],
        [
          ["13:00", "14:00"],
          ["15:30", "21:30"],
        ],
      ],
      [
        "one appointment in the first half",
        lunch,
        [["12:00", "12:30"]],
        [
          ["11:00", "12:00"],
          ["12:30", "14:00"],
          ["15:00", "22:00"],
        ],
      ],
      [
        "one appointment in the second half",
        lunch,
        [["16:00", "17:30"]],
        [
          ["11:00", "14:00"],
          ["15:00", "16:00"],
          ["17:30", "22:00"],
        ],
      ],
      [
        "two appointments in the first half, from the opening",
        lunch,
        [
          ["11:00", "11:30"],
          ["11:30", "12:00"],
        ],
        [
          ["12:00", "14:00"],
          ["15:00", "22:00"],
        ],
      ],
      [
        "one appointment in each half",
        lunch,
        [
          ["11:00", "12:30"],
          ["15:30", "16:00"],
        ],
        [
          ["12:30", "14:00"],
          ["15:00", "15:30"],
          ["16:00", "22:00"],
        ],
      ],
      [
        "one in the first half and two in the second",
        lunch,
        [
          ["11:00", "12:30"],
          ["15:30", "16:00"],
          ["16:00", "17:00"],
        ],
        [
          ["12:30", "14:00"],
          ["15:00", "15:30"],
          ["17:00", "22:00"],
        ],
      ],
      [
        "two appointments in a row, no lunch",
        { hourStart1: "8:00", hourEnd1: "19:00" },
        [
          ["15:30", "16:00"],
          ["16:00", "17:00"],
        ],
        [
          ["11:00", "15:30"],
          ["17:00", "22:00"],
        ],
      ],
    ])("%s", (_name, hours, booked, free) => {
      const { timeAvailableProfessional } = getArrayTimes({
        ...mockGetArrayTimes,
        infoOwner: { days1: { monday1: true }, ...hours },
        appointments: booked.map(([init, end]) => ({
          initDate: at(init),
          endDate: at(end),
        })),
      });
      expect(timeAvailableProfessional).toStrictEqual(
        free.map(([init, end]) => ({
          initDate: new Date(at(init)),
          endDate: new Date(at(end)),
        }))
      );
    });
  });
  test("getArrayTimes function with firstStep and secondStep with appointments array with unique appointment insideFirstHalf with lunch time", async () => {
    const infoOwnerAux = {
      hourEnd2: "18:00",
      hourStart2: "08:00",
      hourLunchStart2: "12:00",
      hourLunchEnd2: "14:00",
      days2: { friday2: true },
      hourStart1: "8:00",
      hourEnd1: "18:00",
      hourLunchEnd1: "13:00",
      hourLunchStart1: "12:00",
      hourStart3: "8:00",
      hourEnd3: "18:00",
      hourLunchEnd3: "13:00",
      hourLunchStart3: "12:00",
      days1: {
        monday1: true,
        sunday1: false,
        tuesday1: true,
        thursday1: true,
        friday1: true,
        wednsday1: false,
        saturday1: false,
      },
      days3: {
        monday3: false,
        sunday3: false,
        tuesday3: false,
        thursday3: false,
        friday3: false,
        wednsday3: false,
        saturday3: true,
      },
    };
    const mockCustomGetArrayTimes = {
      infoOwner: infoOwnerAux,
      dayOfWeekFound: "friday",
      dateQuery: new Date("2021-10-14T06:00:00.000Z"),
      duration: 30,
      appointments: [
        {
          initDate: "2021-10-14T12:00:00.000Z",
          endDate: "2021-10-14T12:15:00.000Z",
        },
      ],
    };
    expect(getArrayTimes(mockCustomGetArrayTimes)).toEqual({
      timeAvailable: [
        {
          available: true,
          time: new Date("2021-10-14T11:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T11:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T12:15:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T12:45:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T13:15:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T13:45:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T14:15:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T16:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T16:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T17:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T17:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T18:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T18:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T19:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T19:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T20:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T20:30:00.000Z"),
        },
      ],
      timeAvailableProfessional: [
        {
          endDate: new Date("2021-10-14T12:00:00.000Z"),
          initDate: new Date("2021-10-14T11:00:00.000Z"),
        },
        {
          endDate: new Date("2021-10-14T15:00:00.000Z"),
          initDate: new Date("2021-10-14T12:15:00.000Z"),
        },
        {
          endDate: new Date("2021-10-14T21:00:00.000Z"),
          initDate: new Date("2021-10-14T16:00:00.000Z"),
        },
      ],
    });
  });
  test("getArrayTimes function with firstStep and secondStep with appointments array length === 2 insideFirstHalf with lunch time", async () => {
    const infoOwnerAux2 = {
      hourEnd2: "18:00", //21:00
      hourStart2: "08:00", //11:00
      hourLunchStart2: "12:00", //15:00
      hourLunchEnd2: "14:00", //17:00
      days2: { friday2: true },
      hourStart1: "8:00",
      hourEnd1: "18:00",
      hourLunchEnd1: "13:00",
      hourLunchStart1: "12:00",
      hourStart3: "8:00",
      hourEnd3: "18:00",
      hourLunchEnd3: "13:00",
      hourLunchStart3: "12:00",
      days1: {
        monday1: true,
        sunday1: false,
        tuesday1: true,
        thursday1: true,
        friday1: true,
        wednsday1: false,
        saturday1: false,
      },
      days3: {
        monday3: false,
        sunday3: false,
        tuesday3: false,
        thursday3: false,
        friday3: false,
        wednsday3: false,
        saturday3: true,
      },
    };
    const mockCustomGetArrayTimes2 = {
      infoOwner: infoOwnerAux2,
      dayOfWeekFound: "friday",
      dateQuery: new Date("2021-10-14T06:00:00.000Z"),
      duration: 30,
      appointments: [
        {
          initDate: "2021-10-14T12:00:00.000Z",
          endDate: "2021-10-14T12:15:00.000Z",
        },
        {
          initDate: "2021-10-14T12:15:00.000Z",
          endDate: "2021-10-14T12:45:00.000Z",
        },
      ],
    };
    expect(getArrayTimes(mockCustomGetArrayTimes2)).toEqual({
      timeAvailable: [
        {
          available: true,
          time: new Date("2021-10-14T11:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T11:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T12:45:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T13:15:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T13:45:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T14:15:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T16:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T16:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T17:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T17:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T18:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T18:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T19:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T19:30:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T20:00:00.000Z"),
        },
        {
          available: true,
          time: new Date("2021-10-14T20:30:00.000Z"),
        },
      ],
      timeAvailableProfessional: [
        {
          endDate: new Date("2021-10-14T12:00:00.000Z"),
          initDate: new Date("2021-10-14T11:00:00.000Z"),
        },
        {
          endDate: new Date("2021-10-14T15:00:00.000Z"),
          initDate: new Date("2021-10-14T12:45:00.000Z"),
        },
        {
          endDate: new Date("2021-10-14T21:00:00.000Z"),
          initDate: new Date("2021-10-14T16:00:00.000Z"),
        },
      ],
    });
  });
  test("testing queryDateGenerator function when date passed is before today", () => {
    const dateTest = queryDateGenerator("2021-09-18T10:00:00.000Z");
    expect(dateTest).toBeNull();
  });
  test("testing queryDateGenerator function when date passed is after today", () => {
    const dateTest = queryDateGenerator("2099-09-18T10:00:00.000Z");
    expect(dateTest).toEqual({
      dateQuery: new Date("2099-09-18T03:00:00.000Z"),
      dayOfWeekFound: "friday",
      endDay: "2099-09-18T23:59:59-03:00",
      initDay: "2099-09-18T00:00:00-03:00",
    });
  });
  test("testing queryDateGenerator function when date passed is today", () => {
    const now = new Date();
    MockDate.set(new Date("2099-09-18T10:00:00.500Z"));
    // The client may send any instant of the day: what counts is from now on
    for (const date of ["2099-09-18T03:00:00.000Z", "2099-09-18T10:00:00.000Z"]) {
      expect(queryDateGenerator(date)).toEqual({
        dateQuery: new Date("2099-09-18T10:00:00.500Z"),
        dayOfWeekFound: "friday",
        endDay: "2099-09-18T23:59:59-03:00",
        initDay: "2099-09-18T00:00:00-03:00",
      });
    }
    MockDate.set(now);
  });
});
