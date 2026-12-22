import { env } from "../../config";
import {
  consumeMessageKafka,
  disconnectProducerKafka,
  sendMessageKafka,
} from "../adapters/kafkaAdapter";
import {
  consumeMessageRabbitMQ,
  disconnectProducerRabbitMQ,
  sendMessageRabbitMQ,
} from "../adapters/rabbitMQAdapter";
import type { ConsumerInput, SendMessageInput } from "../protocols/message.types";

const brokers = {
  kafka: {
    send: sendMessageKafka,
    consume: consumeMessageKafka,
    disconnectProducer: disconnectProducerKafka,
  },
  rabbitmq: {
    send: sendMessageRabbitMQ,
    consume: consumeMessageRabbitMQ,
    disconnectProducer: disconnectProducerRabbitMQ,
  },
} as const;

/** Always through the broker of MESSAGE_BROKER: nobody else chooses an adapter. */
export async function sendMessage({ topic, message }: SendMessageInput): Promise<void> {
  await brokers[env.messageBroker].send({ topic, message });
}
export async function consumeMessage({
  consumers,
}: ConsumerInput): Promise<{ disconnect(): Promise<void> }> {
  return brokers[env.messageBroker].consume({ consumers });
}
export async function disconnectProducer(): Promise<void> {
  await brokers[env.messageBroker].disconnectProducer();
}
