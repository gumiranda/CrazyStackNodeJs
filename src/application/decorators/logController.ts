import { Controller, LogRepository } from "@/application/infra/contracts";
import { HttpRequest, HttpResponse } from "../helpers";
export class LogController extends Controller {
  constructor(
    private readonly domain: string,
    private readonly controller: Controller,
    private readonly logRepository: LogRepository
  ) {
    super();
  }
  execute(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    return this.controller.execute(httpRequest);
  }
  override async handle(httpRequest: HttpRequest<any>): Promise<HttpResponse<any>> {
    const httpResponse = await super.handle(httpRequest);
    if (httpResponse?.statusCode === 500) {
      await this.log(httpResponse?.data);
    }
    return httpResponse;
  }
  /** A log that cannot be stored must not change the answer to the client. */
  private async log(error: any): Promise<void> {
    try {
      await this.logRepository.logError(this.domain, error);
    } catch (logError: any) {
      console.error(`Could not store the error log of ${this.domain}:`, logError?.message);
    }
  }
}
