import amqp from "amqplib";
import { env } from "@/application/infra/config/env";
import { describeError } from "@/application/helpers/utils/describeError";
import type {
  Consumer,
  ConsumerInput,
  SendMessageInput,
} from "../protocols/message.types";
import { deadLetterOf, isDead, runConsumer } from "./runConsumer";

const CONNECTION_TIMEOUT = 10 * 1000;
const CONFIRMATION_TIMEOUT = 10 * 1000;
const RETRY_DELAY = 30 * 1000;
const MAX_RECONNECTION_DELAY = 30 * 1000;
const ATTEMPTS_HEADER = "x-attempts";

const retryQueueOf = (topic: string) => `${topic}.retry`;
const report = (text: string, error: any) =>
  console.error(`RabbitMQ: ${text}:`, describeError(error?.message ?? error));
const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));

export class RabbitMQAdapter {
  private connection: any | null = null;
  private channel: any | null = null;
  private consumers: Consumer[] = [];
  private closing = false;
  private recovering = false;

  constructor(
    private readonly brokerUrl: string,
    private readonly retryDelay = RETRY_DELAY
  ) {}

  get isConnected(): boolean {
    return !!this.channel;
  }

  async connect() {
    const connection: any = await amqp.connect(this.brokerUrl, {
      timeout: CONNECTION_TIMEOUT,
    });
    // An "error" event without a listener ends the process
    connection.on("error", (error: any) => report("connection error", error));
    connection.on("close", () => {
      this.channel = null;
      void this.recover();
    });
    try {
      const channel = await connection.createConfirmChannel();
      channel.on("error", (error: any) => report("channel error", error));
      // Without its channel the connection is useless: closing it starts the recovery
      channel.on("close", () => connection.close().catch(() => null));
      await channel.prefetch(10);
      this.connection = connection;
      this.channel = channel;
    } catch (error) {
      await connection.close().catch(() => null);
      throw error;
    }
  }

  async disconnect() {
    this.closing = true;
    this.channel = null;
    await this.connection?.close().catch(() => null);
    this.connection = null;
  }

  async sendMessage(topic: string, message: string) {
    if (!this.channel) throw new Error("Channel is not initialized");
    await this.channel.assertQueue(topic, { durable: true });
    await this.publish(topic, Buffer.from(message));
  }

  /** Resolves only when the broker confirms that it stored the message. */
  private publish(queue: string, content: Buffer, options: any = {}): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.channel) {
        reject(new Error("Channel is not initialized"));
        return;
      }
      const timeout = setTimeout(
        () => reject(new Error("The broker did not confirm the message")),
        CONFIRMATION_TIMEOUT
      );
      this.channel.sendToQueue(
        queue,
        content,
        { persistent: true, ...options },
        (error: any) => {
          clearTimeout(timeout);
          if (error) reject(error);
          else resolve();
        }
      );
    });
  }

  async consumeMessages(topic: string, callback: Consumer["callback"]) {
    await this.subscribe({ topic, callback });
    this.consumers.push({ topic, callback });
  }

  private async subscribe({ topic, callback }: Consumer) {
    const { channel } = this;
    if (!channel) throw new Error("Channel is not initialized");
    await channel.assertQueue(topic, { durable: true });
    await channel.assertQueue(deadLetterOf(topic), { durable: true });
    // Nobody consumes it: when the time is over the broker returns the message to the topic
    await channel.assertQueue(retryQueueOf(topic), {
      durable: true,
      messageTtl: this.retryDelay,
      deadLetterExchange: "",
      deadLetterRoutingKey: topic,
    });
    await channel.consume(topic, (message: any) => {
      this.process(channel, topic, callback, message).catch((error) => {
        // Not acknowledged: the broker delivers it again after the reconnection
        report(`message of ${topic} not settled`, error);
        this.connection?.close().catch(() => null);
      });
    });
  }

  private async process(
    channel: any,
    topic: string,
    callback: Consumer["callback"],
    message: any
  ) {
    if (message === null) {
      throw new Error("The broker cancelled the consumer");
    }
    try {
      await runConsumer(callback, message.content.toString());
    } catch (error: any) {
      const headers = message.properties?.headers ?? {};
      const attempts = Number(headers[ATTEMPTS_HEADER] ?? 0) + 1;
      const queue = isDead(error, attempts) ? deadLetterOf(topic) : retryQueueOf(topic);
      report(`attempt ${attempts} failed, message moved to ${queue}`, error);
      // Stored in the other queue before it leaves this one
      await this.publish(queue, message.content, {
        headers: { [ATTEMPTS_HEADER]: attempts },
      });
    }
    channel.ack(message);
  }

  /** Consumers come back by themselves when the broker does. */
  private async recover() {
    if (this.closing || this.recovering || this.consumers.length === 0) {
      return;
    }
    this.recovering = true;
    for (let attempt = 0; !this.closing && !this.channel; attempt++) {
      await wait(Math.min(1000 * 2 ** attempt, MAX_RECONNECTION_DELAY));
      if (this.closing) {
        break;
      }
      try {
        await this.connect();
        for (const consumer of this.consumers) {
          await this.subscribe(consumer);
        }
      } catch (error) {
        report("reconnection failed", error);
      }
    }
    this.recovering = false;
  }
}

export const makeRabbitMQAdapter = () => {
  return new RabbitMQAdapter(env.rabbitMqUrl);
};

let publisher: RabbitMQAdapter | null = null;
let connecting: Promise<void> | null = null;

/** One connection for everything that this process sends. */
export async function sendMessageRabbitMQ({ topic, message }: SendMessageInput) {
  if (!publisher?.isConnected) {
    connecting ??= (async () => {
      const adapter = makeRabbitMQAdapter();
      await adapter.connect();
      publisher = adapter;
    })().finally(() => {
      connecting = null;
    });
    await connecting;
  }
  await (publisher as RabbitMQAdapter).sendMessage(topic, message);
}
export async function disconnectProducerRabbitMQ() {
  await publisher?.disconnect();
  publisher = null;
}

export async function consumeMessageRabbitMQ({ consumers }: ConsumerInput) {
  const rabbitMqAdapter = makeRabbitMQAdapter();
  try {
    await rabbitMqAdapter.connect();
    for (const consumer of consumers) {
      await rabbitMqAdapter.consumeMessages(consumer.topic, consumer.callback);
    }
  } catch (error) {
    await rabbitMqAdapter.disconnect();
    throw error;
  }
  return rabbitMqAdapter;
}
