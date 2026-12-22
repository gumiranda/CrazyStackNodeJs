import { env } from "@/application/infra";
import { makeRecord } from "@/application/helpers/mocks/records";
import { makeTcpProxy, TcpProxy, waitFor } from "@/application/helpers/mocks/tcpProxy";
import { Api, change, makeSalon, startApi } from "@/application/helpers/mocks/scenario";

jest.setTimeout(120000);

const REDIS_PORT = 56790;

/** Real Redis: up, down in the middle of the work, and back. */
describe("Cache of the map routes", () => {
  let api: Api;
  let stop: () => Promise<void>;
  let proxy: TcpProxy;
  beforeAll(async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    proxy = await makeTcpProxy(REDIS_PORT);
    env.redisPort = proxy.port as any;
    ({ api, stop } = await startApi());
  });
  afterAll(async () => {
    await stop();
    await proxy.close();
  });

  const makeRoute = async () => {
    const salon = await makeSalon();
    const route = await makeRecord("mapRoute", salon);
    const load = async () => {
      const start = Date.now();
      const { status, data } = await api(
        salon.owner,
        "GET",
        "/mapRoute/loadByPage?page=1"
      );
      const names = data.mapRoutes?.map(({ name }: any) => name);
      return { status, names, took: Date.now() - start };
    };
    /** Without the API, so that only an answer of the cache still has the old name. */
    const rename = (name: string) => change("mapRoute", { _id: route._id }, { name });
    return { ...salon, route, load, rename };
  };
  const cacheWorks = async () => {
    const { load, rename } = await makeRoute();
    await load();
    await new Promise((resolve) => setTimeout(resolve, 50));
    await rename("changed");
    return (await load()).names?.[0] === "original";
  };

  test("the second read should come from the cache", async () => {
    await waitFor(cacheWorks);
  });
  test("a write should be seen in the next read", async () => {
    const { owner, route, load } = await makeRoute();
    expect((await load()).names).toEqual(["original"]);
    const { status } = await api(owner, "DELETE", `/mapRoute/delete?${route.query}`);
    expect(status).toBe(200);
    expect((await load()).names).toEqual([]);
  });
  test("what is cached for one account should not answer another", async () => {
    const [mine, other] = [await makeRoute(), await makeRoute()];
    await mine.rename("mine");
    await other.rename("other");
    for (let read = 0; read < 2; read++) {
      expect((await mine.load()).names).toEqual(["mine"]);
      expect((await other.load()).names).toEqual(["other"]);
    }
  });
  test("a Redis that goes down should not stop or slow the API", async () => {
    const { load, rename, owner, route } = await makeRoute();
    await load();
    proxy.down();
    for (const name of ["first", "second", "third"]) {
      await rename(name);
      const { status, names, took } = await load();
      expect({ status, names }).toEqual({ status: 200, names: [name] });
      expect(took).toBeLessThan(1500);
    }
    const { status } = await api(owner, "DELETE", `/mapRoute/delete?${route.query}`);
    expect(status).toBe(200);
  });
  test("a Redis that comes back should be used again", async () => {
    proxy.up();
    await waitFor(cacheWorks);
  });
});
