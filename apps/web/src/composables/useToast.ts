import { useUiStore, type ToastTone } from '@/stores/ui';

export function useToast() {
  const ui = useUiStore();
  return {
    toast: (text: string, tone: ToastTone = 'default') => ui.toast(text, tone),
    success: (text: string) => ui.toast(text, 'ok'),
    warn: (text: string) => ui.toast(text, 'warn'),
    error: (text: string) => ui.toast(text, 'bad'),
    dismiss: ui.dismiss,
  };
}
