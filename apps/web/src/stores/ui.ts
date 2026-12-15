import { defineStore } from 'pinia';
import { ref } from 'vue';

export type ToastTone = 'default' | 'ok' | 'warn' | 'bad';

export interface ToastItem {
  id: number;
  text: string;
  tone: ToastTone;
}

let seq = 0;

export const useUiStore = defineStore('ui', () => {
  const toasts = ref<ToastItem[]>([]);
  const drawerOpen = ref(false);
  const searchOpen = ref(false);

  function toast(text: string, tone: ToastTone = 'default', duration = 2400): number {
    const id = ++seq;
    toasts.value.push({ id, text, tone });
    window.setTimeout(() => dismiss(id), duration);
    return id;
  }

  function dismiss(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  function openDrawer() {
    drawerOpen.value = true;
  }

  function closeDrawer() {
    drawerOpen.value = false;
  }

  function toggleSearch(force?: boolean) {
    searchOpen.value = force ?? !searchOpen.value;
  }

  return { toasts, drawerOpen, searchOpen, toast, dismiss, openDrawer, closeDrawer, toggleSearch };
});
