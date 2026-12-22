import { LoadAvailableTimesRepository, LoadInvoiceRepository } from "../../contracts";
import {
  AvailableTimesModelRepository,
  BUSINESS_HOURS_FIELDS,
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
      .lookup({
        from: "service",
        localField: "serviceId",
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
            { $gt: [toDate("$endDate"), new Date(query.initDay)] },
          ],
        },
      })
      .lookup({
        from: "users",
        localField: "professionalId",
        foreignField: "_id",
        as: "professionalDetails",
      })
      .lookup({
        from: "owner",
        localField: "professionalDetails.ownerId",
        foreignField: "_id",
        as: "owner",
      })
      .project({
        initDate: isoDate("$initDate"),
        endDate: isoDate("$endDate"),
        owner: OWNER_HOURS,
      })
      // An appointment never disappears because its professional has no owner record
      .unwind({ path: "$owner", preserveNullAndEmptyArrays: true })
      .sort({ initDate: 1 })
      .build();
    const appointments = await this.repository.aggregate(queryBuilded);
    if (!appointments?.length) {
      return null;
    }
    return {
      _id: appointments[0].owner ?? null,
      data: appointments.map(({ initDate, endDate }: any) => ({ initDate, endDate })),
    };
  }
}
const toDate = (field: string) => ({ $toDate: field });
const isoDate = (field: string) => ({
  $dateToString: { date: toDate(field), format: "%Y-%m-%dT%H:%M:%S.%LZ" },
});
const OWNER_HOURS = Object.fromEntries(BUSINESS_HOURS_FIELDS.map((field) => [field, 1]));
