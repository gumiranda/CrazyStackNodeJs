import { AddressInfo, connect, createServer, Socket } from "net";

/** Stands between the API and a service of the tests, to take it down and bring it back. */
export const makeTcpProxy = async (target: number) => {
  const sockets = new Set<Socket>();
  let isUp = true;
  const track = (socket: Socket) => {
    sockets.add(socket);
    socket.on("error", () => socket.destroy()).on("close", () => sockets.delete(socket));
    return socket;
  };
  const server = createServer((client) => {
    track(client);
    if (!isUp) {
      client.destroy();
      return;
    }
    const service = track(connect(target, "127.0.0.1"));
    client.pipe(service).pipe(client);
    client.on("close", () => service.destroy());
    service.on("close", () => client.destroy());
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const drop = () => sockets.forEach((socket) => socket.destroy());
  return {
    port: (server.address() as AddressInfo).port,
    down: () => {
      isUp = false;
      drop();
    },
    up: () => {
      isUp = true;
    },
    close: () => {
      drop();
      return new Promise((resolve) => server.close(resolve));
    },
  };
};
export type TcpProxy = Awaited<ReturnType<typeof makeTcpProxy>>;

/** Waits until the condition is true, or fails. */
export const waitFor = async (
  condition: () => unknown | Promise<unknown>,
  timeout = 20000
) => {
  const limit = Date.now() + timeout;
  while (!(await condition())) {
    if (Date.now() > limit) {
      throw new Error("The expected condition never happened");
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
};
