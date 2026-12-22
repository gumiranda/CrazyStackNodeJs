import { describeError } from "@/application/helpers/utils/describeError";
import { makeDatabaseInstance } from "@/application/infra/database";
import { whiteLabel } from "@/application/infra/config/whiteLabel";
import { Repository } from "@/application/infra/contracts";
import { sendMessage } from "../factories";
import type { PublishMessage, SendMessageInput } from "../protocols/message.types";

const FIRST_DELAY = 5 * 1000;
const MAX_DELAY = 10 * 60 * 1000;
const POLLING_INTERVAL = 2 * 1000;

/**
 * Messages stored next to the data they are about, and delivered to the broker later. A
 * message is delivered at least once: the consumers must accept a repeated one.
 */
export class Outbox {
  private timer: NodeJS.Timeout | null = null;
  constructor(
    private readonly repository: Repository,
    private readonly send: (input: SendMessageInput) => Promise<void>
  ) {}
  /** Inside a transaction, the message only exists if everything else is committed. */
  async publish({ topic, message }: SendMessageInput): Promise<void> {
    await this.repository.add({
      topic,
      message,
      attempts: 0,
      nextAttemptAt: new Date(),
      lastError: null,
      createdAt: new Date(),
    });
  }
  /** Delivers what is due. What fails stays stored, for a later attempt. */
  async deliverPending(): Promise<void> {
    for (;;) {
      const [pending] = await this.repository.getPaginate(
        1,
        { nextAttemptAt: { $lte: new Date() } },
        { nextAttemptAt: 1 },
        1,
        {}
      );
      if (!pending) {
        return;
      }
      if (await this.claim(pending)) {
        await this.deliver(pending);
      }
    }
  }
  /** Only one instance of the API gets the message, the others see it in the future. */
  private async claim({ _id, attempts }: any): Promise<boolean> {
    const delay = Math.min(FIRST_DELAY * 2 ** attempts, MAX_DELAY);
    const claimed = await this.repository.update(
      { _id, attempts },
      { attempts: attempts + 1, nextAttemptAt: new Date(Date.now() + delay) }
    );
    return !!claimed;
  }
  private async deliver({ _id, topic, message }: any): Promise<void> {
    try {
      await this.send({ topic, message });
    } catch (error: any) {
      const lastError = describeError(error?.message ?? error);
      console.error(
        `Message of ${topic} not delivered, it will be sent again:`,
        lastError
      );
      await this.repository.update({ _id }, { lastError });
      return;
    }
    await this.repository.deleteOne({ _id });
  }
  start(): void {
    const run = async () => {
      try {
        await this.deliverPending();
      } catch (error: any) {
        console.error("Outbox unavailable:", describeError(error?.message ?? error));
      }
      if (this.timer) {
        this.timer = setTimeout(run, POLLING_INTERVAL);
      }
    };
    this.timer = setTimeout(run, 0);
  }
  stop(): void {
    if (this.timer) {
      clearTimeout(this.timer);
    }
    this.timer = null;
  }
}

export const makeOutbox = (): Outbox =>
  new Outbox(makeDatabaseInstance(whiteLabel.database, "outbox"), sendMessage);

export const makePublishMessage = (): PublishMessage => {
  const outbox = makeOutbox();
  return (input) => outbox.publish(input);
};
