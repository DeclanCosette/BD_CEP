import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import type { ApiUser, MeResponse, Permission, Role } from '@bd/shared';
import { api, setAccessToken } from '@/api/client';

type Status = 'unknown' | 'authenticated' | 'anonymous';

interface AuthPayload {
  accessToken: string;
  user: ApiUser;
}

interface SessionView {
  id: string;
  name: string;
  role: Role;
  status: 'active' | 'disabled';
  deptName: string | null;
  deptId: string | null;
  title: string | null;
  employeeNo: string | null;
  avatarUrl: string | null;
  hireDate: string | null;
  yearsOfService: number | null;
}

export const useSessionStore = defineStore('session', () => {
  const me = ref<MeResponse | null>(null);
  const status = ref<Status>('unknown');

  const isAuthenticated = computed(() => status.value === 'authenticated' && !!me.value);
  const permissions = computed<Permission[]>(() => me.value?.permissions ?? []);

  const user = computed<SessionView | null>(() => {
    const raw = me.value?.user;
    if (!raw) return null;
    return {
      id: raw.id,
      name: raw.name,
      role: raw.role,
      status: raw.status,
      deptName: raw.dept?.name ?? null,
      deptId: raw.dept?.id ?? null,
      title: raw.title ?? null,
      employeeNo: raw.employeeNo ?? null,
      avatarUrl: raw.avatarUrl ?? null,
      hireDate: raw.hireDate ?? null,
      yearsOfService: raw.yearsOfService ?? null,
    };
  });

  function setSession(payload: AuthPayload) {
    setAccessToken(payload.accessToken);
    me.value = {
      user: payload.user,
      permissions: [],
      permVersion: 1,
      session: { id: 'current', issuedAt: new Date().toISOString(), expiresAt: '' },
    };
    status.value = 'authenticated';
  }

  function clear() {
    setAccessToken(null);
    me.value = null;
    status.value = 'anonymous';
  }

  function can(permission?: Permission | Permission[]): boolean {
    if (!permission) return true;
    const list = Array.isArray(permission) ? permission : [permission];
    return list.every((p) => permissions.value.includes(p));
  }

  function canAny(list: Permission[]): boolean {
    return list.some((p) => permissions.value.includes(p));
  }

  async function fetchMe(): Promise<MeResponse | null> {
    try {
      const payload = await api<MeResponse>('/me');
      me.value = payload;
      status.value = 'authenticated';
      return payload;
    } catch {
      me.value = null;
      status.value = 'anonymous';
      return null;
    }
  }

  async function loginWithWecom(code: string, state?: string): Promise<void> {
    const redirectUri = `${window.location.origin}/login`;
    const payload = await api<AuthPayload>('/auth/wecom/exchange', {
      method: 'POST',
      body: { code, state, redirectUri },
      retryOn401: false,
    });
    setSession(payload);
    await fetchMe();
  }

  /** 仅本地开发可用；服务端需 ENABLE_DEV_LOGIN=true。 */
  async function loginDev(wecomUserId: string): Promise<void> {
    const payload = await api<AuthPayload>('/auth/dev-login', {
      method: 'POST',
      body: { wecomUserId },
      retryOn401: false,
    });
    setSession(payload);
    await fetchMe();
  }

  /** 本地开发账号密码登录（仅开发环境；生产走企微 OAuth）。 */
  async function loginPassword(username: string, password: string): Promise<void> {
    const payload = await api<AuthPayload>('/auth/dev-login', {
      method: 'POST',
      body: { username, password },
      retryOn401: false,
    });
    setSession(payload);
    await fetchMe();
  }

  async function logout(): Promise<void> {
    try {
      await api('/auth/logout', { method: 'POST', body: {}, retryOn401: false });
    } finally {
      clear();
    }
  }

  return {
    me,
    user,
    status,
    isAuthenticated,
    permissions,
    setSession,
    clear,
    can,
    canAny,
    fetchMe,
    loginWithWecom,
    loginDev,
    loginPassword,
    logout,
  };
});
