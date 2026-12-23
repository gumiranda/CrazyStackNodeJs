import { hash } from "bcrypt";
import { decode, sign } from "jsonwebtoken";
import { env } from "@/application/infra";
import { hashToken } from "@/application/helpers/utils/generateToken";
import { makeRecord } from "@/application/helpers/mocks/records";
import {
  Api,
  change,
  find,
  findById,
  isMongo,
  makeClient,
  makePerson,
  makeSalon,
  newId,
  requestBody,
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

  const login = async (role: string, more = {}) => {
    const person = await makePerson(role, {
      password: await hash("123456", 4),
      ...more,
    });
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
  const MINUTE = 60 * 1000;
  const sessionsOf = (person: any) => find("account", { createdById: person._id });
  const statusOf = async (token: string) => (await withRefresh("refresh", token)).status;
  const logout = async (refreshtoken: string, query = "") => {
    const url = `/api/account/logout${query}`;
    return fastify.inject({ method: "POST", url, headers: { refreshtoken } });
  };
  /** As if the renewal had happened some time ago. */
  const age = (refreshToken: string) =>
    change(
      "account",
      { refreshToken: hashToken(refreshToken) },
      { expiresAt: new Date(Date.now() - MINUTE).toISOString() }
    );
  test("a stolen refresh token should not open a session beside the real one", async () => {
    const { person, refreshToken } = await login("client");
    // The thief renews first: the user still has the old token
    const stolen = (await withRefresh("refresh", refreshToken)).data.refreshToken;
    expect(stolen).not.toBe(refreshToken);
    await age(refreshToken);
    expect(await statusOf(refreshToken)).toBe(401);
    expect(await statusOf(stolen)).toBe(401);
    expect(await sessionsOf(person)).toHaveLength(0);
  });
  test("several tabs that renew together should all stay logged", async () => {
    const { refreshToken } = await login("client");
    const answers = await Promise.all(
      Array.from({ length: 5 }, () => withRefresh("refresh", refreshToken))
    );
    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200, 200, 200]);
    const tokens = answers.map(({ data }) => data.refreshToken);
    expect(new Set(tokens).size).toBe(5);
    for (const token of tokens) expect(await statusOf(token)).toBe(200);
  });
  test("each device should have its own session, that can be closed", async () => {
    const { person, refreshToken: phone } = await login("client");
    const again = () =>
      api(null, "POST", "/auth/login", {
        email: person.email,
        password: "123456",
        passwordConfirmation: "123456",
      }).then(({ data }) => data.refreshToken as string);
    const [web, tablet] = [await again(), await again()];
    expect((await logout(phone)).json()).toEqual({ closed: true });
    expect(await statusOf(phone)).toBe(401);
    // A closed session is not a stolen one: nobody else is logged out
    const renewed = await withRefresh("refresh", web);
    expect(renewed.status).toBe(200);

    const { refreshToken: stranger } = await login("client");
    expect((await logout(tablet, "?everywhere=true")).json()).toEqual({ closed: true });
    for (const token of [tablet, web, renewed.data.refreshToken]) {
      expect(await statusOf(token)).toBe(401);
    }
    expect(await statusOf(stranger)).toBe(200);
    expect((await logout("nonsense")).statusCode).toBe(401);
  });
  test("the database should not hold a token that opens a session", async () => {
    const { person, refreshToken } = await login("client");
    const [session] = await sessionsOf(person);
    expect(JSON.stringify(session)).not.toContain(refreshToken);
    expect(await statusOf(session.refreshToken)).toBe(401);
  });
  test("an access token should last minutes, not months", async () => {
    const { refreshToken } = await login("client");
    const { data } = await withRefresh("refresh", refreshToken);
    const { iat, exp } = decode(data.accessToken) as any;
    expect(exp - iat).toBe(60 * 60);
  });
  test("a refresh token should stop working as soon as it expires", async () => {
    const expiresIn = (refreshToken: string, time: number) =>
      change(
        "account",
        { refreshToken: hashToken(refreshToken) },
        { expiresAt: new Date(Date.now() + time).toISOString() }
      );
    for (const path of ["refresh", "whoami"]) {
      const { refreshToken: valid } = await login("client");
      await expiresIn(valid, MINUTE);
      expect((await withRefresh(path, valid)).status).toBe(200);
      for (const late of [MINUTE, 60 * MINUTE, 239 * MINUTE]) {
        const { refreshToken } = await login("client");
        await expiresIn(refreshToken, -late);
        const { status, data } = await withRefresh(path, refreshToken);
        expect({ path, late, status }).toEqual({ path, late, status: 401 });
        expect(data.accessToken ?? data.user).toBeUndefined();
      }
    }
  });
  test("nobody should find out which e-mails have an account", async () => {
    const { email } = (await login("client")).person;
    const withoutPassword = await makePerson("client", { password: "" });
    const answersOf = async (path: string, body: any) => {
      const answers: string[] = [];
      for (const target of [email, withoutPassword.email, "nobody@example.com"]) {
        const { status, data } = await api(null, "POST", `/auth/${path}`, {
          email: target,
          ...body,
        });
        answers.push(`${status} ${JSON.stringify(data)}`);
      }
      return new Set(answers);
    };
    const wrong = { password: "wrong password", passwordConfirmation: "wrong password" };
    const answers = await answersOf("login", wrong);
    expect(answers.size).toBe(1);
    // The front ends show "wrong e-mail or password" for it. A 401 makes them renew a session
    expect([...answers][0]).toMatch(/^403 .*The received email is already in use/);
    expect((await answersOf("resend-email", {})).size).toBe(1);
    expect((await answersOf("verify-email", { code: "wrong" })).size).toBe(1);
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
  test("a dismissed professional should lose the access, unless they have bookings", async () => {
    const salon = await makeSalon();
    const team = { createdById: salon.owner._id, ownerId: salon.ownerId };
    const { person, refreshToken } = await login("professional", team);
    const remove = (by: any, { _id }: any) => api(by, "DELETE", `/user/delete?_id=${_id}`);

    await remove((await makeSalon()).owner, person);
    expect((await withRefresh("whoami", refreshToken)).status).toBe(200);
    expect(await remove(salon.owner, person)).toMatchObject({ status: 200, data: true });
    expect(await sessionsOf(person)).toHaveLength(0);
    expect((await withRefresh("refresh", refreshToken)).status).not.toBe(200);
    expect((await api(person, "GET", "/category/loadByPage?page=1")).status).toBe(403);

    const client = await makeClient(salon);
    const booking = requestBody(salon, client, "12:00", "13:00");
    expect((await api(client, "POST", "/request/add", booking)).status).toBe(200);
    const refused = await remove(salon.owner, salon.professional);
    expect(refused.status).toBe(409);
    expect(JSON.stringify(refused.data)).toContain("possui agendamentos");
    expect(await findById("users", salon.professional._id)).toBeTruthy();
  });
  test("what is in use should not be deleted, and should not be an error 500", async () => {
    const salon = await makeSalon();
    const { status } = await api(
      salon.owner,
      "DELETE",
      `/category/delete?_id=${salon.category._id}`
    );
    // PostgreSQL has the references; MongoDB keeps the service without the category
    expect(status).toBe(isMongo ? 200 : 409);
  });
});
