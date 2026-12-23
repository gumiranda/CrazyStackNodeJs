/* eslint-disable prefer-const */
import { periodLimit } from "@/application/helpers/dateFns/dateFns";
import { ConflictError, InvalidParamError } from "@/application/errors";
import { Repository } from "@/application/infra/contracts";
import { connect } from "@/application/infra/database/postgres/databaseConfig";

type Where = { whereClause: string; values: any[] };

const SQL_OPERATORS: Record<string, string> = {
  $eq: "=",
  $ne: "IS DISTINCT FROM",
  $gt: ">",
  $gte: ">=",
  $lt: "<",
  $lte: "<=",
};
const TEXT_SEARCH_FIELDS = ["name"];
const UNIQUE_VIOLATION = "23505";
const EXCLUSION_VIOLATION = "23P01";
const FOREIGN_KEY_VIOLATION = "23503";
/** Columns that exist but can never be used to filter or sort. */
const UNSEARCHABLE_COLUMNS = ["password"];

/** Real columns (name -> data type) of each table. It is the identifier allowlist. */
const tableColumns = new Map<string, Map<string, string>>();

const isOperatorObject = (value: any) =>
  !!value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  !(value instanceof Date) &&
  Object.keys(value).length > 0 &&
  Object.keys(value).every((key) => key.startsWith("$"));

const removeUndefined = (data: any) =>
  Object.fromEntries(
    Object.entries(data ?? {}).filter(([, value]) => value !== undefined)
  );

const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

