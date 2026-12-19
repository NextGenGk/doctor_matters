import { Redis } from '@upstash/redis';

const redisClient =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? Redis.fromEnv()
    : null;

const ENV_NAMESPACE = process.env.NODE_ENV === 'production' ? 'prod' : 'dev';

export function buildCacheKey(app: 'patient' | 'doctor', key: string): string {
  return `${app}:${ENV_NAMESPACE}:${key}`;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  if (!redisClient) return null;
  try {
    const val = await redisClient.get<T>(key);
    return val ?? null;
  } catch {
    return null;
  }
}

export async function cacheSet<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
  if (!redisClient || ttlSeconds <= 0) return;
  try {
    await redisClient.set(key, value, { ex: ttlSeconds });
  } catch {
    // Fail open when Redis is unreachable
  }
}

export async function cacheDel(...keys: string[]): Promise<void> {
  if (!redisClient || keys.length === 0) return;
  try {
    await redisClient.del(...keys);
  } catch {
    // Fail open
  }
}

export async function cacheGetOrSet<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>,
  shouldCache: (val: T) => boolean = () => true,
): Promise<T> {
  const cached = await cacheGet<T>(key);
  if (cached !== null) return cached;

  const fresh = await fetcher();
  if (shouldCache(fresh)) {
    await cacheSet(key, fresh, ttlSeconds);
  }
  return fresh;
}
