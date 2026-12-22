import Fastify, { FastifyInstance } from "fastify";
import websocket from "@fastify/websocket";
import { once } from "events";
import WebSocket from "ws";
import { sendMessage } from "../factories/brokerMessageFactory";
import { WebSocketAdapter } from "./webSocketAdapter";

jest.mock("../factories/brokerMessageFactory", () => ({ sendMessage: jest.fn() }));

/** Token of each person: the real middleware is covered by its own spec. */
const people: Record<string, any> = {
  driver: { userId: "driver", userLogged: { role: "client" } },
  owner: { userId: "owner", userLogged: { role: "owner" } },
  stranger: { userId: "stranger", userLogged: { role: "owner" } },
  admin: { userId: "admin", userLogged: { role: "admin" } },
};
const position = { route_id: "route", routeDriverId: "d1", lat: -5.79, lng: -35.2 };

describe("WebSocket Adapter tests", () => {
  let fastify: FastifyInstance;
  let port: number;
  let sockets: WebSocket[];
  const send = sendMessage as jest.Mock;
  const loadRouteOwner = jest.fn();
  beforeAll(async () => {
    fastify = Fastify();
    await fastify.register(websocket);
    const authMiddleware = {
      handle: async ({ headers }: any) => {
        const data = people[headers.authorization];
        return data
          ? { statusCode: 200, data }
          : { statusCode: 401, data: { userId: undefined } };
      },
    };
    fastify.register(async (instance) => {
      const adapter = new WebSocketAdapter(
        instance,
        authMiddleware as any,
        loadRouteOwner
      );
      instance.get(
        "/socket",
        { websocket: true },
        adapter.handleConnection.bind(adapter) as any
      );
    });
    await fastify.listen({ port: 0, host: "127.0.0.1" });
    port = (fastify.server.address() as any).port;
  });
  afterAll(() => fastify.close());
  beforeEach(() => {
    sockets = [];
    send.mockReset().mockResolvedValue(undefined);
    loadRouteOwner.mockReset().mockResolvedValue("owner");
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    sockets.forEach((socket) => socket.terminate());
    jest.restoreAllMocks();
  });

  const connect = async () => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/socket`);
    const received: string[] = [];
    socket.on("message", (data) => received.push(data.toString()));
    sockets.push(socket);
    await once(socket, "open");
    return {
      socket,
      received,
      /** Sends and waits for the next answer. */
      ask: async (data: any) => {
        const answer = once(socket, "message");
        socket.send(typeof data === "string" ? data : JSON.stringify(data));
        return (await answer)[0].toString();
      },
    };
  };
  const login = async (token: string) => {
    const client = await connect();
    expect(await client.ask({ action: "auth", token })).toBe("Authentication successfull");
    client.received.length = 0;
    return client;
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

  test("should open, stay open and close", async () => {
    const { socket } = await connect();
    await settle();
    expect(socket.readyState).toBe(WebSocket.OPEN);
    socket.close();
    await once(socket, "close");
    await settle();
    expect(fastify.websocketServer.clients.size).toBe(0);
  });
  test("should refuse a missing or invalid token", async () => {
    const { ask } = await connect();
    expect(await ask({ action: "auth" })).toBe("Token not found");
    expect(await ask({ action: "auth", token: "nope" })).toBe("Invalid Token");
    expect(await ask(position)).toBe("Invalid payload");
    expect(send).not.toHaveBeenCalled();
  });
  test("should send the position to the broker with the id of who is logged", async () => {
    const driver = await login("driver");
    driver.socket.send(JSON.stringify({ ...position, userId: "someone else" }));
    await settle();
    const expected = { ...position, topic: "updatePosition", userId: "driver" };
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].topic).toBe("updatePosition");
    expect(JSON.parse(send.mock.calls[0][0].message)).toEqual(expected);
    expect(JSON.parse(driver.received[0])).toEqual(expected);
    expect(driver.received[1]).toBe("Message processed successfully");
  });
  test("only who follows the route should receive the position", async () => {
    const [driver, owner, admin, stranger, anonymous] = [
      await login("driver"),
      await login("owner"),
      await login("admin"),
      await login("stranger"),
      await connect(),
    ];
    driver.socket.send(JSON.stringify(position));
    await settle();
    expect(owner.received).toHaveLength(1);
    expect(admin.received).toHaveLength(1);
    expect(stranger.received).toHaveLength(0);
    expect(anonymous.received).toHaveLength(0);
  });
  test("a route that does not exist should not reach anyone else", async () => {
    loadRouteOwner.mockResolvedValue(null);
    const [driver, stranger, anonymous] = [
      await login("driver"),
      await login("stranger"),
      await connect(),
    ];
    driver.socket.send(JSON.stringify(position));
    await settle();
    expect(stranger.received).toHaveLength(0);
    expect(anonymous.received).toHaveLength(0);
  });
  test.each([
    ["an internal topic", { ...position, topic: "newOwner" }],
    ["no route", { lat: 1, lng: 1 }],
    ["an operator as route", { ...position, route_id: { $ne: null } }],
    ["a latitude out of range", { ...position, lat: 91 }],
    ["a longitude that is not a number", { ...position, lng: "east" }],
    ["no coordinate", { ...position, lat: null }],
    ["text that is not JSON", "{"],
    ["null", "null"],
  ])("should refuse %s and stay open", async (_, payload) => {
    const { ask, socket } = await login("driver");
    expect(await ask(payload)).toBe("Invalid payload");
    expect(send).not.toHaveBeenCalled();
    expect(socket.readyState).toBe(WebSocket.OPEN);
  });
  test("should accept the coordinate zero and coordinates sent as text", async () => {
    const { socket, received } = await login("driver");
    socket.send(JSON.stringify({ ...position, lat: 0, lng: "-35.2" }));
    await settle();
    expect(JSON.parse(received[0])).toMatchObject({ lat: 0, lng: -35.2 });
  });
  test("a broker down should be reported to who sent, without closing", async () => {
    send.mockRejectedValue(new Error("amqp://user:password@broker refused"));
    const { socket, received } = await login("driver");
    socket.send(JSON.stringify(position));
    await settle();
    expect(received[1]).toBe("Error processing message");
    expect(socket.readyState).toBe(WebSocket.OPEN);
    expect(JSON.stringify((console.error as jest.Mock).mock.calls)).not.toContain(
      "password"
    );
  });
  test("a client that drops should not stop the others", async () => {
    const [driver, owner] = [await login("driver"), await login("owner")];
    owner.socket.terminate();
    driver.socket.send(JSON.stringify(position));
    await settle();
    expect(driver.received[1]).toBe("Message processed successfully");
  });
});
