/* eslint-disable quotes */
import { Query } from "@/application/types";
import { LoadAvailableTimesRepository, LoadInvoiceRepository } from "../../contracts";
import {
  AvailableTimesModelRepository,
  QueryAvailableTimesRepository,
} from "@/slices/appointment/entities";
import { SQLQueryBuilder } from "@/application/helpers/utils";
import { PostgresRepository } from "@/application/infra/database/postgres/repository/pg-repository";

const BUSY_UNTIL = `COALESCE("appointment"."busyUntil", "appointment"."endDate")`;
const INVOICE_SCOPE_FIELDS = ["ownerId", "professionalId", "createdById"];

export class AppointmentAggregatePgRepository
  implements LoadAvailableTimesRepository, LoadInvoiceRepository
{
  constructor(private readonly repository: PostgresRepository) {}
  async loadInvoice(query: Query): Promise<any> {
    const { initDate, endDate, ...fields } = query?.fields ?? {};
    if (!initDate || !endDate) {
      return null;
    }
    const scope = INVOICE_SCOPE_FIELDS.filter((field) => fields[field]);
    const values = [
      new Date(initDate),
      new Date(endDate),
      ...scope.map((field) => fields[field]),
    ];
    const conditions = [
      `"appointment"."initDate" >= $1`,
      `"appointment"."initDate" <= $2`,
      `"appointment"."cancelled" = false`,
      `"appointment"."active" = true`,
      ...scope.map((field, index) => `"appointment"."${field}" = $${index + 3}`),
    ];
    const { text } = new SQLQueryBuilder("appointment")
      .project(`to_jsonb("service".*) AS "_id", SUM("service"."price")::float AS "total"`)
      .join({
        table: "service",
        // A booking may have several services; the old ones have only `serviceId`
        on: `"service"."_id"::text = ANY(COALESCE("appointment"."serviceIds", ARRAY["appointment"."serviceId"::text]))`,
      })
      .match(conditions.join(" AND "))
      .group({ _id: `to_jsonb("service".*)` })
      .build();
    const appointments = await this.repository.aggregate({ text, values });
    return { appointments };
  }
  async loadAvailableTimes(
    query: QueryAvailableTimesRepository
  ): Promise<AvailableTimesModelRepository | null> {
    if (!query?.professionalId || !query?.initDay || !query?.endDay) {
      return null;
    }
    const { professionalId, initDay, endDay, ignoredRequestId } = query;
    const { text } = new SQLQueryBuilder("appointment")
      .project(`"appointment"."initDate", ${BUSY_UNTIL} AS "endDate"`)
      .match(
        [
          `"appointment"."professionalId" = $1`,
          `"appointment"."initDate" < $2`,
          `${BUSY_UNTIL} > $3`,
          `"appointment"."cancelled" = false`,
          `"appointment"."active" = true`,
          ...(ignoredRequestId ? [`"appointment"."requestId" <> $4`] : []),
        ].join(" AND ")
      )
      .sort({ initDate: 1 })
      .build();
    const appointments = await this.repository.aggregate({
      text,
      values: [
        professionalId,
        new Date(endDay),
        new Date(initDay),
        ...(ignoredRequestId ? [ignoredRequestId] : []),
      ],
    });
    if (!appointments?.length) {
      return null;
    }
    return {
      data: appointments.map(({ initDate, endDate }: any) => ({
        initDate: initDate.toISOString(),
        endDate: endDate.toISOString(),
      })),
    };
  }
}
