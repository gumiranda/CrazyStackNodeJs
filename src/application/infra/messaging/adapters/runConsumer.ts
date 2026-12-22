import { parseJSON } from "@/application/helpers/utils/parseJSON";
import type { Consumer } from "../protocols/message.types";

/** How many times a message is processed before it goes to the dead letter queue. */
export const MAX_ATTEMPTS = 5;
export const deadLetterOf = (topic: string) => `${topic}.dead`;

/** Trying again would never help. */
export class InvalidMessageError extends Error {
  constructor() {
    super("The message is not a JSON");
    this.name = "InvalidMessageError";
  }
}

export const runConsumer = async (
  callback: Consumer["callback"],
  message: string
): Promise<void> => {
  if (parseJSON(message) === null) {
    throw new InvalidMessageError();
  }
  await callback(message);
};
export const isDead = (error: any, attempts: number): boolean =>
  error instanceof InvalidMessageError || attempts >= MAX_ATTEMPTS;
