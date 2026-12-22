import amqp from "amqplib";
import { randomUUID } from "crypto";
import { Kafka, logLevel } from "kafkajs";
import { env, MongoHelper } from "@/application/infra";
import { makeTcpProxy, TcpProxy, waitFor } from "@/application/helpers/mocks/tcpProxy";
import { find } from "@/application/helpers/mocks/scenario";
import { KafkaAdapter } from "./adapters/kafkaAdapter";
import { RabbitMQAdapter } from "./adapters/rabbitMQAdapter";
import {
  consumeMessage,
  disconnectProducer,
  makePublishMessage,
  sendMessage,
  startMessaging,
} from ".";

const RABBIT_PORT = 56721;
const KAFKA_ADDRESS = "127.0.0.1:56920";
const json = (value: any) => JSON.stringify(value);

const rabbitUrl = (port: number) => `amqp://guest:guest@127.0.0.1:${port}`;
/** Messages that wait in a queue of RabbitMQ. */
const waiting = async (queue: string): Promise<number> => {
  const connection = await amqp.connect(rabbitUrl(RABBIT_PORT));
  try {
    const channel = await connection.createChannel();
    return (await channel.assertQueue(queue, { durable: true })).messageCount;
  } finally {
    await connection.close();
  }
};
const makeKafka = () =>
  new Kafka({ brokers: [KAFKA_ADDRESS], clientId: "test", logLevel: logLevel.NOTHING });
/** Messages ever written to a topic of Kafka. */
const written = async (topic: string): Promise<number> => {
  const admin = makeKafka().admin();
  await admin.connect();
  try {
    const partitions = await admin.fetchTopicOffsets(topic);
    return partitions.reduce((total, { high, low }) => total + (+high - +low), 0);
  } finally {
    await admin.disconnect();
  }
};

/** What both adapters guarantee, with the same tests. */
const brokers = {
  rabbitmq: {
    connect: async (topic: string, callback: any) => {
      const adapter = new RabbitMQAdapter(rabbitUrl(RABBIT_PORT), 200);
      await adapter.connect();
      await adapter.consumeMessages(topic, callback);
      return {
        send: (message: string) => adapter.sendMessage(topic, message),
        disconnect: () => adapter.disconnect(),
      };
    },
    pending: waiting,
    dead: waiting,
  },
  kafka: {
    connect: async (topic: string, callback: any) => {
      const adapter = new KafkaAdapter(KAFKA_ADDRESS, `group-${topic}`, 50);
      await adapter.createTopics([topic, `${topic}.dead`]);
      await adapter.connectProducer();
      await adapter.connectConsumer();
      await adapter.consumeMessages([{ topic, callback }]);
      return {
        send: (message: string) => adapter.sendMessage(topic, message),
        disconnect: () => adapter.disconnect(),
      };
    },
    pending: async (topic: string) => {
      const admin = makeKafka().admin();
      await admin.connect();
      try {
        const [{ partitions }] = await admin.fetchOffsets({
          groupId: `group-${topic}`,
          topics: [topic],
        });
        const read = partitions.reduce(
          (total, { offset }) => total + Math.max(+offset, 0),
          0
        );
        return (await written(topic)) - read;
      } finally {
        await admin.disconnect();
      }
    },
    dead: written,
  },
};

