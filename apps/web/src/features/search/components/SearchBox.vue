<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { fetchSuggest } from '../api';
import type { SuggestItem } from '../types';
import { TYPE_LABELS } from '../types';

const props = withDefaults(
  defineProps<{ modelValue: string; autofocus?: boolean; placeholder?: string }>(),
  { autofocus: false, placeholder: '搜索新闻、帖子、知识、问答…' },
);

const emit = defineEmits<{ 'update:modelValue': [value: string]; submit: [value: string] }>();

const root = ref<HTMLElement | null>(null);
const input = ref<HTMLInputElement | null>(null);
const draft = ref(props.modelValue);
const items = ref<SuggestItem[]>([]);
const open = ref(false);
const loading = ref(false);
const active = ref(-1);
const composing = ref(false);

let timer: number | undefined;
let controller: AbortController | null = null;
let syncing = false;

watch(
  () => props.modelValue,
  (value) => {
    if (value === draft.value) return;
    syncing = true;
    draft.value = value;
  },
);

watch(draft, (value) => {
  if (syncing) {
    syncing = false;
    return;
  }
  emit('update:modelValue', value);
  if (composing.value) return;
  window.clearTimeout(timer);
  const text = value.trim();
  if (!text) {
    items.value = [];
    open.value = false;
    loading.value = false;
    return;
  }
  timer = window.setTimeout(() => void load(text), 250);
});

async function load(text: string): Promise<void> {
  controller?.abort();
  controller = new AbortController();
  loading.value = true;
  try {
    const res = await fetchSuggest(text, controller.signal);
    items.value = res.items.slice(0, 8);
    active.value = -1;
    open.value = items.value.length > 0;
  } catch {
    items.value = [];
    open.value = false;
  } finally {
    loading.value = false;
  }
}

function close(): void {
  open.value = false;
  active.value = -1;
}

function submit(): void {
  const text = draft.value.trim();
  if (!text) {
    input.value?.focus();
    return;
  }
  close();
  emit('submit', text);
}

function choose(item: SuggestItem): void {
  draft.value = item.text;
  close();
  emit('submit', item.text);
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    close();
    return;
  }
  if (event.key === 'ArrowDown') {
    if (!open.value || items.value.length === 0) return;
    event.preventDefault();
    active.value = (active.value + 1) % items.value.length;
    return;
  }
  if (event.key === 'ArrowUp') {
    if (!open.value || items.value.length === 0) return;
    event.preventDefault();
    active.value = active.value <= 0 ? items.value.length - 1 : active.value - 1;
    return;
  }
  if (event.key === 'Enter') {
    if (composing.value) return;
    event.preventDefault();
    if (open.value && active.value >= 0 && items.value[active.value]) choose(items.value[active.value]);
    else submit();
  }
}

function onDocumentClick(event: MouseEvent): void {
  if (!root.value?.contains(event.target as Node)) close();
}

const optionId = (index: number) => `search-suggest-${index}`;
const activeDescendant = computed(() =>
  open.value && active.value >= 0 ? optionId(active.value) : undefined,
);

onMounted(() => {
  document.addEventListener('click', onDocumentClick);
  if (props.autofocus) input.value?.focus();
});

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick);
  window.clearTimeout(timer);
  controller?.abort();
});
</script>

<template>
  <div ref="root" class="search-box">
    <form class="search-box__form" role="search" @submit.prevent="submit">
      <BaseIcon name="search" :size="18" class="search-box__icon" />
      <input
        ref="input"
        v-model="draft"
        class="search-box__input"
        type="search"
        :placeholder="placeholder"
        aria-label="全站搜索"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="open"
        aria-controls="search-suggest-list"
        :aria-activedescendant="activeDescendant"
        autocomplete="off"
        @keydown="onKeydown"
        @compositionstart="composing = true"
        @compositionend="composing = false"
        @focus="open = items.length > 0"
      />
      <span v-if="loading" class="search-box__spin" aria-hidden="true" />
      <button class="btn btn--primary search-box__submit" type="submit">搜索</button>
    </form>

    <ul
      v-if="open"
      id="search-suggest-list"
      class="search-box__panel"
      role="listbox"
      aria-label="搜索建议"
    >
      <li
        v-for="(item, index) in items"
        :id="optionId(index)"
        :key="`${item.kind}-${item.text}-${index}`"
        class="search-box__option"
        :class="{ 'is-active': index === active }"
        role="option"
        :aria-selected="index === active"
        @mouseenter="active = index"
        @mousedown.prevent="choose(item)"
      >
        <BaseIcon :name="item.kind === 'hot' ? 'sparkles' : 'search'" :size="15" />
        <span class="search-box__option-text">{{ item.text }}</span>
        <span v-if="item.kind === 'hot'" class="search-box__tag">热门</span>
        <span v-else-if="item.type" class="search-box__tag">
          {{ TYPE_LABELS[item.type as keyof typeof TYPE_LABELS] ?? '' }}
        </span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.search-box {
  position: relative;
  width: 100%;
  max-width: 900px;
}

.search-box__form {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 52px;
  padding: 0 8px 0 16px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: var(--sh-1);
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.search-box__form:focus-within {
  border-color: #d9b49e;
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 12%, transparent);
}

.search-box__icon {
  color: var(--ink-3);
  flex: 0 0 auto;
}

.search-box__input {
  flex: 1;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: none;
  background: transparent;
  font-size: 15.5px;
  color: var(--ink);
}

.search-box__input::placeholder {
  color: var(--ink-3);
}

.search-box__submit {
  flex: 0 0 auto;
  height: 38px;
}

.search-box__spin {
  width: 14px;
  height: 14px;
  border: 2px solid var(--sand-3);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: search-spin 0.7s linear infinite;
}

@keyframes search-spin {
  to {
    transform: rotate(360deg);
  }
}

.search-box__panel {
  position: absolute;
  z-index: 30;
  top: calc(100% + 8px);
  left: 0;
  right: 0;
  margin: 0;
  padding: 6px;
  list-style: none;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: var(--sh-2);
  max-height: 60vh;
  overflow-y: auto;
}

.search-box__option {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding: 0 11px;
  border-radius: 9px;
  font-size: 13.5px;
  color: var(--ink-2);
  cursor: pointer;
}

.search-box__option.is-active {
  background: var(--accent-soft);
  color: var(--ink);
}

.search-box__option-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-box__tag {
  font-size: 12px;
  color: var(--ink-3);
}

@media (max-width: 700px) {
  .search-box__form {
    height: 46px;
    padding-left: 12px;
  }

  .search-box__submit {
    height: 34px;
    padding: 0 13px;
  }
}
</style>
