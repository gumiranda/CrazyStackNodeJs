import crypto from "crypto";

const TOKEN_HOURS = 24;

export function generateToken(): string {
  return crypto.randomBytes(64).toString("hex");
}
/** Only the hash is stored: who reads the database cannot confirm an e-mail. */
export const hashToken = (token: string): string =>
  crypto.createHash("sha256").update(token).digest("hex");
export const tokenExpiration = (): string =>
  new Date(Date.now() + TOKEN_HOURS * 60 * 60 * 1000).toISOString();
