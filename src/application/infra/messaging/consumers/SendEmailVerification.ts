import { sendVerificationEmail } from "./verificationEmail";

export const emailConsumer = {
  topic: "sendEmailVerification",
  callback: sendVerificationEmail,
};