export class PostgresRepository extends Repository {
  private tableName: string;
  constructor(tableName: string) {
    super();
    this.tableName = tableName;
  }
  private async getColumns(
    client: any,
    tableName = this.tableName
  ): Promise<Map<string, string>> {
    const cached = tableColumns.get(tableName);
    if (cached) {
      return cached;
    }
    const { rows } = await client.query(
      `SELECT column_name, data_type
       FROM information_schema.columns
       WHERE table_name = $1 AND table_schema = ANY(current_schemas(false))`,
      [tableName]
    );
    const columns = new Map<string, string>(
      rows.map((row: any) => [row.column_name, row.data_type])
    );
    if (columns.size > 0) {
      tableColumns.set(tableName, columns);
    }
    return columns;
  }
  /** Turns a key into an identifier only if it is a real column of the table. */
  private column(columns: Map<string, string>, name: string): string {
    if (!columns.has(name)) {
      throw new InvalidParamError(name);
    }
    return `"${name}"`;
  }
  private searchableColumn(columns: Map<string, string>, name: string): string {
    if (UNSEARCHABLE_COLUMNS.includes(name)) {
      throw new InvalidParamError(name);
    }
    return `"${this.tableName}".${this.column(columns, name)}`;
  }
  private toColumnValue(columns: Map<string, string>, name: string, value: any): any {
    const type = columns.get(name) as string;
    if (["json", "jsonb"].includes(type) && value !== null) {
      return JSON.stringify(value);
    }
    // PostgreSQL drops the offset of a text sent to a TIMESTAMP: send the instant instead.
    if (type?.startsWith("timestamp") && typeof value === "string") {
      const date = new Date(value);
      if (isNaN(date.getTime())) {
        throw new InvalidParamError(name);
      }
      return date;
    }
    return value;
  }
  private async buildWhereClause(query: any, client: any, firstParam = 1): Promise<Where> {
    const columns = await this.getColumns(client);
    const conditions: string[] = [];
    const values: any[] = [];
    const param = (value: any) => {
      values.push(value);
      return `$${firstParam + values.length - 1}`;
    };
    const fields = query ?? {};
    const hasPeriod = !!fields.initDate && !!fields.endDate;
    for (const [key, value] of Object.entries<any>(fields)) {
      const operator = /^(.+)operator(gt|gte|lt|lte|ne)$/.exec(key);
      if (key.includes("isPast") || key.includes("isFuture")) {
        const name = key.replace(/isPast|isFuture/, "");
        const comparison = key.includes("isPast") ? "<=" : ">=";
        const limit = param(periodLimit(value));
        conditions.push(`${this.searchableColumn(columns, name)} ${comparison} ${limit}`);
      } else if (key.includes("textregex")) {
        const name = key.replace("textregex", "");
        if (!TEXT_SEARCH_FIELDS.includes(name)) {
          throw new InvalidParamError(key);
        }
        const search = param(`%${escapeLike(String(value))}%`);
        conditions.push(`${this.searchableColumn(columns, name)} ILIKE ${search}`);
      } else if (operator && !columns.has(key)) {
        const comparison = SQL_OPERATORS[`$${operator[2]}`];
        const name = this.searchableColumn(columns, operator[1]);
        conditions.push(`${name} ${comparison} ${param(Number(value))}`);
      } else {
        const name = this.searchableColumn(columns, key);
        const isArray = columns.get(key) === "ARRAY";
        if (value === null || value === undefined || value === "null") {
          conditions.push(`${name} IS NULL`);
        } else if (isOperatorObject(value)) {
          for (const [mongoOperator, operand] of Object.entries<any>(value)) {
            if (mongoOperator === "$in") {
              conditions.push(`${name} = ANY(${param(operand)})`);
            } else if (SQL_OPERATORS[mongoOperator]) {
              conditions.push(
                `${name} ${SQL_OPERATORS[mongoOperator]} ${param(
                  this.toColumnValue(columns, key, operand)
                )}`
              );
            } else {
              throw new InvalidParamError(key);
            }
          }
        } else if (hasPeriod && key === "initDate") {
          conditions.push(`${name} >= ${param(this.toColumnValue(columns, key, value))}`);
        } else if (hasPeriod && key === "endDate") {
          // Same rule as mapQueryParamsToQueryMongo: the period filters by initDate
          const initDate = this.searchableColumn(columns, "initDate");
          conditions.push(
            `${initDate} <= ${param(this.toColumnValue(columns, key, value))}`
          );
        } else if (isArray) {
          const items = Array.isArray(value) ? value : String(value).split(",");
          conditions.push(`${name} && ${param(items)}`);
        } else {
          conditions.push(`${name} = ${param(this.toColumnValue(columns, key, value))}`);
        }
      }
    }
    return {
      whereClause: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
      values,
    };
  }
  /** Writes never run without a filter: an empty one would hit the whole table. */
  private async buildWriteWhereClause(
    query: any,
    client: any,
    firstParam = 1
  ): Promise<Where> {
    const where = await this.buildWhereClause(query, client, firstParam);
    if (!where.whereClause) {
      throw new InvalidParamError("query");
    }
    return where;
  }
  private async withClient<T>(callback: (client: any) => Promise<T>): Promise<T> {
    const client = await connect();
    try {
      return await callback(client);
    } finally {
      client.release();
    }
  }
  async add(data: any): Promise<any> {
    const inserted = await this.insertOne(data);
    delete inserted?.password;
    return inserted;
  }
  async insertOne(data: any): Promise<any> {
    return this.withClient(async (client) => {
      const columns = await this.getColumns(client);
      const entries = Object.entries(removeUndefined(data));
      const names = entries.map(([key]) => this.column(columns, key)).join(", ");
      const values = entries.map(([key, value]) =>
        this.toColumnValue(columns, key, value)
      );
      const placeholders = values.map((_, i) => `$${i + 1}`).join(", ");
      const query = `INSERT INTO "${this.tableName}" (${names}) VALUES (${placeholders}) RETURNING *`;
      try {
        const result = await client.query(query, values);
        return result.rows[0];
      } catch (error: any) {
        if ([UNIQUE_VIOLATION, EXCLUSION_VIOLATION].includes(error?.code)) {
          throw new ConflictError();
        }
        throw error;
      }
    });
  }
  async updateOne(query: any, data: any): Promise<any> {
    return this.update(query, data);
  }
  async update(query: any, data: any): Promise<any> {
    const entries = Object.entries(removeUndefined(data));
    if (entries.length === 0) {
      return this.getOne(query, {});
    }
    return this.withClient(async (client) => {
      const columns = await this.getColumns(client);
      const setClause = entries
        .map(([key], index) => `${this.column(columns, key)} = $${index + 1}`)
        .join(", ");
      const setValues = entries.map(([key, value]) =>
        this.toColumnValue(columns, key, value)
      );
      const { whereClause, values } = await this.buildWriteWhereClause(
        query,
        client,
        entries.length + 1
      );
      const queryText = `UPDATE "${this.tableName}" SET ${setClause} ${whereClause} RETURNING *`;
      const result = await client.query(queryText, [...setValues, ...values]);
      return result.rows[0] ?? null;
    });
  }
  async upsertAndPush(query: any, data: any, pushData: any): Promise<any> {
    return this.withClient(async (client) => {
      const columns = await this.getColumns(client);
      const entries = Object.entries(removeUndefined(data));
      const [[keyToPush, valueToPush]] = Object.entries<any>(pushData);
      const pushColumn = this.column(columns, keyToPush);
      const setClause = [
        ...entries.map(([key], index) => `${this.column(columns, key)} = $${index + 2}`),
        `${pushColumn} = COALESCE("${this.tableName}".${pushColumn}, '[]'::jsonb) || $1::jsonb`,
      ].join(", ");
      const setValues = [
        JSON.stringify([valueToPush]),
        ...entries.map(([key, value]) => this.toColumnValue(columns, key, value)),
      ];
      const { whereClause, values } = await this.buildWriteWhereClause(
        query,
        client,
        setValues.length + 1
      );
      const updated = await client.query(
        `UPDATE "${this.tableName}" SET ${setClause} ${whereClause} RETURNING *`,
        [...setValues, ...values]
      );
      if (updated.rows[0]) {
        return updated.rows[0];
      }
      try {
        return await this.insertOne({ ...query, ...data, [keyToPush]: [valueToPush] });
      } catch (error: any) {
        if (error instanceof ConflictError) {
          return null;
        }
        throw error;
      }
    });
  }
  async incrementOne(query: any, data: any): Promise<any> {
    return this.increment(query, data);
  }
  async increment(query: any, data: any): Promise<any> {
    return this.withClient(async (client) => {
      const columns = await this.getColumns(client);
      const entries = Object.entries(data);
      const setClause = entries
        .map(([key], index) => {
          const name = this.column(columns, key);
          return `${name} = COALESCE(${name}, 0) + $${index + 1}`;
        })
        .join(", ");
      const { whereClause, values } = await this.buildWriteWhereClause(
        query,
        client,
        entries.length + 1
      );
      const queryText = `UPDATE "${this.tableName}" SET ${setClause} ${whereClause} RETURNING *`;
      const result = await client.query(queryText, [...Object.values(data), ...values]);
      return result.rows[0] ?? null;
    });
  }
  /** Something else still points to the record: the caller has to know, it is not a failure. */
  private async remove(client: any, queryText: string, values: any[]): Promise<any> {
    try {
      return await client.query(queryText, values);
    } catch (error: any) {
      if (error?.code === FOREIGN_KEY_VIOLATION) {
        throw new ConflictError("Registro em uso");
      }
      throw error;
    }
  }
  async deleteMany(query: any): Promise<any> {
    return this.withClient(async (client) => {
      const { whereClause, values } = await this.buildWriteWhereClause(query, client);
      const queryText = `DELETE FROM "${this.tableName}" ${whereClause}`;
      const result = await this.remove(client, queryText, values);
      return result.rowCount > 0;
    });
  }
  async deleteOne(query: any): Promise<any> {
    return this.withClient(async (client) => {
      const { whereClause, values } = await this.buildWriteWhereClause(query, client);
      const queryText = `DELETE FROM "${this.tableName}" WHERE "_id" = (SELECT "_id" FROM "${this.tableName}" ${whereClause} LIMIT 1)`;
      const result = await this.remove(client, queryText, values);
      return result.rowCount === 1;
    });
  }

