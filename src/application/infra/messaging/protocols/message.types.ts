export type SendMessageInput = {
  topic: string;
  message: string;
};
/** Stores the message to be delivered by the outbox, in the current transaction if any. */
export type PublishMessage = (input: SendMessageInput) => Promise<void>;
export type ConsumerInput = {
  consumers: Consumer[];
};
export type Consumer = {
  topic: string;
  callback: (message: any) => Promise<void>;
};
