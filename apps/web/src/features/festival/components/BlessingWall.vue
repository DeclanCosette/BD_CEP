<script setup lang="ts">
import { computed, ref } from 'vue';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import { relativeTime } from '@/lib/date';
import type { FestivalBlessing } from '../types';

const props = withDefaults(
  defineProps<{
    items: FestivalBlessing[];
    total: number;
    readOnly: boolean;
    canCreate: boolean;
    submitting?: boolean;
    loading?: boolean;
    hasMore?: boolean;
    loadingMore?: boolean;
    currentUserId?: string | null;
    currentUserName?: string | null;
  }>(),
  {
    submitting: false,
    loading: false,
    hasMore: false,
    loadingMore: false,
    currentUserId: null,
    currentUserName: null,
  },
);

const emit = defineEmits<{
  submit: [text: string];
  remove: [id: string];
  more: [];
}>();

const text = ref('');
const MAX = 120;

const trimmed = computed(() => text.value.trim());
const tooLong = computed(() => trimmed.value.length > MAX);
const canSubmit = computed(
  () => props.canCreate && !props.readOnly && !props.submitting && trimmed.value.length > 0 && !tooLong.value,
);

function submit() {
  if (!canSubmit.value) return;
  emit('submit', trimmed.value);
}

function reset() {
  text.value = '';
}

defineExpose({ reset });

function canDelete(item: FestivalBlessing): boolean {
  return item.canDelete || (!!props.currentUserId && item.author.id === props.currentUserId);
}
</script>

<template>
  <section class="bless-wall">
    <header class="bless-wall__head">
      <h3 class="section__title">祝福墙</h3>
      <span class="bless-wall__count">{{ total }} 条祝福</span>
    </header>

    <div v-if="readOnly" class="bless-readonly">
      <BaseIcon name="lock" :size="14" />
      <span>祝福墙暂时只读，仍可查看大家的祝福。</span>
    </div>

    <form v-else-if="canCreate" class="bless-composer" @submit.prevent="submit">
      <BaseTextarea
        v-model="text"
        :rows="2"
        :maxlength="MAX"
        placeholder="写一句给同事的话，会出现在祝福墙上…"
        :error="tooLong ? `最多 ${MAX} 字` : undefined"
        :hint="currentUserName ? `以 ${currentUserName} 的身份发布` : '实名发布'"
      />
      <div class="bless-composer__foot">
        <BaseButton type="submit" variant="primary" :loading="submitting" :disabled="!canSubmit">
          发布祝福
        </BaseButton>
      </div>
    </form>

    <div v-if="loading" class="bless-list">
      <div v-for="i in 3" :key="i" class="bless bless--skeleton">
        <span class="skeleton bless__avatar" />
        <div class="bless__body">
          <span class="skeleton" style="width: 120px; height: 12px" />
          <span class="skeleton" style="width: 100%; height: 14px; margin-top: 10px" />
          <span class="skeleton" style="width: 64%; height: 14px; margin-top: 6px" />
        </div>
      </div>
    </div>

    <div v-else-if="items.length === 0" class="empty">
      <span class="empty__icon"><BaseIcon name="message" :size="20" /></span>
      <p class="empty__title">还没有祝福，来写第一条</p>
      <p class="empty__desc">一句问候，也许就是同事今天最暖的一刻。</p>
    </div>

    <ul v-else class="bless-list" aria-live="polite">
      <li v-for="item in items" :key="item.id" class="bless">
        <BaseAvatar :name="item.author.displayName" :src="item.author.avatarUrl" size="md" />
        <div class="bless__body">
          <div class="bless__meta">
            <span class="bless__name">{{ item.author.displayName }}</span>
            <span class="bless__time">{{ relativeTime(item.createdAt) }}</span>
            <button
              v-if="canDelete(item)"
              type="button"
              class="bless__delete"
              aria-label="删除这条祝福"
              @click="emit('remove', item.id)"
            >
              <BaseIcon name="trash" :size="13" />
            </button>
          </div>
          <p class="bless__text">{{ item.text }}</p>
        </div>
      </li>
    </ul>

    <div v-if="hasMore" class="bless-more">
      <BaseButton variant="ghost" size="sm" :loading="loadingMore" @click="emit('more')">
        加载更多祝福
      </BaseButton>
    </div>
  </section>
</template>

<style scoped>
.bless-wall {
  padding: 24px 26px;
  background: var(--card);
  border: 1px solid var(--line-soft);
  border-radius: var(--r);
  box-shadow: var(--sh-1);
}

.bless-wall__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.bless-wall__count {
  font-size: 12.5px;
  color: var(--ink-3);
}

.bless-readonly {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 18px;
  padding: 10px 13px;
  border-radius: 10px;
  background: var(--sand);
  color: var(--ink-2);
  font-size: 12.5px;
}

.bless-composer {
  margin-bottom: 20px;
}

.bless-composer :deep(.textarea) {
  background: #fffdfa;
  border-radius: 10px;
}

.bless-composer :deep(.textarea:focus) {
  border-color: #d9b49e;
  box-shadow: 0 0 0 3px rgba(196, 107, 69, 0.1);
}

.bless-composer__foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 10px;
}

.bless-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.bless {
  display: flex;
  gap: 12px;
  padding: 15px 2px;
  border-bottom: 1px solid var(--line-soft);
}

.bless:last-child {
  border-bottom: 0;
}

.bless__avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  flex: 0 0 auto;
}

.bless__body {
  flex: 1;
  min-width: 0;
}

.bless__meta {
  display: flex;
  align-items: center;
  gap: 9px;
}

.bless__name {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
}

.bless__time {
  font-size: 11px;
  color: var(--ink-3);
}

.bless__delete {
  margin-left: auto;
  width: 26px;
  height: 26px;
  border-radius: 7px;
  display: grid;
  place-items: center;
  color: var(--ink-3);
}

.bless__delete:hover {
  background: #fbeae4;
  color: var(--bad-text);
}

.bless__text {
  margin-top: 5px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-2);
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}

.bless-more {
  display: flex;
  justify-content: center;
  margin-top: 14px;
}

@media (max-width: 700px) {
  .bless-wall {
    padding: 20px 18px;
  }

  .bless-composer__foot :deep(.btn) {
    width: 100%;
    min-height: 44px;
  }
}
</style>
