import { adaptRoute } from "@/application/adapters";
import {
  makeAddScheduleBlockController,
  makeDeleteScheduleBlockController,
  makeLoadScheduleBlockByPageController,
} from "@/slices/scheduleBlock/controllers";

export const addScheduleBlockAdapter = () => adaptRoute(makeAddScheduleBlockController());
export const deleteScheduleBlockAdapter = () =>
  adaptRoute(makeDeleteScheduleBlockController());
export const loadScheduleBlockByPageAdapter = () =>
  adaptRoute(makeLoadScheduleBlockByPageController());
