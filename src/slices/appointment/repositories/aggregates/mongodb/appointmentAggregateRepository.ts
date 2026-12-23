import { LoadAvailableTimesRepository, LoadInvoiceRepository } from "../../contracts";
import {
  AvailableTimesModelRepository,
  QueryAvailableTimesRepository,
} from "../../../entities";
import { QueryBuilder } from "@/application/helpers";
import { ObjectId } from "mongodb";
import { mapQueryParamsToQueryMongo, MongoRepository } from "@/application/infra";
import { Query } from "@/application/types";

export class AppointmentAggregateRepository
  implements LoadAvailableTimesRepository, LoadInvoiceRepository
{
  constructor(private readonly repository: MongoRepository) {}
  async loadInvoice(query: Query): Promise<any> {
    if (!query?.fields?.initDate || !query?.fields?.endDate) {
      return null;
    }
    const queryBuilded = new QueryBuilder()
      .match(
        mapQueryParamsToQueryMongo({
          // initDate + endDate become the period of the appointment's initDate
          ...query.fields,
          cancelled: false,
          active: true,
        })
      )
      // A booking may have several services; the old ones have only `serviceId`
      .project({ services: { $ifNull: ["$serviceIds", ["$serviceId"]] } })
      .lookup({
        from: "service",
        localField: "services",
        foreignField: "_id",
        as: "serviceInfo",
      })
      .unwind({ path: "$serviceInfo" })
      .group({ _id: "$serviceInfo", total: { $sum: "$serviceInfo.price" } })
      .build();
    const appointments = await this.repository.aggregate(queryBuilded);
    return { appointments };
  }
  async loadAvailableTimes(
    query: QueryAvailableTimesRepository
  ): Promise<AvailableTimesModelRepository | null> {
    if (!query?.professionalId || !query?.initDay || !query?.endDay) {
      return null;
    }
    const queryBuilded = new QueryBuilder()
      .match({
        professionalId: new ObjectId(query.professionalId),
        ...(query.ignoredRequestId
          ? { requestId: { $ne: new ObjectId(query.ignoredRequestId) } }
          : {}),
        cancelled: false,
        active: true,
        // The dates may be stored as text: compare instants, and take whatever touches the day
        $expr: {
          $and: [
            { $lt: [toDate("$initDate"), new Date(query.endDay)] },
            { $gt: [toDate(BUSY_UNTIL), new Date(query.initDay)] },
          ],
        },
      })
      .project({ initDate: isoDate("$initDate"), endDate: isoDate(BUSY_UNTIL) })
      .sort({ initDate: 1 })
      .build();
    const appointments = await this.repository.aggregate(queryBuilded);
    if (!appointments?.length) {
      return null;
    }
    return {
      data: appointments.map(({ initDate, endDate }: any) => ({ initDate, endDate })),
    };
  }
}
const BUSY_UNTIL = { $ifNull: ["$busyUntil", "$endDate"] };
const toDate = (field: any) => ({ $toDate: field });
const isoDate = (field: any) => ({
  $dateToString: { date: toDate(field), format: "%Y-%m-%dT%H:%M:%S.%LZ" },
});
