import { BcryptAdapter, env, JwtAdapter, makeDatabaseInstance } from "@/application/infra";
import { DbAuthentication, Authentication } from "@/application/helpers";
import { SESSION_DAYS } from "@/application/helpers/auth/session";
import { UserRepository } from "@/slices/user/repositories";
import { whiteLabel } from "@/application/infra/config/whiteLabel";

export const makeDbAuthentication = (): Authentication => {
  const salt = 12;
  const bcryptAdapter = new BcryptAdapter(salt);
  const jwtAdapter = new JwtAdapter(env.jwtSecret, env.jwtExpiresIn);
  const jwtRefreshTokenAdapter = new JwtAdapter(env.jwtRefreshSecret, `${SESSION_DAYS}d`);
  const userDatabaseRepository = makeDatabaseInstance(whiteLabel.database, "users");
  const userRepository = new UserRepository(userDatabaseRepository);
  return new DbAuthentication(
    userRepository,
    bcryptAdapter,
    jwtAdapter,
    jwtRefreshTokenAdapter
  );
};