  async getTableFields(tableName: string, client: any): Promise<string[]> {
    const columns = await this.getColumns(client, tableName);
    return [...columns.keys()].filter((field) => field !== "password");
  }
  /** Same semantics as a MongoDB projection: `{ field: 0 }` hides, `{ field: 1 }` picks. */
  private async buildSelectClause(projection: any, client: any): Promise<string> {
    const columns = await this.getColumns(client);
    const keys = Object.keys(projection ?? {});
    const excluded = keys.filter((key) => projection[key] === 0);
    const included = keys.filter((key) => projection[key] === 1);
    let selected = [...columns.keys()];
    if (excluded.length > 0) {
      selected = selected.filter((field) => !excluded.includes(field));
    } else if (included.length > 0) {
      selected = [...new Set(["_id", ...included])];
    }
    return selected
      .map((field) => `"${this.tableName}".${this.column(columns, field)}`)
      .join(", ");
  }
  async getOne(query: any, options?: any, returnOneRegister = true): Promise<any> {
    return this.withClient(async (client) => {
      const { whereClause, values } = await this.buildWhereClause(query, client);
      let selectClause = await this.buildSelectClause(options?.projection, client);
      let joinClause = ""; // Aqui acumulamos os JOINs dinâmicos

      // Implementa o `include` usando JOINs dinâmicos no PostgreSQL
      if (options?.include) {
        const includes = options.include;
        const currentTableFields = await this.getTableFields(this.tableName, client);
        // Itera sobre os relacionamentos especificados em `include`
        for (const relation of Object.keys(includes)) {
          if (includes[relation]) {
            // Assumimos que a relação segue o padrão FK nomeado com a tabela + "Id"
            const relationField = `${relation}Id`;
            const relatedTable = relation === "createdBy" ? "users" : relation;
            const relatedAlias = `${relatedTable}_alias`; // Adiciona um alias único para cada tabela
            const isSameTable = relatedTable === this.tableName;
            // Adiciona o JOIN na consulta

            // Inclui os campos da tabela relacionada no SELECT
            const fieldsRelated = await this.getTableFields(relatedTable, client);
            const relatedFields = fieldsRelated?.filter?.(
              (field) => field !== relationField
            );
            //relacionamentos 1:1
            if (
              relatedFields?.length > 0 &&
              currentTableFields?.includes?.(relationField)
            ) {
              joinClause += ` LEFT JOIN "${relatedTable}" AS "${relatedAlias}" ON "${this.tableName}"."${relationField}" = "${relatedAlias}"."_id"`;

              selectClause += `, ${relatedFields
                .filter((field) => field !== "_id")
                .map(
                  (field) => `("${relatedAlias}"."${field}") AS "${relatedTable}${field}"`
                )
                .join(", ")}`;
            } else {
              //relacionamentos 1:n
              const joinTable = `${this.tableName}${relatedTable}`;
              const joinAlias = `${joinTable}_alias`; // Adiciona um alias único para cada tabela
              const joinTableFields = await this.getTableFields(joinTable, client);
              if (joinTableFields?.length > 0) {
                joinClause += ` LEFT JOIN "${joinTable}" AS "${joinAlias}" ON "${this.tableName}"."_id" = "${joinAlias}"."${this.tableName}Id"`;
                selectClause += isSameTable
                  ? ""
                  : `, ${joinTableFields
                      .filter((field) => field !== "_id")
                      .map(
                        (field) => `("${joinAlias}"."${field}") AS "${joinTable}${field}"`
                      )
                      .join(", ")}`;
              }
            }
          }
        }
      }

      // Monta a query com SELECT e JOINs dinâmicos
      const queryText = `SELECT ${selectClause} FROM "${this.tableName}" ${joinClause} ${whereClause}`;
      const result = await client.query(queryText, values);

      return returnOneRegister ? (result?.rows?.[0] ?? null) : result?.rows;
    });
  }
  async getAll(query: any = {}): Promise<any> {
    return this.getOne(query, {}, false);
  }

