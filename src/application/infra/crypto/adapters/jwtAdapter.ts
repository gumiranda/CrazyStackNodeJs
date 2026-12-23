import { randomBytes } from "crypto";
import jwt from "jsonwebtoken";
import { TokenDecrypter, TokenGenerator } from "@/application/infra/crypto/protocols";

export class JwtAdapter implements TokenDecrypter, TokenGenerator {
  constructor(
    private readonly secret: string,
    private readonly expirationTime: string
  ) {
    this.secret = secret;
    this.expirationTime = expirationTime;
  }
  async decrypt(value: string): Promise<string> {
    return jwt.verify(value, this.secret) as any;
  }
  async generate(_id: string): Promise<string> {
    const options: jwt.SignOptions = {
      expiresIn: this.expirationTime as any,
      // Two tokens of the same user, in the same second, are still two tokens
      jwtid: randomBytes(9).toString("base64url"),
    };
    return jwt.sign({ _id }, this.secret, options);
  }
}
