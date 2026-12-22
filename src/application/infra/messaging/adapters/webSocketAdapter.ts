import { FastifyInstance } from "fastify";
import type { WebSocket } from "ws";
import { Middleware } from "@/application/infra/contracts";
import { parseJSON } from "@/application/helpers/utils/parseJSON";
import { describeError } from "@/application/helpers/utils/describeError";
import { sameId } from "@/application/helpers/http/accessScope";
import { sendMessage } from "../factories/brokerMessageFactory";
import { WebSocketProtocol } from "../protocols";

/** The only topic that a client may write to: the others belong to the API. */
const POSITION_TOPIC = "updatePosition";

type Client = WebSocket & { userId?: string; userLogged?: any; authenticated?: boolean };
/** Id of the user that created the route, the one who follows the driver. */
export type LoadRouteOwner = (routeId: string) => Promise<string | null>;

const toCoordinate = (value: any, limit: number): number | null => {
  const coordinate = typeof value === "string" && value ? Number(value) : value;
  return Number.isFinite(coordinate) && Math.abs(coordinate) <= limit ? coordinate : null;
};

export class WebSocketAdapter implements WebSocketProtocol {
  constructor(
    private readonly fastify: FastifyInstance,
    private readonly authMiddleware: Middleware,
    private readonly loadRouteOwner: LoadRouteOwner
  ) {}
  handleConnection(socket: Client): void {
    // An "error" event without a listener ends the process
    socket.on("error", (error: any) => this.report(error));
    socket.on("message", async (message: any) => {
      try {
        const payload = parseJSON(message.toString());
        if (payload?.action === "auth") {
          await this.handleAuthentication(payload, socket);
        } else {
          await this.handlePayload(payload, socket);
        }
      } catch (error) {
        this.report(error);
        socket.send("Error processing message");
      }
    });
  }
  private report(error: any) {
    console.error("WebSocket:", describeError(error?.message ?? error));
  }
  private async handleAuthentication(payload: any, socket: Client) {
    if (!payload?.token) {
      socket.send("Token not found");
      return;
    }
    const { data = null, statusCode = null } =
      (await this.authMiddleware.handle({
        headers: { authorization: payload?.token },
      })) || {};
    if (statusCode === 200 && data?.userId) {
      socket.userId = data?.userId;
      socket.userLogged = data?.userLogged;
      socket.authenticated = true;
      socket.send("Authentication successfull");
      return;
    }
    socket.send("Invalid Token");
  }
  private async handlePayload(payload: any, socket: Client) {
    const lat = toCoordinate(payload?.lat, 90);
    const lng = toCoordinate(payload?.lng, 180);
    const topic = payload?.topic ?? POSITION_TOPIC;
    if (
      !socket.authenticated ||
      typeof payload?.route_id !== "string" ||
      lat === null ||
      lng === null ||
      topic !== POSITION_TOPIC
    ) {
      socket.send("Invalid payload");
      return;
    }
    const position = JSON.stringify({
      ...payload,
      topic,
      lat,
      lng,
      userId: socket.userId,
    });
    this.broadcast(position, socket, await this.loadRouteOwner(payload.route_id));
    await sendMessage({ topic, message: position });
    socket.send("Message processed successfully");
  }
  /** A position is personal data: only who follows the route receives it. */
  private broadcast(position: string, sender: Client, routeOwner: string | null) {
    for (const client of this.fastify.websocketServer.clients as Set<Client>) {
      if (
        client === sender ||
        (client.userId &&
          (sameId(client.userId, routeOwner) || client.userLogged?.role === "admin"))
      ) {
        client.send(position);
      }
    }
  }
}
