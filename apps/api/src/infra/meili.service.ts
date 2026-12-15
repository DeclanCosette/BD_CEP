import { Injectable, Logger } from '@nestjs/common';

interface MeiliIndex {
  search<T>(query: string, options?: Record<string, unknown>): Promise<{ hits: T[] }>;
  addDocuments(documents: Record<string, unknown>[]): Promise<unknown>;
  deleteDocument(id: string): Promise<unknown>;
}

interface MeiliClient {
  index(name: string): MeiliIndex;
}

// meilisearch 的 package exports 与 CommonJS/Node 解析不兼容，这里按需 require。
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { MeiliSearch } = require('meilisearch') as {
  MeiliSearch: new (options: { host: string; apiKey: string }) => MeiliClient;
};

/** Meilisearch 可降级：不可用时返回 null，由调用方回退数据库查询。 */
@Injectable()
export class MeiliService {
  private readonly logger = new Logger('MeiliService');
  private client?: MeiliClient;

  private getClient(): MeiliClient {
    if (!this.client) {
      this.client = new MeiliSearch({
        host: process.env.MEILI_HOST ?? 'http://localhost:7700',
        apiKey: process.env.MEILI_MASTER_KEY ?? '',
      });
    }
    return this.client;
  }

  async search<T = Record<string, unknown>>(
    index: string,
    query: string,
    options?: Record<string, unknown>,
  ): Promise<T[] | null> {
    try {
      const result = await this.getClient().index(index).search<T>(query, options);
      return result.hits;
    } catch (error) {
      this.logger.warn(`search fallback: ${(error as Error).message}`);
      return null;
    }
  }

  async indexDocuments(index: string, documents: Record<string, unknown>[]): Promise<void> {
    try {
      await this.getClient().index(index).addDocuments(documents);
    } catch (error) {
      this.logger.warn(`index skipped: ${(error as Error).message}`);
    }
  }

  async deleteDocument(index: string, id: string): Promise<void> {
    try {
      await this.getClient().index(index).deleteDocument(id);
    } catch (error) {
      this.logger.warn(`delete skipped: ${(error as Error).message}`);
    }
  }
}
