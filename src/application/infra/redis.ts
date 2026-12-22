import { Redis } from "ioredis";
import { env } from "@/application/infra/config/env";

export type CachedRoutes = {
  domain: string;
  endpoints: string[];
  seconds: number;
  /** Records of our database: one entry per user, dropped when the domain is written. */
  records?: boolean;
};

let client: Redis | null = null;

/** The cache is optional: without it, or when it fails, the database answers. */
const getClient = (): Redis | null => {
  if (!client && env.redisUrl) {
    client = new Redis(env.redisPort, env.redisUrl, {
      password: env.redisPassword,
      ...(env.redisTls === "true" ? { tls: {} } : {}),
      connectTimeout: 2000,
      commandTimeout: 300,
      maxRetriesPerRequest: 0,
      enableOfflineQueue: false,
      retryStrategy: (times) => Math.min(times * 500, 10000),
    });
    client.on("error", (error: any) =>
      console.error("Redis unavailable, using the database:", error?.code ?? error?.name)
    );
  }
  return client;
};

export const disconnectRedis = (): void => {
  client?.disconnect();
  client = null;
};

const versionKey = (domain: string) => `${domain}:version`;

/** Null when the answer cannot come from the cache, whatever the reason. */
const makeCacheKey = async (
  redis: Redis,
  request: any,
  { domain, records }: CachedRoutes
): Promise<string | null> => {
  if (!records) {
    return `${domain}:shared:${request.url}`;
  }
  const userId = request.requestContext?.get?.("context")?.userId;
  if (!userId) {
    return null;
  }
  // Read before the database: a write in between changes the version and orphans the entry
  const version = (await redis.get(versionKey(domain))) ?? "0";
  return `${domain}:${version}:${userId}:${request.url}`;
};

export const preHandlerRedis =
  (cachedRoutes: CachedRoutes[]) => async (request: any, reply: any) => {
    const redis = getClient();
    const path = String(request.url).split("?")[0];
    const route = cachedRoutes.find(({ domain, endpoints }) =>
      endpoints.some((endpoint) => path.endsWith(`/${domain}/${endpoint}`))
    );
    if (!redis || !route || request.method !== "GET") {
      return;
    }
    try {
      const key = await makeCacheKey(redis, request, route);
      if (!key) {
        return;
      }
      const cached = await redis.get(key);
      if (cached) {
        return reply.send({ ...JSON.parse(cached), cache: true });
      }
      request.cacheEntry = { key, seconds: route.seconds };
    } catch (error) {
      // The connection already reported it: go on to the database
    }
  };

const isRecord = (payload: any): boolean => {
  try {
    const data = JSON.parse(payload);
    return typeof data === "object" && data !== null && !Array.isArray(data);
  } catch (error) {
    return false;
  }
};

export const onSendRedis = async (request: any, reply: any, payload: any) => {
  const { cacheEntry } = request;
  if (cacheEntry && reply.statusCode === 200 && isRecord(payload)) {
    getClient()
      ?.set(cacheEntry.key, payload, "EX", cacheEntry.seconds)
      .catch(() => null);
  }
  return payload;
};

/** Before the answer is sent, so that who wrote reads what was written. */
export const invalidateRedis =
  (domain: string) => async (request: any, reply: any, payload: any) => {
    if (request.method !== "GET" && reply.statusCode < 400) {
      await getClient()
        ?.incr(versionKey(domain))
        .catch(() => null);
    }
    return payload;
  };
