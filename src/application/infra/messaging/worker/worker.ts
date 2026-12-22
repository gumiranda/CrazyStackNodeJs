import { describeError } from "@/application/helpers/utils/describeError";
import { consumeMessage, disconnectProducer } from "../factories";
import { makeOutbox } from "../outbox";
import type { Consumer } from "../protocols/message.types";

const MAX_DELAY = 30 * 1000;

/**
 * Delivers the outbox and starts the consumers. The API keeps answering while the broker is
 * down: the messages wait in the outbox and the consumers start when it comes back.
 */
export const startMessaging = (consumers: Consumer[], firstDelay = 1000) => {
  const outbox = makeOutbox();
  let stopped = false;
  let broker: { disconnect(): Promise<void> } | null = null;

  const consume = async () => {
    for (let attempt = 0; !stopped; attempt++) {
      try {
        broker = await consumeMessage({ consumers });
        break;
      } catch (error: any) {
        console.error("Broker unavailable:", describeError(error?.message ?? error));
        const delay = Math.min(firstDelay * 2 ** attempt, MAX_DELAY);
        await new Promise((resolve) => setTimeout(resolve, delay).unref());
      }
    }
    if (stopped) {
      await broker?.disconnect();
    }
  };
  outbox.start();
  void consume();

  return {
    isConsuming: () => !!broker,
    stop: async () => {
      stopped = true;
      outbox.stop();
      await broker?.disconnect();
      await disconnectProducer();
    },
  };
};
