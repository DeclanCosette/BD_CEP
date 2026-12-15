import { Injectable } from '@nestjs/common';

interface Entry {
  bodyHash: string;
  body: unknown;
  statusCode: number;
  expiresAt: number;
}

/** 幂等键存储：开发期内存实现；生产替换为 Redis（接口保持不变）。 */
@Injectable()
export class IdempotencyService {
  private readonly store = new Map<string, Entry>();

  get(key: string): Entry | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt < Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry;
  }

  set(key: string, entry: Entry): void {
    if (this.store.size > 5000) this.cleanup();
    this.store.set(key, entry);
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.store) {
      if (entry.expiresAt < now) this.store.delete(key);
    }
  }
}
