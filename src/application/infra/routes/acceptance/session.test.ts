import { hash } from "bcrypt";
import { sign } from "jsonwebtoken";
import { env } from "@/application/infra";
import { makeRecord } from "@/application/helpers/mocks/records";
import {
  Api,
  change,
  findById,
  makeClient,
  makePerson,
  makeSalon,
  newId,
  startApi,
} from "@/application/helpers/mocks/scenario";

jest.setTimeout(500000);

describe("Session", () => {
  let fastify: any;
  let api: Api;
  let stop: () => Promise<void>;
  beforeAll(async () => {
    ({ fastify, api, stop } = await startApi());
  });
  afterAll(() => stop());

  const withRefresh = async (path: string, refreshtoken: string) => {
    const response = await fastify.inject({
      method: "GET",
      url: `/api/account/${path}`,
      headers: { refreshtoken },
    });
    return { status: response.statusCode, data: response.json() };
  };
  const refreshOf = (person: any, options = {}) =>
    sign({ _id: person._id }, env.jwtRefreshSecret, { expiresIn: "1h", ...options });

  const login = async (role: string) => {
    const person = await makePerson(role, { password: await hash("123456", 4) });
    const { data } = await api(null, "POST", "/auth/login", {
      email: person.email,
      password: "123456",
      passwordConfirmation: "123456",
    });
    return { person, refreshToken: data.refreshToken as string };
  };

  test.each(["client", "owner", "professional", "admin"])(
    "the refresh token of the %s should give an access that works",
    async (role) => {
      const { person, refreshToken } = await login(role);
      const { status, data } = await withRefresh("refresh", refreshToken);
      expect(status).toBe(200);
      const token = `Bearer ${data.accessToken}`;
      expect((await api({ token }, "GET", "/category/loadByPage?page=1")).status).toBe(
        200
      );
      const me = await withRefresh("whoami", data.refreshToken);
      expect(me.data.user).toMatchObject({ _id: String(person._id), role });
      expect(JSON.stringify(me.data)).not.toContain("password");
    }
  );
  test("a refresh token that is not valid should give nothing", async () => {
    const { person } = await login("client");
    const tokens = [
      "nonsense",
      // Right signature, but no login created it
      refreshOf(person),
      refreshOf(person, { expiresIn: -1 }),
      sign({ _id: person._id }, "another secret"),
      // The access token is not a refresh token
      person.token.replace("Bearer ", ""),
      refreshOf({ _id: newId() }),
    ];
    for (const token of tokens) {
      const { status, data } = await withRefresh("refresh", token);
      expect([401, 403]).toContain(status);
      expect(data.accessToken).toBeUndefined();
    }
  });
  test("an access token that is not valid should not open a private route", async () => {
    const person = await makePerson("owner");
    const tokens = [
      "Bearer nonsense",
      `Bearer ${sign({ _id: person._id }, env.jwtSecret, { expiresIn: -1 })}`,
      `Bearer ${sign({ _id: person._id }, "another secret")}`,
      `Bearer ${sign({ _id: person._id }, "", { algorithm: "none" })}`,
      `Bearer ${refreshOf(person)}`,
      `Bearer ${sign({ _id: newId() }, env.jwtSecret)}`,
    ];
    for (const token of tokens) {
      const { status } = await api({ token }, "GET", "/category/loadByPage?page=1");
      expect([401, 403]).toContain(status);
    }
  });
  test("each type of user should only reach the routes of their role", async () => {
    const salon = await makeSalon();
    const people = {
      client: await makeClient(salon),
      professional: salon.professional,
      owner: salon.owner,
      admin: await makePerson("admin"),
    };
    const routes = {
      logged: ["GET", "/category/loadByPage?page=1"],
      professional: ["POST", "/category/add"],
      owner: ["DELETE", `/user/delete?_id=${newId()}`],
      admin: ["POST", "/categoryPlace/add"],
    };
    const allowed: Record<string, string[]> = {};
    for (const [role, person] of Object.entries(people)) {
      allowed[role] = [];
      for (const [route, [method, url]] of Object.entries(routes)) {
        const body = method === "POST" ? { name: "Nova" } : undefined;
        const { status } = await api(person, method, url, body);
        expect([200, 403]).toContain(status);
        if (status === 200) allowed[role].push(route);
      }
    }
    expect(allowed).toEqual({
      client: ["logged"],
      professional: ["logged", "professional"],
      owner: ["logged", "professional", "owner"],
      admin: ["logged", "professional", "owner", "admin"],
    });
  });
  test("an owner that did not pay should only reach the payment", async () => {
    const { owner } = await makeSalon();
    await change("users", { _id: owner._id }, { payDay: new Date(0).toISOString() });
    expect((await api(owner, "GET", "/category/loadByPage?page=1")).status).toBe(403);
    expect((await api(owner, "GET", "/charge/loadByPage?page=1")).status).toBe(200);
  });
  test("a deletion should tell if something was deleted", async () => {
    const salon = await makeSalon();
    const { query, _id } = await makeRecord("category", salon);
    const other = await makeSalon();
    const remove = (person: any) => api(person, "DELETE", `/category/delete?${query}`);
    expect(await remove(other.owner)).toMatchObject({ status: 200, data: false });
    expect(await findById("category", _id)).toBeTruthy();
    expect(await remove(salon.owner)).toMatchObject({ status: 200, data: true });
    expect(await findById("category", _id)).toBeNull();
    expect(await remove(salon.owner)).toMatchObject({ status: 200, data: false });
  });
});
