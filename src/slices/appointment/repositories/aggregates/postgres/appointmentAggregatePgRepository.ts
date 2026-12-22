/* eslint-disable quotes */
import { Query } from "@/application/types";
import { LoadAvailableTimesRepository, LoadInvoiceRepository } from "../../contracts";
import {
  AvailableTimesModelRepository,
  BUSINESS_HOURS_FIELDS,
  OwnerAppointmentInfo,
  QueryAvailableTimesRepository,
} from "@/slices/appointment/entities";
import { SQLQueryBuilder } from "@/application/helpers/utils";
import { PostgresRepository } from "@/application/infra/database/postgres/repository/pg-repository";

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
    const subQuery = new SQLQueryBuilder("appointment")
      .project(
        `"appointment"."_id",
      "appointment"."initDate",
      "appointment"."endDate",
      "appointment"."serviceId",
      SUM(service.price) as total_price`
      )
      .join({
        table: "service",
        on: '"appointment"."serviceId" = "service"."_id"',
      })
      .match(conditions.join(" AND "))
      .group({
        _id: '"appointment"."_id", "appointment"."initDate", "appointment"."endDate", "appointment"."serviceId"',
      })
      .build();
    const total = new SQLQueryBuilder("appointment")
      .projectSubQuery(
        'SUM(subquery."total_price") as "grand_total"',
        subQuery.text,
        "subquery"
      )
      .build();
    const [totals, appointments] = await Promise.all([
      this.repository.aggregate({ text: total.text, values }),
      this.repository.aggregate({ text: subQuery.text, values }),
    ]);
    return { appointments, total: totals?.[0]?.grand_total ?? 0 };
  }
  async loadAvailableTimes(
    query: QueryAvailableTimesRepository
  ): Promise<AvailableTimesModelRepository | null> {
    if (!query?.professionalId || !query?.initDay || !query?.endDay) {
      return null;
    }
    const { professionalId, initDay, endDay, ignoredRequestId } = query;
    const ownerHours = BUSINESS_HOURS_FIELDS.map((field) => `"owner"."${field}"`);
    const { text } = new SQLQueryBuilder("appointment")
      .project(
        `"appointment"."initDate", "appointment"."endDate", ${ownerHours.join(", ")}`
      )
      .leftJoin({
        table: "users",
        on: '"appointment"."professionalId" = "users"."_id"',
      })
      .leftJoin({ table: "owner", on: '"users"."ownerId" = "owner"."_id"' })
      .match(
        [
          `"appointment"."professionalId" = $1`,
          `"appointment"."initDate" < $2`,
          `"appointment"."endDate" > $3`,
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
    const [{ initDate: _initDate, endDate: _endDate, ...hours }] = appointments;
    return {
      _id: hours.days1 ? (hours as OwnerAppointmentInfo) : null,
      data: appointments.map(({ initDate, endDate }: any) => ({
        initDate: initDate.toISOString(),
        endDate: endDate.toISOString(),
      })),
    };
  }
}
