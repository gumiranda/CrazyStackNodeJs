import type { EmailAdapter } from "../protocols/emailAdapter";
import { Resend } from "resend";
import { env } from "@/application/infra/config/env";

export class ResendAdapter implements EmailAdapter {
  constructor(private readonly resend: Resend) {}
  async sendEmail(to: string, subject: string, html: string): Promise<any> {
    const { data, error } = await this.resend.emails.send({
      from: "Belezix <noreply@belezix.com>",
      to: [to],
      subject,
      html,
    });
    // The SDK returns the failure instead of throwing: without this nobody tries again
    if (error) {
      throw new Error(`Resend refused the e-mail: ${error.name}`);
    }
    return data;
  }
}
export const makeResendAdapter = () => {
  return new ResendAdapter(new Resend(env.resendApiKey));
};
