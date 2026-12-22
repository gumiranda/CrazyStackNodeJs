import { randomUUID } from "crypto";
import { makeRecord, makeRequest } from "@/application/helpers/mocks/records";
import {
  Api,
  change,
  failOnce,
  find,
  findById,
  insert,
  makeClient,
  makePerson,
  makeSalon,
  startApi,
} from "@/application/helpers/mocks/scenario";
import { CloudflareR2UploadProvider } from "@/application/infra/storage/cloudflare-r2/CloudflareR2UploadProvider";

jest.setTimeout(500000);

const CPF = "12345678901";
const HASH = "$2b$12$abcdefghijklmnopqrstuuJ8Z1a2b3c4d5e6f7g8h9i0jklmnopqr";

/** What each account can reach: with no login, from another salon or from another client. */
describe("Isolation of the accounts", () => {
  let api: Api;
  let fastify: any;
  let stop: () => Promise<void>;
  beforeAll(async () => {
    ({ api, fastify, stop } = await startApi());
  });
  afterAll(() => stop());

  describe("searches without login", () => {
    const search = (query: string) =>
      api(null, "GET", `/public/user/loadByPage?page=1&${query}`);
    test("should work, or the answers below would prove nothing", async () => {
      const { status, data } = await search("name=Alvo");
      expect({ status, total: data.total }).toEqual({ status: 200, total: 1 });
    });
    beforeAll(() =>
      makePerson("client", { name: "Alvo", cpf: CPF, password: HASH, token: "abc" })
    );

    test.each([
      ["cpf", "1", "9"],
      ["password", "\\$2b", "zzz"],
      ["token", "a", "z"],
      ["email", "client", "zzz"],
      ["phone", "8", "x"],
    ])(
      "a guess of %s, right or wrong, should get the same answer",
      async (field, right, wrong) => {
        for (const parameter of [
          `${field}textregex=^`,
          `${field}[$regex]=^`,
          `${field}[%24regex]=^`,
          `${field}=`,
          `nametextregex=Alvo&${field}textregex=^`,
        ]) {
          const [hit, miss] = [
            await search(`${parameter}${encodeURIComponent(right)}`),
            await search(`${parameter}${encodeURIComponent(wrong)}`),
          ];
          expect({ parameter, ...hit }).toEqual({ parameter, ...miss });
        }
      }
    );
    test("the CPF should not come out character by character", async () => {
      let known = "";
      for (let position = 0; position < 3; position++) {
        const totals = [];
        for (let digit = 0; digit <= 9; digit++) {
          totals.push((await search(`cpftextregex=^${known}${digit}`)).text);
        }
        // Every digit looks the same: there is nothing to follow
        expect(new Set(totals).size).toBe(1);
        known += CPF[position];
      }
    });
    test("the order of the list should not reveal a hidden field", async () => {
      for (const field of ["cpf", "password", "token", "email"]) {
        expect((await search(`sortBy=${field}&typeSort=asc`)).status).toBe(400);
      }
    });
    test("a pattern in the name should be read as plain text", async () => {
      const found = await search("nametextregex=Alv");
      expect(found.data.total).toBe(1);
      expect((await search("nametextregex=^A.*")).data.total).toBe(0);
      expect((await search("nametextregex=%25")).data.total).toBe(0);
      expect(found.text).not.toMatch(/\$2b|12345678901|"token"|"cpf"|"email"/);
    });
    test("SQL and operators in the names of the parameters should not run", async () => {
      const injections = [
        `name"=''OR(SELECT 1 FROM users LIMIT 1)=1--=x`,
        `_id" IS NOT NULL OR "password=x`,
        `1=1); DROP TABLE users; --=x`,
        `name' OR '1'='1=x`,
        `$where=sleep(1000)`,
        `$or[0][name]=Alvo`,
        `(SELECT "refreshToken" FROM account LIMIT 1)=x`,
      ];
      const baseline = await search("");
      for (const injection of injections) {
        const [name, ...value] = injection.split("=");
        const { status, data, text } = await search(
          `${encodeURIComponent(name)}=${encodeURIComponent(value.join("="))}`
        );
        expect({
          injection,
          ok: status === 400 || data.total === baseline.data.total,
        }).toEqual({
          injection,
          ok: true,
        });
        expect(text).not.toMatch(/syntax|relation|column|SELECT|\$2b/i);
      }
      for (const sortBy of [`name;DROP TABLE users`, `(SELECT password FROM users)`]) {
        expect((await search(`sortBy=${encodeURIComponent(sortBy)}`)).status).toBe(400);
      }
      for (const value of [`' OR 1=1 --`, `x'; DELETE FROM users; --`]) {
        expect((await search(`name=${encodeURIComponent(value)}`)).data.total).toBe(0);
      }
      expect((await find("users")).length).toBeGreaterThan(0);
    });
  });

  test.each([
    ["customer", "customers"],
    ["subscription", "subscriptions"],
    ["fidelity", "fidelitys"],
    ["recurrence", "recurrences"],
    ["ride", "rides"],
    ["mapRoute", "mapRoutes"],
    ["routeDriver", "routeDrivers"],
    ["charge", "charges"],
    ["photo", "photos"],
    ["order", "orders"],
  ])("a salon should only list and open its own %s", async (name, list) => {
    const [mine, other] = [await makeSalon(), await makeSalon()];
    const [record, secret] = [await makeRecord(name, mine), await makeRecord(name, other)];
    for (const filter of ["", `&createdById=${other.owner._id}`, `&_id=${secret._id}`]) {
      const { status, data, text } = await api(
        mine.owner,
        "GET",
        `/${name}/loadByPage?page=1${filter}`
      );
      expect(status).toBe(200);
      expect(text).not.toContain(String(secret._id));
      expect(data[list].length).toBe(data.total);
      expect(data.total).toBeLessThanOrEqual(1);
    }
    const own = await api(mine.owner, "GET", `/${name}/loadByPage?page=1`);
    expect(own.data.total).toBe(1);
    expect(own.text).toContain(String(record._id));

    const opened = await api(mine.owner, "GET", `/${name}/load?${secret.query}`);
    expect(opened.text).not.toContain(String(secret._id));
    expect(opened.text).not.toContain(String(other.owner._id));
  });
  test.each(["customer", "subscription", "mapRoute", "charge"])(
    "nobody should change or delete the %s of another salon",
    async (name) => {
      const [mine, other] = [await makeSalon(), await makeSalon()];
      const { _id, query } = await makeRecord(name, other);
      const before = await findById(name, _id);
      await api(mine.owner, "PATCH", `/${name}/update?${query}`, {
        name: "invaded",
        comment: "invaded",
        source_id: "1",
        destination_id: "2",
      });
      await api(mine.owner, "DELETE", `/${name}/delete?${query}`);
      expect(await findById(name, _id)).toEqual(before);
    }
  );
  test("an admin should see every account", async () => {
    const admin = await makePerson("admin");
    const other = await makeSalon();
    const { _id } = await makeRecord("subscription", other);
    const { text } = await api(admin, "GET", `/subscription/loadByPage?page=1&_id=${_id}`);
    expect(text).toContain(String(_id));
  });

  describe("requests and clients", () => {
    test("only who takes part in a request should open it", async () => {
      const salon = await makeSalon();
      const client = await makeClient(salon);
      const request = await makeRequest(salon, client);
      const open = (person: any) => api(person, "GET", `/request/load?_id=${request._id}`);
      for (const person of [client, salon.owner, salon.professional]) {
        expect((await open(person)).data._id).toBe(String(request._id));
      }
      const strangers = [await makeClient(), (await makeSalon()).owner];
      for (const person of strangers) {
        const { text } = await open(person);
        expect(text).not.toContain(String(request._id));
        const list = await api(person, "GET", "/request/loadByPage?page=1");
        expect(list.text).not.toContain(String(request._id));
      }
    });
    test("the record of a client should only open for them and for their salon", async () => {
      const salon = await makeSalon();
      const client = await makeClient(salon);
      const open = (person: any) =>
        api(person, "GET", `/client/load?_id=${client.clientId}`);
      expect((await open(client)).data?._id).toBe(String(client.clientId));
      expect((await open(salon.owner)).data?._id).toBe(String(client.clientId));
      for (const person of [await makeClient(), (await makeSalon()).owner]) {
        expect((await open(person)).text).not.toContain(String(client.clientId));
      }
    });
    test("the invoice of a salon should only add its own appointments", async () => {
      const salons = [await makeSalon(), await makeSalon()];
      for (const salon of salons) {
        const request = await makeRequest(salon, await makeClient(salon));
        await insert("appointment", {
          name: "agendamento",
          requestId: request._id,
          serviceId: salon.service._id,
          ownerId: salon.ownerId,
          clientId: request.clientId,
          professionalId: salon.professional._id,
          createdById: request.createdById,
          initDate: request.initDate,
          endDate: request.endDate,
          status: 1,
          active: true,
          cancelled: false,
        });
      }
      const period = "initDate=2043-02-01T00:00:00.000Z&endDate=2043-02-28T00:00:00.000Z";
      const invoice = (person: any) =>
        api(person, "GET", `/appointment/loadInvoice?${period}`);
      const totalOf = ({ data }: any) =>
        Number(
          data.total ??
            data.appointments.reduce((sum: number, { total }: any) => sum + total, 0)
        );
      expect(totalOf(await invoice(salons[0].owner))).toBe(50);
      expect(totalOf(await invoice((await makeSalon()).owner))).toBe(0);
      expect(totalOf(await invoice(await makePerson("admin")))).toBe(100);
    });
  });

  describe("photos", () => {
    const storage = {
      delete: jest.spyOn(CloudflareR2UploadProvider.prototype, "delete"),
      uploadFile: jest.spyOn(CloudflareR2UploadProvider.prototype, "uploadFile"),
    };
    beforeEach(() => {
      storage.delete.mockReset().mockResolvedValue(true);
      storage.uploadFile.mockReset().mockImplementation(async (file) => {
        // Reads until the end, as the real one
        for await (const _ of file.file);
        return { url: "https://storage/file", key: `uploads/${randomUUID()}` };
      });
    });
    const upload = async (person: any, type: string, size: number) => {
      const boundary = "limit";
      const response = await fastify.inject({
        method: "POST",
        url: "/api/uploadPhoto",
        headers: {
          authorization: person.token,
          "content-type": `multipart/form-data; boundary=${boundary}`,
        },
        payload:
          `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="a"\r\n` +
          `Content-Type: ${type}\r\n\r\n${"x".repeat(size)}\r\n--${boundary}--\r\n`,
      });
      return response.statusCode;
    };
    const photosOf = (person: any) => find("photo", { createdById: person._id });

    test("a photo should be stored with its record", async () => {
      const { owner } = await makeSalon();
      expect(await upload(owner, "image/jpeg", 1000)).toBe(200);
      expect(await photosOf(owner)).toHaveLength(1);
      expect(storage.delete).not.toHaveBeenCalled();
    });
    test("a photo above the limit should not be stored in pieces", async () => {
      const { owner } = await makeSalon();
      expect(await upload(owner, "image/jpeg", 1000001)).toBe(413);
      expect(await photosOf(owner)).toHaveLength(0);
      expect(storage.delete).toHaveBeenCalledTimes(1);
    });
    test.each(["text/html", "image/svg+xml", "application/pdf"])(
      "%s is not a photo",
      async (type) => {
        const { owner } = await makeSalon();
        expect(await upload(owner, type, 10)).toBe(400);
        expect(storage.uploadFile).not.toHaveBeenCalled();
      }
    );
    test("a file without a record should not stay in the storage", async () => {
      const { owner } = await makeSalon();
      const restore = failOnce("add", "photo");
      expect(await upload(owner, "image/png", 10)).toBe(500);
      restore();
      expect(storage.delete).toHaveBeenCalledTimes(1);
    });
    test("nobody should register a file that did not come from an upload", async () => {
      const { owner } = await makeSalon();
      for (const key of ["backups/dump.sql", "uploads/../backups/dump.sql", "uploads/a"]) {
        const { status } = await api(owner, "POST", "/photo/add", {
          url: "https://storage/file",
          key,
          provider: "cloudflare_r2",
          expiresIn: "60",
          expiresInSeconds: "60",
        });
        expect({ key, status }).toEqual({ key, status: 400 });
      }
      expect(await photosOf(owner)).toHaveLength(0);
    });
    const remove = (person: any, _id: any) =>
      api(person, "DELETE", `/photo/delete?_id=${_id}`);

    test("the file of someone else should not be touched", async () => {
      const [mine, other] = [await makeSalon(), await makeSalon()];
      const { _id } = await makeRecord("photo", other);
      await remove(mine.owner, _id);
      expect(storage.delete).not.toHaveBeenCalled();
      expect(await findById("photo", _id)).toBeTruthy();
    });
    test("a storage down should keep the record, and the next try should finish", async () => {
      const salon = await makeSalon();
      const { _id, key } = await makeRecord("photo", salon);
      storage.delete.mockRejectedValueOnce(new Error("R2 down"));
      expect((await remove(salon.owner, _id)).status).toBe(500);
      expect(await findById("photo", _id)).toBeTruthy();
      expect((await remove(salon.owner, _id)).status).toBe(200);
      expect(storage.delete).toHaveBeenLastCalledWith({ fileName: key });
      expect(await findById("photo", _id)).toBeNull();
      // Again: nothing left to delete
      expect((await remove(salon.owner, _id)).status).toBe(200);
      expect(storage.delete).toHaveBeenCalledTimes(2);
    });
    test("nobody should register the file of someone else as theirs", async () => {
      const [mine, other] = [await makeSalon(), await makeSalon()];
      const { _id, key } = await makeRecord("photo", other);
      const { status } = await api(mine.owner, "POST", "/photo/add", {
        url: "https://storage/file",
        key,
        provider: "cloudflare_r2",
        expiresIn: "60",
        expiresInSeconds: "60",
      });
      expect(status).toBe(409);
      expect(await find("photo", { key })).toHaveLength(1);
      expect(await findById("photo", _id)).toBeTruthy();
    });
  });

  test("an unexpected error should not tell how the API works inside", async () => {
    const salon = await makeSalon();
    await change("users", { _id: salon.owner._id }, { name: "Dona" });
    const restore = failOnce("add", "category");
    const { status, text } = await api(salon.owner, "POST", "/category/add", {
      name: "Nova",
      description: "x",
      active: true,
    });
    restore();
    expect(status).toBe(500);
    expect(JSON.parse(text)).toEqual({
      statusCode: 500,
      error: "Internal Server Error",
      message: "Internal Server Error",
    });
    const [error] = await find("errors", { domain: "addCategory" });
    expect(error.stack).toContain("category unavailable");
  });
});
