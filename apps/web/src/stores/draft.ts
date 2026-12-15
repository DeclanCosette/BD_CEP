import { defineStore } from 'pinia';
import { ref } from 'vue';

export interface Draft<T = unknown> {
  key: string;
  value: T;
  savedAt: number;
}

const PREFIX = 'bd.draft.';

function read<T>(key: string): Draft<T> | null {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as Draft<T>) : null;
  } catch {
    return null;
  }
}

/** 论坛/问答/文档等编辑器的本地草稿，避免误关页面丢内容。 */
export const useDraftStore = defineStore('draft', () => {
  const versions = ref<Record<string, number>>({});

  function save<T>(key: string, value: T): void {
    const draft: Draft<T> = { key, value, savedAt: Date.now() };
    localStorage.setItem(PREFIX + key, JSON.stringify(draft));
    versions.value[key] = draft.savedAt;
  }

  function load<T>(key: string): Draft<T> | null {
    return read<T>(key);
  }

  function remove(key: string): void {
    localStorage.removeItem(PREFIX + key);
    delete versions.value[key];
  }

  function list(): Draft[] {
    const items: Draft[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const rawKey = localStorage.key(i);
      if (!rawKey?.startsWith(PREFIX)) continue;
      const draft = read(rawKey.slice(PREFIX.length));
      if (draft) items.push(draft);
    }
    return items.sort((a, b) => b.savedAt - a.savedAt);
  }

  return { versions, save, load, remove, list };
});
