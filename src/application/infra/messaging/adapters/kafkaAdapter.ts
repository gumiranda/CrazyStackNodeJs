import { Kafka } from "kafkajs";
import { env } from "@/application/infra/config/env";
import { describeError } from "@/application/helpers/utils/describeError";
import type {
  ConsumerInput,
  Consumer,
  SendMessageInput,
} from "../protocols/message.types";
import { deadLetterOf, isDead, runConsumer } from "./runConsumer";

const RETRY_DELAY = 1000;
const report = (text: string, error: any) =>
  console.error(`Kafka: ${text}:`, describeError(error?.message ?? error));

export class KafkaAdapter {
  private kafka: Kafka;
  private producer: any;
  private consumer: any;
  constructor(
    broker: string,
    clientId: string,
    private readonly retryDelay = RETRY_DELAY
  ) {
    this.kafka = new Kafka({
      brokers: broker.split(","),
      clientId,
      ...(env.kafkaSsl === "true"
        ? {
            ssl: true,
            sasl: {
              mechanism: "scram-sha-256" as const,
              username: env.kafkaUsername,
              password: env.kafkaPassword,
            },
          }
        : {}),
    });
    this.producer = this.kafka.producer();
    this.consumer = this.kafka.consumer({
      groupId: clientId,
      // Whatever stops the consumer, it starts again
      retry: { restartOnFailure: async () => true },
    });
  }
  async connectConsumer() {
    await this.consumer.connect();
  }
  async connectProducer() {
    await this.producer.connect();
  }
  async disconnectConsumer() {
    await this.consumer.disconnect();
  }
  async disconnect() {
    await this.consumer.disconnect();
    await this.producer.disconnect();
  }
  async disconnectProducer() {
    await this.producer.disconnect();
  }
  /** A consumer cannot subscribe to a topic that nobody has written yet. */
  async createTopics(topics: string[]) {
    const admin = this.kafka.admin();
    try {
      await admin.connect();
      await admin.createTopics({ topics: topics.map((topic) => ({ topic })) });
    } catch (error) {
      // They may be managed outside the API, without permission to create here
      report("topics not created", error);
    } finally {
      await admin.disconnect().catch(() => null);
    }
  }
  async sendMessage(topic: string, message: string) {
    await this.producer.send({ topic, messages: [{ value: message }] });
  }
  async consumeMessages(consumers: Consumer[]) {
    const topics = consumers.map((consumer: Consumer) => consumer.topic);
    await this.consumer.subscribe({ topics, fromBeginning: true });
    await this.consumer.run({
      eachMessage: async ({ topic, message, heartbeat }: any) => {
        const callback = consumers.find((consumer) => consumer.topic === topic)?.callback;
        if (!callback) {
          return;
        }
        await this.process(topic, callback, message.value?.toString() ?? "", heartbeat);
      },
    });
  }
  /**
   * Kafka has no retry queue: the message is processed again here and, if it keeps failing,
   * goes to the dead letter topic so that the ones behind it can move on.
   */
  private async process(
    topic: string,
    callback: Consumer["callback"],
    message: string,
    heartbeat: () => Promise<void>
  ) {
    for (let attempts = 1; ; attempts++) {
      try {
        await runConsumer(callback, message);
        return;
      } catch (error) {
        report(`attempt ${attempts} of ${topic} failed`, error);
        if (isDead(error, attempts)) {
          await this.sendMessage(deadLetterOf(topic), message);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, this.retryDelay * attempts));
        await heartbeat();
      }
    }
  }
}
export const makeKafkaAdapter = () => {
  return new KafkaAdapter(env.kafkaHost, env.kafkaClientId);
};

let publisher: Promise<KafkaAdapter> | null = null;

/** One connection for everything that this process sends. */
export async function sendMessageKafka({ topic, message }: SendMessageInput) {
  publisher ??= (async () => {
    const adapter = makeKafkaAdapter();
    await adapter.connectProducer();
    return adapter;
  })();
  const current = publisher;
  try {
    await (await current).sendMessage(topic, message);
  } catch (error) {
    // The next message starts over with a new connection
    if (publisher === current) publisher = null;
    current.then((adapter) => adapter.disconnectProducer()).catch(() => null);
    throw error;
  }
}
export async function disconnectProducerKafka() {
  const current = publisher;
  publisher = null;
  await current?.then((adapter) => adapter.disconnectProducer()).catch(() => null);
}
export async function consumeMessageKafka({ consumers }: ConsumerInput) {
  const kafkaAdapterInstance = makeKafkaAdapter();
  const topics = consumers.map(({ topic }) => topic);
  try {
    await kafkaAdapterInstance.createTopics([...topics, ...topics.map(deadLetterOf)]);
    await kafkaAdapterInstance.connectProducer();
    await kafkaAdapterInstance.connectConsumer();
    await kafkaAdapterInstance.consumeMessages(consumers);
  } catch (error) {
    await kafkaAdapterInstance.disconnect().catch(() => null);
    throw error;
  }
  return kafkaAdapterInstance;
}
