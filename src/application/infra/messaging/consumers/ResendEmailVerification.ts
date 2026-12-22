import { sendVerificationEmail } from "./verificationEmail";

export const resendEmailVerificationConsumer = {
  topic: "resendEmailVerification",
  callback: sendVerificationEmail,
};
