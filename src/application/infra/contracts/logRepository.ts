export interface LogRepository {
  logError(domain: string, error: any): Promise<void>;
}
