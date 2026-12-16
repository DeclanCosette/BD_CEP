import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api, loginAs, uniqueText } from '../helpers/api';
import { createPrisma, resolveDatabaseUrl } from '../helpers/db';

interface LiveSummary {
  id: string;
  kind: string;
  status: string;
  title: string;
  playable: boolean;
  playbackStatus: string;
  endAt: string | null;
  [key: string]: unknown;
}

interface PlaybackTicket {
  ticketId: string;
  playbackUrl: string;
  expiresInSeconds: number;
}

interface LiveEndResponse {
  id: string;
  kind: string;
  status: string;
  endedAt: string;
  playable: boolean;
  playbackStatus: string;
}

const databaseUrl = resolveDatabaseUrl();
const prisma = databaseUrl ? createPrisma(databaseUrl) : null;
const createdIds: string[] = [];

let adminToken = '';
let reviewerToken = '';
let employeeToken = '';

beforeAll(async () => {
  [adminToken, reviewerToken, employeeToken] = await Promise.all([
    loginAs('admin'),
    loginAs('reviewer'),
    loginAs('employee'),
  ]);
});

afterAll(async () => {
  if (!prisma) return;
  for (const id of createdIds) {
    await prisma.videoReservation.deleteMany({ where: { videoId: id } });
    await prisma.outbox.deleteMany({ where: { payload: { path: ['videoId'], equals: id } } });
    await prisma.auditLog.deleteMany({ where: { targetType: 'video', targetId: id } });
    await prisma.video.deleteMany({ where: { id } });
  }
  await prisma.$disconnect();
});

describe.skipIf(!databaseUrl || !prisma)('videos 直播观看与结束（接口）', () => {
  it('发布直播、开播后签发 FLV 票据，reviewer 可结束并转回放', async () => {
    const now = Date.now();
    const create = await api<LiveSummary>('POST', '/videos', {
      token: adminToken,
      body: {
        kind: 'live',
        title: uniqueText('直播测试'),
        description: '自动化测试',
        startAt: new Date(now + 15 * 60 * 1000).toISOString(),
        endAt: new Date(now + 60 * 60 * 1000).toISOString(),
        streamUrl: 'https://example.com/live/automation.flv',
      },
    });
    expect(create.status, JSON.stringify(create.data)).toBe(201);
    expect(create.data.kind).toBe('live');
    const id = create.data.id;
    createdIds.push(id);

    const publish = await api<LiveSummary>('POST', `/videos/${id}/publish`, {
      token: adminToken,
      body: { publishedAt: null },
    });
    expect(publish.status, JSON.stringify(publish.data)).toBe(200);
    expect(publish.data.status, JSON.stringify(publish.data)).toBe('scheduled');

    const beforeStart = await api('POST', `/videos/${id}/playback-ticket`, {
      token: employeeToken,
      body: { quality: 'auto' },
    });
    expect(beforeStart.status, JSON.stringify(beforeStart.data)).toBe(409);
    expect((beforeStart.data as { details?: { reason?: string } }).details?.reason).toBe(
      'live_not_started',
    );

    const beforeDetail = await api<LiveSummary>('GET', `/videos/${id}`, { token: employeeToken });
    expect(beforeDetail.status, JSON.stringify(beforeDetail.data)).toBe(200);
    expect(beforeDetail.data.endAt).toBeTruthy();
    expect(beforeDetail.data).not.toHaveProperty('streamUrl');
    expect(beforeDetail.data.playable).toBe(false);

    // 将直播直接推进到进行中，避免等待 30 秒扫描任务。
    await prisma!.video.update({
      where: { id },
      data: { status: 'live', startAt: new Date(Date.now() - 60 * 1000), publishedAt: new Date() },
    });

    const liveDetail = await api<LiveSummary>('GET', `/videos/${id}`, { token: employeeToken });
    expect(liveDetail.status, JSON.stringify(liveDetail.data)).toBe(200);
    expect(liveDetail.data.status, JSON.stringify(liveDetail.data)).toBe('live');
    expect(liveDetail.data.playable, JSON.stringify(liveDetail.data)).toBe(true);

    const ticket = await api<PlaybackTicket>('POST', `/videos/${id}/playback-ticket`, {
      token: employeeToken,
      body: { quality: 'auto' },
    });
    expect(ticket.status, JSON.stringify(ticket.data)).toBe(200);
    expect(ticket.data.playbackUrl).toMatch(/^https:\/\/example\.com\/live\/automation\.flv\?/);
    expect(ticket.data.expiresInSeconds).toBeLessThanOrEqual(6 * 60 * 60);

    const employeeEnd = await api('POST', `/videos/${id}/live/end`, {
      token: employeeToken,
      body: {},
    });
    expect(employeeEnd.status, JSON.stringify(employeeEnd.data)).toBe(403);
    expect((employeeEnd.data as { code?: string }).code).toBe('FORBIDDEN_ROLE');

    const reviewerEnd = await api<LiveEndResponse>('POST', `/videos/${id}/live/end`, {
      token: reviewerToken,
      body: { playbackUrl: 'https://example.com/replay/automation.mp4' },
    });
    expect(reviewerEnd.status, JSON.stringify(reviewerEnd.data)).toBe(200);
    expect(reviewerEnd.data.kind).toBe('replay');
    expect(reviewerEnd.data.status).toBe('ended');
    expect(reviewerEnd.data.playable).toBe(true);

    const replayDetail = await api<LiveSummary>('GET', `/videos/${id}`, { token: employeeToken });
    expect(replayDetail.status, JSON.stringify(replayDetail.data)).toBe(200);
    expect(replayDetail.data.kind, JSON.stringify(replayDetail.data)).toBe('replay');
    expect(replayDetail.data.playable, JSON.stringify(replayDetail.data)).toBe(true);

    const replayTicket = await api<PlaybackTicket>('POST', `/videos/${id}/playback-ticket`, {
      token: employeeToken,
      body: { quality: 'auto' },
    });
    expect(replayTicket.status, JSON.stringify(replayTicket.data)).toBe(200);
    expect(replayTicket.data.playbackUrl).toContain('https://example.com/replay/automation.mp4?');

    const liveList = await api<{ items: LiveSummary[] }>('GET', '/videos?kind=live&limit=100', {
      token: employeeToken,
    });
    expect(liveList.status, JSON.stringify(liveList.data)).toBe(200);
    expect(liveList.data.items.some((item) => item.id === id)).toBe(false);
  });
});
