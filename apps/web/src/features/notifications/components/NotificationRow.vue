<script setup lang="ts">
import { computed } from 'vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { relativeTime } from '@/lib/date';
import { metaFor } from '../meta';
import type { NotificationItem } from '../types';

const props = defineProps<{ item: NotificationItem }>();
const emit = defineEmits<{ open: [item: NotificationItem]; remove: [item: NotificationItem] }>();

const meta = computed(() => metaFor(props.item.type));
const unread = computed(() => !props.item.readAt);
const time = computed(() => relativeTime(props.item.createdAt));

function onOpen() {
  emit('open', props.item);
}

function onRemove(event: MouseEvent) {
  event.stopPropagation();
  emit('remove', props.item);
}
</script>

<template>
  <li class="notif-row" :class="{ 'is-unread': unread }">
    <button class="notif-row__main" type="button" @click="onOpen">
      <span class="notif-row__icon" :class="`notif-row__icon--${meta.tone}`">
        <BaseIcon :name="meta.icon" :size="17" />
      </span>

      <span class="notif-row__body">
        <span class="notif-row__top">
          <span class="notif-row__pill" :class="`chip--${meta.tone}`">{{ meta.label }}</span>
          <span class="notif-row__time">{{ time }}</span>
        </span>
        <span class="notif-row__title">{{ item.title }}</span>
        <span v-if="item.body" class="notif-row__text clamp-2">{{ item.body }}</span>
      </span>

      <span v-if="unread" class="notif-row__dot" aria-label="未读" />
    </button>

    <button class="notif-row__remove" type="button" aria-label="删除通知" @click="onRemove">
      <BaseIcon name="trash" :size="15" />
    </button>
  </li>
</template>

<style scoped>
.notif-row {
  position: relative;
  display: flex;
  align-items: stretch;
  border-bottom: 1px solid var(--line-soft);
}

.notif-row:last-child {
  border-bottom: 0;
}

.notif-row.is-unread {
  background: var(--accent-soft);
}

.notif-row__main {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 13px;
  padding: 15px 44px 15px 16px;
  text-align: left;
  transition: background 0.16s ease;
}

.notif-row__main:hover {
  background: var(--sand);
}

.notif-row__icon {
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  border-radius: 11px;
  display: grid;
  place-items: center;
  background: var(--sand);
  color: var(--ink-2);
}

.notif-row__icon--accent {
  background: var(--accent-soft);
  color: var(--accent-d);
}

.notif-row__icon--olive {
  background: var(--olive-soft);
  color: var(--ok-text);
}

.notif-row__icon--gold {
  background: var(--gold-soft);
  color: var(--warn-text);
}

.notif-row__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.notif-row__top {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}

.notif-row__pill {
  display: inline-flex;
  align-items: center;
  height: 21px;
  padding: 0 8px;
  border-radius: 6px;
  background: var(--sand);
  color: var(--ink-2);
  font-size: 11px;
  white-space: nowrap;
}

.notif-row__time {
  font-size: 11px;
  color: var(--ink-3);
}

.notif-row__title {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.45;
  color: var(--ink);
  overflow-wrap: anywhere;
}

.is-unread .notif-row__title {
  font-weight: 600;
}

.notif-row__text {
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--ink-2);
  overflow-wrap: anywhere;
}

.notif-row__dot {
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  margin-top: 8px;
  border-radius: 50%;
  background: var(--accent);
}

.notif-row__remove {
  position: absolute;
  top: 12px;
  right: 12px;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  color: var(--ink-3);
  opacity: 0;
  transition: opacity 0.16s ease, background 0.16s ease, color 0.16s ease;
}

.notif-row:hover .notif-row__remove,
.notif-row__remove:focus-visible {
  opacity: 1;
}

.notif-row__remove:hover {
  background: var(--sand-2);
  color: var(--bad-text);
}

@media (max-width: 700px) {
  .notif-row__main {
    padding: 14px 40px 14px 14px;
    gap: 11px;
  }

  .notif-row__remove {
    opacity: 1;
  }
}
</style>
