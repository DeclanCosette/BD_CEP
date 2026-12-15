import { ref } from 'vue';

export function useModal(initial = false) {
  const open = ref(initial);
  return {
    open,
    show: () => (open.value = true),
    hide: () => (open.value = false),
    toggle: () => (open.value = !open.value),
  };
}