  async getPaginate(
    page = 0,
    fields: any,
    sort: any,
    limit = 10,
    projection: any,
    populate: any = null
  ) {
    return this.withClient(async (client) => {
      const tableFields = await this.getColumns(client);
      let columns = await this.buildSelectClause(projection, client);
      let joinClause = ""; // Para armazenar os JOINs

      // Implementação do `populate` para adicionar JOINs dinâmicos
      for (const relation of Object.keys(populate ?? {})) {
        const relationField = `${relation === "users" ? "user" : relation}Id`;
        const relatedTable = relation === "createdBy" ? "users" : relation;
        const relatedAlias = `${relatedTable}_alias`; // Alias para tabelas relacionadas
        const relatedFields = (await this.getTableFields(relatedTable, client)).filter(
          (field) => field !== relationField
        );
        if (
          populate[relation] &&
          relatedTable !== this.tableName &&
          relatedFields.length > 0 &&
          tableFields.has(relationField)
        ) {
          // Relacionamento 1:1
          joinClause += ` LEFT JOIN "${relatedTable}" AS "${relatedAlias}" ON "${this.tableName}"."${relationField}" = "${relatedAlias}"."_id"`;
          columns += `, ${relatedFields
            .filter((field) => field !== "_id")
            .map((field) => `"${relatedAlias}"."${field}" AS "${relatedTable}${field}"`)
            .join(", ")}`;
        }
      }

      const { whereClause, values } = await this.buildWhereClause(fields, client);
      const orderBy = Object.keys(sort ?? {})
        .map(
          (key) =>
            `${this.searchableColumn(tableFields, key)} ${sort[key] === -1 ? "DESC" : "ASC"}`
        )
        .join(", ");
      const offset = Math.max(0, (Number(page) - 1) * Number(limit));
      const queryText = `SELECT ${columns} FROM "${this.tableName}" ${joinClause} ${whereClause} ${
        orderBy ? `ORDER BY ${orderBy}` : ""
      } LIMIT $${values.length + 1} OFFSET $${values.length + 2}`;
      const result = await client.query(queryText, [...values, limit, offset]);
      return result.rows;
    });
  }

