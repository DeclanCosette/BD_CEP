import { computed } from 'vue';
import type { Permission } from '@bd/shared';
import { useSessionStore } from '@/stores/session';

export function usePermission() {
  const session = useSessionStore();
  return {
    can: (permission?: Permission | Permission[]) => session.can(permission),
    canAny: (list: Permission[]) => session.canAny(list),
    permissions: computed(() => session.permissions),
    isAdmin: computed(() => session.user?.role === 'admin'),
    isReviewer: computed(() => session.user?.role === 'reviewer' || session.user?.role === 'admin' || session.user?.role === 'ceo'),
    isCeo: computed(() => session.user?.role === 'ceo'),
  };
}
