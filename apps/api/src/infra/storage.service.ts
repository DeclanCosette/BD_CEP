import { Injectable } from '@nestjs/common';
import { S3Client, DeleteObjectCommand, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { DomainError } from '../common/errors';

export interface PresignResult {
  uploadUrl: string;
  key: string;
  expiresIn: number;
}

@Injectable()
export class StorageService {
  private client?: S3Client;

  private getClient(): S3Client {
    if (!this.client) {
      this.client = new S3Client({
        region: process.env.S3_REGION ?? 'us-east-1',
        endpoint: process.env.S3_ENDPOINT,
        forcePathStyle: (process.env.S3_FORCE_PATH_STYLE ?? 'true') === 'true',
        // 新版 AWS SDK 默认给 PutObject 预签名 URL 附加空 body 的 CRC32 校验参数，
        // 浏览器直传真实文件时会被 MinIO 判为 checksum mismatch；预签名 PUT 不需要该参数。
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY ?? '',
          secretAccessKey: process.env.S3_SECRET_KEY ?? '',
        },
      });
    }
    return this.client;
  }

  private bucket(): string {
    const bucket = process.env.S3_BUCKET;
    if (!bucket) {
      throw new DomainError('UPSTREAM_UNAVAILABLE', '文件服务未配置', undefined, 503);
    }
    return bucket;
  }

  async presignPut(key: string, contentType: string, expiresIn = 600): Promise<PresignResult> {
    const command = new PutObjectCommand({
      Bucket: this.bucket(),
      Key: key,
      ContentType: contentType,
    });
    const uploadUrl = await getSignedUrl(this.getClient(), command, { expiresIn });
    return { uploadUrl, key, expiresIn };
  }

  async presignGet(key: string, expiresIn = 600): Promise<string> {
    const command = new GetObjectCommand({ Bucket: this.bucket(), Key: key });
    return getSignedUrl(this.getClient(), command, { expiresIn });
  }

  async remove(key: string): Promise<void> {
    try {
      await this.getClient().send(new DeleteObjectCommand({ Bucket: this.bucket(), Key: key }));
    } catch {
      /* 清理失败不回滚业务 */
    }
  }

  publicUrl(key: string): string {
    const base = process.env.S3_PUBLIC_BASE;
    return base ? `${base.replace(/\/$/, '')}/${key}` : `/media/${key}`;
  }
}
