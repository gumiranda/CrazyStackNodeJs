import { LoadScheduleBlockByPageRepository } from "@/slices/scheduleBlock/repositories";
import { ScheduleBlockPaginated } from "@/slices/scheduleBlock/entities";
import { Query } from "@/application/types";

export type LoadScheduleBlockByPage = (
  query: Query
) => Promise<ScheduleBlockPaginated | null>;
export type LoadScheduleBlockByPageSignature = (
  loadScheduleBlockByPage: LoadScheduleBlockByPageRepository
) => LoadScheduleBlockByPage;
export const loadScheduleBlockByPage: LoadScheduleBlockByPageSignature =
  (loadScheduleBlockByPageRepository) => async (query) =>
    loadScheduleBlockByPageRepository.loadScheduleBlockByPage(query);
