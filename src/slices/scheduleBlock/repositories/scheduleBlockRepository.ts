import { Repository } from "@/application/infra/contracts/repository";
import {
  QueryScheduleBlocks,
  ScheduleBlockData,
  ScheduleBlockPaginated,
} from "@/slices/scheduleBlock/entities";
import {
  AddScheduleBlockRepository,
  DeleteScheduleBlockRepository,
  LoadScheduleBlockByPageRepository,
  LoadScheduleBlocksRepository,
} from "./contracts";
import { Query } from "@/application/types";

export class ScheduleBlockRepository
  implements
    AddScheduleBlockRepository,
    DeleteScheduleBlockRepository,
    LoadScheduleBlockByPageRepository,
    LoadScheduleBlocksRepository
{
  constructor(private readonly repository: Repository) {}
  async addScheduleBlock(
    scheduleBlock: ScheduleBlockData
  ): Promise<ScheduleBlockData | null> {
    return this.repository.add(scheduleBlock);
  }
  async deleteScheduleBlock(query: Query): Promise<boolean> {
    return this.repository.deleteOne(query?.fields);
  }
  async loadScheduleBlockByPage(query: Query): Promise<ScheduleBlockPaginated | null> {
    const scheduleBlocks = await this.repository.getPaginate(
      query?.options?.page ?? 1,
      query?.fields ?? {},
      query?.options?.sort ?? { initDate: 1 },
      query?.options?.limitPerPage ?? 10,
      {}
    );
    const total = await this.repository.getCount(query?.fields ?? {});
    return { scheduleBlocks, total };
  }
  async loadScheduleBlocks({
    ownerId,
    professionalId,
    initDay,
    endDay,
  }: QueryScheduleBlocks): Promise<ScheduleBlockData[]> {
    const period = {
      initDate: { $lte: new Date(endDay) },
      endDate: { $gt: new Date(initDay) },
    };
    const blocks = await Promise.all([
      this.repository.getAll({ professionalId, ...period }),
      this.repository.getAll({ ownerId, professionalId: null, ...period }),
    ]);
    return blocks.flat();
  }
}
