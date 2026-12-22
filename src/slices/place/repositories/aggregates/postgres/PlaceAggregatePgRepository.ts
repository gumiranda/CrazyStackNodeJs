import { PostgresRepository } from "@/application/infra/database/postgres/repository/pg-repository";
import { Query } from "@/application/types";
import { LoadPlaceByPageGeoNearRepository } from "../../contracts/LoadPlaceByPageGeoNearRepository";
import { PlacePaginated } from "../../../entities";
export class PlaceAggregatePgRepository implements LoadPlaceByPageGeoNearRepository {
  constructor(private readonly repository: PostgresRepository) {}
  async loadPlaceByPageGeoNear(query: Query): Promise<PlacePaginated | null> {
    if (!query?.options?.userLoggedId) {
      return null;
    }
    const { lat, lng, ...filters } = query?.fields ?? {};
    if (lng == null || lat == null) {
      return null;
    }
    const { rows, total } = await this.repository.getNearest(
      { lng: Number(lng), lat: Number(lat) },
      { ...filters, active: true, _id: { $ne: query.options.userLoggedId } },
      query.options.page,
      query.options.limitPerPage,
      { password: 0, token: 0 }
    );
    return { places: rows, total };
  }
}
