import type { ResourceKind, ResourceRequestStatus, ResourceStatus } from './api';

export const KIND_LABELS: Record<ResourceKind, string> = {
  give: '赠送',
  borrow: '借用',
  swap: '交换',
};

export const KIND_OPTIONS: Array<{ value: 'all' | ResourceKind; label: string }> = [
  { value: 'all', label: '全部' },
  { value: 'give', label: '赠送' },
  { value: 'borrow', label: '借用' },
  { value: 'swap', label: '交换' },
];

export const STATUS_LABELS: Record<ResourceStatus, string> = {
  available: '可申请',
  reserved: '已预定',
  completed: '已完成',
  offline: '已下架',
};

export const STATUS_TONES: Record<ResourceStatus, 'olive' | 'gold' | 'default' | 'bad'> = {
  available: 'olive',
  reserved: 'gold',
  completed: 'default',
  offline: 'bad',
};

export const REQUEST_STATUS_LABELS: Record<ResourceRequestStatus, string> = {
  pending: '待确认',
  accepted: '已接受',
  rejected: '已拒绝',
  cancelled: '已取消',
};

export const REQUEST_STATUS_TONES: Record<ResourceRequestStatus, 'olive' | 'gold' | 'default' | 'bad'> = {
  pending: 'gold',
  accepted: 'olive',
  rejected: 'bad',
  cancelled: 'default',
};

export function kindLabel(kind: string): string {
  return KIND_LABELS[kind as ResourceKind] ?? kind;
}

export function statusLabel(status: string): string {
  return STATUS_LABELS[status as ResourceStatus] ?? status;
}

export function requestStatusLabel(status: string): string {
  return REQUEST_STATUS_LABELS[status as ResourceRequestStatus] ?? status;
}

/** BasePill 支持的语气：olive / accent / default。 */
export type PillTone = 'olive' | 'accent' | 'default';

export function statusPillTone(status: string): PillTone {
  switch (STATUS_TONES[status as ResourceStatus]) {
    case 'olive':
      return 'olive';
    case 'gold':
      return 'accent';
    default:
      return 'default';
  }
}

export function requestPillTone(status: string): PillTone {
  switch (REQUEST_STATUS_TONES[status as ResourceRequestStatus]) {
    case 'olive':
      return 'olive';
    case 'gold':
      return 'accent';
    default:
      return 'default';
  }
}
