import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

/** 顶栏未读数：由 notifications 模块负责拉取/刷新（M1 恒为 0）。 */
export const useBadgeStore = defineStore('badge', () => {
  const unread = ref(0);
  const unreadLabel = computed(() => (unread.value > 99 ? '99+' : String(unread.value)));

  function setUnread(value: number) {
    unread.value = Math.max(0, value);
  }

  function clear() {
    unread.value = 0;
  }

  return { unread, unreadLabel, setUnread, clear };
});
