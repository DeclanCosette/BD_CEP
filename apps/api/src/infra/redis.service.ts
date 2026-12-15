import { Injectable, Logger } from '@nestjs/common';
import Redis from 'ioredis';

/** Redis 是可降级依赖：连接失败不阻断启动，调用方需容忍 null。 */
@Injectable()
export class RedisService {
  private readonly logger = new Logger('RedisService');
  private client?: Redis;

  private getClient(): Redis {
    if (!this.client) {
      this.client = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        retryStrategy: (times) => (times > 3 ? null : Math.min(times * 200, 1000)),
      });
      this.client.on('error', (err) => this.logger.warn(`redis: ${err.message}`));
    }
    return this.client;
  }

  private async ready(): Promise<Redis | null> {
    try {
      const client = this.getClient();
      if (client.status === 'wait') await client.connect();
      return client;
    } catch {
      return null;
    }
  }

  async get(key: string): Promise<string | null> {
    const client = await this.ready();
    if (!client) return null;
    try {
      return await client.get(key);
    } catch {
      return null;
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    const client = await this.ready();
    if (!client) return;
    try {
      if (ttlSeconds) await client.set(key, value, 'EX', ttlSeconds);
      else await client.set(key, value);
    } catch {
      /* 缓存失败静默 */
    }
  }

  async del(key: string): Promise<void> {
    const client = await this.ready();
    if (!client) return;
    try {
      await client.del(key);
    } catch {
      /* ignore */
    }
  }
}