describe.each(Object.entries(brokers))("%s", (name, broker) => {
  let topic: string;
  let consumer: Awaited<ReturnType<typeof broker.connect>>;
  const callback = jest.fn();
  beforeEach(() => {
    topic = `test-${randomUUID()}`;
    callback.mockReset().mockResolvedValue(undefined);
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => consumer.disconnect());

  test("should deliver a message once and take it off the queue", async () => {
    consumer = await broker.connect(topic, callback);
    await consumer.send(json({ order: 1 }));
    await waitFor(() => callback.mock.calls.length);
    expect(callback).toHaveBeenCalledWith(json({ order: 1 }));
    await waitFor(async () => (await broker.pending(topic)) === 0);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(await broker.dead(`${topic}.dead`)).toBe(0);
  });
  test("a temporary failure should be processed again, without losing the message", async () => {
    callback
      .mockRejectedValueOnce(new Error("database down"))
      .mockRejectedValueOnce(new Error("database down"));
    consumer = await broker.connect(topic, callback);
    await consumer.send(json({ order: 1 }));
    await waitFor(() => callback.mock.calls.length === 3);
    await waitFor(async () => (await broker.pending(topic)) === 0);
    expect(await broker.dead(`${topic}.dead`)).toBe(0);
  });
  test("a message that always fails should go to the dead letter, not loop", async () => {
    callback.mockImplementation(async (message: string) => {
      if (message.includes("poison")) throw new Error("always");
    });
    consumer = await broker.connect(topic, callback);
    await consumer.send(json({ poison: true }));
    await consumer.send(json({ order: 2 }));
    await waitFor(async () => (await broker.dead(`${topic}.dead`)) === 1);
    await waitFor(async () => (await broker.pending(topic)) === 0);
    const calls = () => callback.mock.calls.map(([message]) => JSON.parse(message));
    expect(calls().filter(({ poison }) => poison)).toHaveLength(5);
    // The one behind it was not blocked
    expect(calls().filter(({ order }) => order === 2)).toHaveLength(1);
  });
  test("what is not JSON should go straight to the dead letter", async () => {
    consumer = await broker.connect(topic, callback);
    await consumer.send("{not json");
    await waitFor(async () => (await broker.dead(`${topic}.dead`)) === 1);
    expect(callback).not.toHaveBeenCalled();
  });
});

describe("RabbitMQ losing the connection", () => {
  let proxy: TcpProxy;
  let adapter: RabbitMQAdapter;
  beforeEach(async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    proxy = await makeTcpProxy(RABBIT_PORT);
    adapter = new RabbitMQAdapter(rabbitUrl(proxy.port), 200);
    await adapter.connect();
  });
  afterEach(async () => {
    await adapter.disconnect();
    await proxy.close();
  });
  test("should come back by itself and process what was not acknowledged", async () => {
    const topic = `test-${randomUUID()}`;
    let release: (value?: unknown) => void = () => undefined;
    const callback = jest
      .fn()
      .mockImplementationOnce(() => new Promise((resolve) => (release = resolve)))
      .mockResolvedValue(undefined);
    await adapter.consumeMessages(topic, callback);
    await adapter.sendMessage(topic, json({ order: 1 }));
    await waitFor(() => callback.mock.calls.length === 1);
    // The connection drops in the middle of the work: this message was never acknowledged
    proxy.down();
    release();
    await waitFor(() => !adapter.isConnected);
    await expect(adapter.sendMessage(topic, json({ order: 2 }))).rejects.toThrow();
    proxy.up();
    await waitFor(() => callback.mock.calls.length === 2);
    await waitFor(async () => (await waiting(topic)) === 0);
    expect(adapter.isConnected).toBe(true);
  });
});

describe("Broker of MESSAGE_BROKER", () => {
  const original = { ...env };
  let proxy: TcpProxy;
  let connection: { disconnect(): Promise<void> } | null = null;
  beforeAll(async () => {
    await MongoHelper.connect(process.env.MONGO_URL as string);
  });
  afterAll(() => MongoHelper.disconnect());
  beforeEach(async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    proxy = await makeTcpProxy(RABBIT_PORT);
  });
  afterEach(async () => {
    await connection?.disconnect();
    connection = null;
    await disconnectProducer();
    await proxy.close();
    Object.assign(env, original);
  });

  test("rabbitmq: should not touch Kafka", async () => {
    const topic = `test-${randomUUID()}`;
    Object.assign(env, { messageBroker: "rabbitmq", kafkaHost: "127.0.0.1:1" });
    const callback = jest.fn().mockResolvedValue(undefined);
    connection = await consumeMessage({ consumers: [{ topic, callback }] });
    await sendMessage({ topic, message: json({ via: "rabbitmq" }) });
    await waitFor(() => callback.mock.calls.length);
    expect(callback).toHaveBeenCalledWith(json({ via: "rabbitmq" }));
  });
  test("kafka: should not touch RabbitMQ", async () => {
    const topic = `test-${randomUUID()}`;
    Object.assign(env, {
      messageBroker: "kafka",
      kafkaClientId: `group-${topic}`,
      rabbitMqUrl: "amqp://127.0.0.1:1",
    });
    const callback = jest.fn().mockResolvedValue(undefined);
    connection = await consumeMessage({ consumers: [{ topic, callback }] });
    await sendMessage({ topic, message: json({ via: "kafka" }) });
    await waitFor(() => callback.mock.calls.length);
    expect(callback).toHaveBeenCalledWith(json({ via: "kafka" }));
  });
  test("a broker down should delay the messages of the outbox, never lose them", async () => {
    const topic = `test-${randomUUID()}`;
    Object.assign(env, { messageBroker: "rabbitmq", rabbitMqUrl: rabbitUrl(proxy.port) });
    proxy.down();
    const callback = jest.fn().mockResolvedValue(undefined);
    const publish = makePublishMessage();
    await publish({ topic, message: json({ order: 1 }) });
    await publish({ topic, message: json({ order: 2 }) });
    const messaging = startMessaging([{ topic, callback }], 100);
    try {
      await waitFor(async () =>
        (await find("outbox", { topic })).every(({ attempts }) => attempts > 0)
      );
      expect(messaging.isConsuming()).toBe(false);
      expect(await find("outbox", { topic })).toHaveLength(2);
      proxy.up();
      await waitFor(() => callback.mock.calls.length === 2, 40000);
      await waitFor(async () => (await find("outbox", { topic })).length === 0);
      expect(messaging.isConsuming()).toBe(true);
    } finally {
      await messaging.stop();
    }
  });
});
