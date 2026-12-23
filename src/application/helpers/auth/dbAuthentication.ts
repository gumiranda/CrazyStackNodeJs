import { Authentication } from "@/application/helpers/contracts";
import { HashComparer, TokenGenerator } from "@/application/infra/crypto/protocols";
import { LoadUserRepository } from "@/slices/user/repositories";

/** Hash of a random value that nobody knows, with the cost of the real ones. */
const NOBODY_HASH = "$2b$12$TwnDI3vTBKN7DFuXlZFpte29uw0jDKlFMrIupbCjhoWYybs2RvW7.";

export class DbAuthentication implements Authentication {
  constructor(
    private readonly loadUserRepository: LoadUserRepository,
    private readonly hashComparer: HashComparer,
    private readonly tokenGenerator: TokenGenerator,
    private readonly refreshTokenGenerator: TokenGenerator
  ) {}
  async auth(email: string, password: string): Promise<any> {
    const user = await this.loadUserRepository.loadUser({
      fields: { email },
      options: { projection: {} },
    });
    // Always compares: a faster answer would tell that the e-mail has no account
    const isValid = await this.hashComparer.compare(
      password,
      user?.password || NOBODY_HASH
    );
    if (!isValid || !user?._id || !user.password) {
      return null;
    }
    return this.authRefreshToken(user._id);
  }
  async authRefreshToken(userId: string): Promise<any> {
    const accessToken = await this.tokenGenerator.generate(userId);
    const refreshToken = await this.refreshTokenGenerator.generate(userId);
    return { accessToken, refreshToken };
  }
}
