import {
  hashToken,
  generateToken,
  tokenExpiration,
} from "@/application/helpers/utils/generateToken";
import { parseJSON } from "@/application/helpers";
import { env } from "@/application/infra/config/env";
import { makeLoadUserFactory, makeUpdateUserFactory } from "@/slices/user/useCases";
import { makeEmailService } from "../factories/emailFactory";

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

const makeHtml = (name: string, token: string, link: string) => `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
    <h2>Verifique seu e-mail</h2>
    <p>Olá ${escapeHtml(name)},</p>
    <p>Confirme o seu e-mail clicando no botão abaixo:</p>
    <div style="margin: 30px 0;">
      <a href="${escapeHtml(link)}" style="background-color: #0070f3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
        Confirmar e-mail
      </a>
    </div>
    <p>Código de verificação:</p>
    <p style="word-break: break-all;">${token}</p>
    <p>Se você não criou uma conta, ignore este e-mail.</p>
    <p>O link e o código expiram em 24 horas.</p>
  </div>`;

/**
 * The token is created here and not in the request, so it never travels in a message. Each
 * delivery replaces the previous token; when the sending fails, the broker tries again.
 */
export const sendVerificationEmail = async (message: string): Promise<void> => {
  const { email } = parseJSON(message)?.userCreated ?? {};
  if (!email) {
    throw new Error("Message without e-mail");
  }
  const user = await makeLoadUserFactory()({
    fields: { email },
    options: { projection: { password: 0 } },
  });
  if (!user || user.confirmedEmail) {
    return;
  }
  const token = generateToken();
  await makeUpdateUserFactory()(
    { fields: { _id: user._id }, options: {} },
    { token: hashToken(token), tokenExpiresAt: tokenExpiration() }
  );
  const link = new URL("/verify-email", env.appUrl);
  link.searchParams.set("email", email);
  link.searchParams.set("token", token);
  await makeEmailService().sendEmail(
    email,
    "Verifique o seu e-mail",
    makeHtml(user.name ?? "", token, link.toString())
  );
};
