import { Injectable, OnApplicationBootstrap, Optional } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

/** 为 multipart/form-data 注册原始 Buffer 解析（导入接口用）。 */
@Injectable()
export class NewsMultipartParser implements OnApplicationBootstrap {
  constructor(@Optional() private readonly adapterHost?: HttpAdapterHost) {}

  onApplicationBootstrap(): void {
    const app = this.adapterHost?.httpAdapter?.getInstance?.() as
      | { addContentTypeParser?: (type: string, opts: unknown, fn: unknown) => void }
      | undefined;
    if (!app?.addContentTypeParser) return;
    app.addContentTypeParser(
      'multipart/form-data',
      { parseAs: 'buffer', bodyLimit: 6 * 1024 * 1024 },
      (_req: unknown, body: Buffer, done: (err: Error | null, value?: Buffer) => void) => done(null, body),
    );
  }
}
