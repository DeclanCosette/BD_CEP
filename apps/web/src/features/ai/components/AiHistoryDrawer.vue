<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { relativeTime } from '@/lib/date';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import type { AiConversationSummary } from '../api';

const props = defineProps<{
  open: boolean;
  items: AiConversationSummary[];
  loading?: boolean;
  error?: boolean;
  activeId?: string | null;
  hasMore?: boolean;
  loadingMore?: boolean;
}>();

const emit = defineEmits<{
  close: [];
  select: [id: string];
  remove: [id: string];
  loadMore: [];
  retry: [];
  create: [];
}>();

const confirmId = ref<string | null>(null);
const drawer = ref<HTMLElement | null>(null);

function onScroll() {
  const el = drawer.value;
  if (!el) return;
  if (el.scrollHeight - el.scrollTop - el.clientHeight < 40 && props.hasMore && !props.loadingMore) {
    emit('loadMore');
  }
}

function askRemove(id: string) {
  confirmId.value = id;
}

function confirmRemove() {
  if (!confirmId.value) return;
  emit('remove', confirmId.value);
  confirmId.value = null;
}

onMounted(() => {
  /* 抽屉首次打开前不加载 */
});
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="ai-drawer-mask" @click.self="emit('close')">
      <aside ref="drawer" class="ai-drawer" aria-label="历史会话" @scroll.passive="onScroll">
        <header class="ai-drawer__head">
          <h2 class="ai-drawer__title">历史会话</h2>
          <div class="ai-drawer__actions">
            <BaseButton size="sm" variant="ghost" @click="emit('create')">新对话</BaseButton>
            <button type="button" class="ai-drawer__close" aria-label="关闭" @click="emit('close')">
              <BaseIcon name="close" :size="16" />
            </button>
          </div>
        </header>

        <div v-if="loading" class="ai-drawer__skeleton">
          <BaseSkeleton height="42px" :count="3" rounded="10px" />
        </div>

        <div v-else-if="error" class="ai-drawer__state">
          <p>历史会话暂时没有加载出来。</p>
          <BaseButton size="sm" variant="ghost" @click="emit('retry')">重试</BaseButton>
        </div>

        <BaseEmpty
          v-else-if="items.length === 0"
          title="还没有历史会话"
          desc="问出第一个问题后，会话会出现在这里。"
          icon="message"
        />

        <ul v-else class="ai-drawer__list">
          <li
            v-for="item in items"
            :key="item.id"
            class="ai-drawer__row"
            :class="{ 'is-active': item.id === activeId }"
          >
            <button type="button" class="ai-drawer__link" @click="emit('select', item.id)">
              <span class="ai-drawer__name">{{ item.title }}</span>
              <span class="ai-drawer__meta">
                {{ item.messageCount }} 条 · {{ relativeTime(item.lastMessageAt ?? item.createdAt) }}
              </span>
            </button>
            <button
              type="button"
              class="ai-drawer__remove"
              aria-label="删除会话"
              @click="askRemove(item.id)"
            >
              <BaseIcon name="trash" :size="14" />
            </button>
          </li>
        </ul>

        <div v-if="hasMore" class="ai-drawer__more">
          <BaseButton size="sm" variant="ghost" :loading="loadingMore" @click="emit('loadMore')">
            加载更多
          </BaseButton>
        </div>

        <div v-if="confirmId" class="ai-drawer__confirm" role="alertdialog" aria-label="确认删除">
          <p>删除后不可恢复，确定删除这个会话吗？</p>
          <div class="ai-drawer__confirm-actions">
            <BaseButton size="sm" variant="ghost" @click="confirmId = null">取消</BaseButton>
            <BaseButton size="sm" variant="danger" @click="confirmRemove">删除</BaseButton>
          </div>
        </div>
      </aside>
    </div>
  </Teleport>
</template>

<style scoped>
.ai-drawer-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgb(43 37 32 / 32%);
  display: flex;
  justify-content: flex-end;
}

.ai-drawer {
  width: 320px;
  max-width: 88vw;
  height: 100%;
  overflow-y: auto;
  background: var(--card);
  box-shadow: var(--sh-2);
  display: flex;
  flex-direction: column;
}

.ai-drawer__head {
  position: sticky;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-soft);
  background: var(--card);
}

.ai-drawer__title {
  font-size: 14px;
  font-weight: 500;
}

.ai-drawer__actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.ai-drawer__close {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  color: var(--ink-3);
}

.ai-drawer__close:hover {
  background: var(--sand);
  color: var(--ink);
}

.ai-drawer__skeleton {
  padding: 14px 16px;
}

.ai-drawer__state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 28px 16px;
  font-size: 12.5px;
  color: var(--ink-2);
}

.ai-drawer__list {
  list-style: none;
  margin: 0;
  padding: 6px;
}

.ai-drawer__row {
  display: flex;
  align-items: stretch;
  gap: 2px;
  border-radius: 10px;
}

.ai-drawer__row:hover {
  background: var(--bg);
}

.ai-drawer__row.is-active {
  background: var(--accent-soft, #f7ece6);
}

.ai-drawer__link {
  flex: 1 1 auto;
  min-width: 0;
  padding: 9px 10px;
  text-align: left;
}

.ai-drawer__name {
  display: block;
  font-size: 13px;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ai-drawer__meta {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: var(--ink-3);
}

.ai-drawer__remove {
  flex: 0 0 auto;
  width: 34px;
  border-radius: 8px;
  color: var(--ink-3);
  opacity: 0;
  transition: opacity 0.16s ease, color 0.16s ease;
}

.ai-drawer__row:hover .ai-drawer__remove,
.ai-drawer__remove:focus-visible {
  opacity: 1;
}

.ai-drawer__remove:hover {
  color: var(--bad-text, #b4463b);
}

.ai-drawer__more {
  display: flex;
  justify-content: center;
  padding: 4px 0 12px;
}

.ai-drawer__confirm {
  margin: auto 12px 16px;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--sand);
  font-size: 12.5px;
  color: var(--ink-2);
}

.ai-drawer__confirm-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}

@media (max-width: 700px) {
  .ai-drawer {
    width: 100%;
    max-width: none;
  }

  .ai-drawer__remove {
    opacity: 1;
  }
}
</style>