  async getCount(query: any) {
    return this.withClient(async (client) => {
      const { whereClause, values } = await this.buildWhereClause(query, client);
      const queryText = `SELECT COUNT(*) FROM "${this.tableName}" ${whereClause}`;
      const result = await client.query(queryText, values);
      return Number(result.rows[0].count);
    });
  }
  /** The closest rows to a point first, with `distance` in meters. Needs PostGIS. */
  async getNearest(
    { lng, lat }: { lng: number; lat: number },
    fields: any,
    page = 1,
    limit = 10,
    projection: any = {}
  ): Promise<{ rows: any[]; total: number }> {
    return this.withClient(async (client) => {
      const columns = await this.buildSelectClause({ ...projection, distance: 0 }, client);
      const { whereClause, values } = await this.buildWhereClause(fields, client);
      const coordinate = (index: number) =>
        `"${this.tableName}"."coord"->'coordinates'->${index}`;
      const located = [0, 1]
        .map((index) => `jsonb_typeof(${coordinate(index)}) = 'number'`)
        .join(" AND ");
      const from = `FROM "${this.tableName}" ${
        whereClause ? `${whereClause} AND` : "WHERE"
      } ${located}`;
      const point = [`$${values.length + 1}::float`, `$${values.length + 2}::float`];
      const distance = `ST_DistanceSphere(
        ST_MakePoint((${coordinate(0)})::float, (${coordinate(1)})::float),
        ST_MakePoint(${point.join(", ")})
      )`;
      const nearest = await client.query(
        `SELECT ${columns}, ${distance} AS "distance" ${from}
         ORDER BY ${distance} LIMIT $${values.length + 3} OFFSET $${values.length + 4}`,
        [...values, lng, lat, limit, Math.max(0, (page - 1) * limit)]
      );
      const counted = await client.query(`SELECT COUNT(*) ${from}`, values);
      return { rows: nearest.rows, total: Number(counted.rows[0].count) };
    });
  }
  /** `query.text` must come from SQLQueryBuilder with fixed SQL; input goes in `values`. */
  async aggregate(query: any) {
    return this.withClient(async (client) => {
      const result = await client.query(query.text, query.values);
      return result.rows;
    });
  }
}
