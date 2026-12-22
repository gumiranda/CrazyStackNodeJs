import {
  Api,
  change,
  insert,
  makePerson,
  startApi,
} from "@/application/helpers/mocks/scenario";

jest.setTimeout(500000);

/** GeoJSON: longitude first. */
const point = (lng: number, lat: number) => ({ type: "Point", coordinates: [lng, lat] });
const CITIES = {
  Natal: point(-35.2094, -5.7945),
  "João Pessoa": point(-34.8631, -7.1195),
  Recife: point(-34.877, -8.0476),
  "São Paulo": point(-46.6333, -23.5505),
};
/** Straight line from Natal, in kilometers. */
const DISTANCES = { "João Pessoa": 152, Recife: 253, "São Paulo": 2317 };

describe("Search by distance", () => {
  let api: Api;
  let stop: () => Promise<void>;
  let me: any;
  beforeAll(async () => {
    ({ api, stop } = await startApi());
    me = await makePerson("client", { name: "Eu", coord: CITIES.Natal });
    for (const [city, coord] of Object.entries(CITIES).slice(1).reverse()) {
      await makePerson("professional", { name: city, coord, password: "hash-secreto" });
      await insert("place", { name: city, coord, createdById: me._id, active: true });
    }
    await makePerson("owner", { name: "Sem lugar" });
    await insert("place", {
      name: "Fechado",
      coord: CITIES.Natal,
      createdById: me._id,
      active: false,
    });
  });
  afterAll(() => stop());

  test.each([
    ["user", "users"],
    ["place", "places"],
  ])(
    "every %s should come from the closest, with the real distance",
    async (name, list) => {
      const { status, data, text } = await api(me, "GET", `/${name}/loadByGeoNear?page=1`);
      expect(status).toBe(200);
      expect(data.total).toBe(3);
      expect(data[list].map((item: any) => item.name)).toEqual(Object.keys(DISTANCES));
      data[list].forEach(({ name: city, distance }: any) => {
        const expected = DISTANCES[city as keyof typeof DISTANCES];
        expect(Math.abs(distance / 1000 - expected)).toBeLessThan(expected * 0.02);
      });
      expect(text).not.toContain("hash-secreto");
    }
  );
  test("the filters of the list should also apply by distance", async () => {
    const search = async (query: string) =>
      (await api(me, "GET", `/user/loadByGeoNear?page=1&${query}`)).data;
    expect(
      (await search("nametextregex=recife")).users.map(({ name }: any) => name)
    ).toEqual(["Recife"]);
    expect(await search("role=owner")).toMatchObject({ users: [], total: 0 });
  });
  test("a place should be searched from the point that was asked", async () => {
    const [lng, lat] = CITIES["São Paulo"].coordinates;
    const { data } = await api(
      me,
      "GET",
      `/place/loadByGeoNear?page=1&lat=${lat}&lng=${lng}`
    );
    expect(data.places[0].name).toBe("São Paulo");
    expect(data.places[0].distance).toBeLessThan(1);
  });
  test("a page after the last one should be empty, with the same total", async () => {
    const { data } = await api(me, "GET", "/user/loadByGeoNear?page=2");
    expect(data).toMatchObject({ users: [], total: 3 });
  });
  test("who has no location should get an empty answer, not an error", async () => {
    await change("users", { _id: me._id }, { coord: null });
    expect((await api(me, "GET", "/user/loadByGeoNear?page=1")).status).toBe(200);
  });
  test.each([[[-35, -95]], [[200, 0]], [[1]], [[]]])(
    "the coordinates %j should be refused with a clear error",
    async (coordinates) => {
      const { status } = await api(me, "POST", "/place/add", {
        name: "Inválido",
        coord: { type: "Point", coordinates },
      });
      expect(status).toBe(400);
    }
  );
});
