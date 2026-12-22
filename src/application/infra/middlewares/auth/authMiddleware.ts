import jwt from "jsonwebtoken";
import {
  calculateDaysToNextPayment,
  forbidden,
  HttpRequest,
  HttpResponse,
  ok,
  serverError,
  unauthorized,
} from "@/application/helpers";
import { Middleware } from "@/application/infra/contracts";
import { LoadUser } from "@/slices/user/useCases";
import { AccessDeniedError } from "@/application/errors";
import { env } from "@/application/infra/config";

export class AuthMiddleware implements Middleware {
  constructor(
    private readonly loadUser: LoadUser,
    private readonly roles: string[],
    private readonly acceptsOverdue = false
  ) {}
  private async verifyToken(token: string, secret: string): Promise<any> {
    try {
      return jwt.verify(token, secret);
    } catch (error) {
      return null;
    }
  }
  async handle(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    try {
      const authHeader = httpRequest?.headers?.["authorization"];
      if (authHeader) {
        const [, accessToken] = authHeader?.split?.(" ") ?? [];
        if (accessToken) {
          const decoded = await this.verifyToken(accessToken, env.jwtSecret);
          if (!decoded?._id) {
            return unauthorized();
          }
          const user: any = await this.loadUser({
            fields: { _id: decoded._id },
            options: { projection: { password: 0 } },
          });
          const payday = user?.payDay || user?.payday;
          // The role comes from the stored user, whatever the database: never from the token
          if (user && payday && this.roles.includes(user.role)) {
            const daysToNextPayment = calculateDaysToNextPayment(payday);
            if (this.acceptsOverdue || -30 < daysToNextPayment || user.role !== "owner") {
              return ok({ userId: user._id, userLogged: user, daysToNextPayment });
            }
          }
        }
      }
      return forbidden(new AccessDeniedError());
    } catch (error) {
      return serverError(error);
    }
  }
}
