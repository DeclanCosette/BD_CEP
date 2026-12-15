<script setup lang="ts">
import type { HomeFeedItem } from '@bd/shared';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import { relativeTime } from '@/lib/date';

defineProps<{ items: HomeFeedItem[]; serverTime: string }>();

function href(item: HomeFeedItem): string {
  return item.type === 'news' ? `/news/${item.id}` : `/forum/${item.id}`;
}
</script>

<template>
  <div class="feed card">
    <BaseEmpty
      v-if="!items.length"
      title="今天还没有新动态"
      desc="等第一篇文章发布，这里就会热闹起来。"
      icon="news"
    />
    <router-link v-for="item in items" :key="`${item.type}-${item.id}`" class="feed-item" :to="href(item)">
      <span class="feed-type" :class="item.type === 'forum' ? 'feed-type--forum' : ''">
        {{ item.type === 'forum' ? '帖子' : '新闻' }}
      </span>
      <span class="feed-body">
        <strong class="clamp-2">{{ item.title }}</strong>
        <em v-if="item.excerpt">{{ item.excerpt }}</em>
        <span class="feed-meta">
          {{ item.category || (item.type === 'forum' ? '员工论坛' : '公司新闻') }}
          · {{ item.author.name }}
          · {{ relativeTime(item.publishedAt) }}
        </span>
      </span>
      <BaseIcon class="feed-arrow" name="chevronRight" :size="15" />
    </router-link>
  </div>
</template>

<style scoped>
.feed {
  overflow: hidden;
}

.feed-item {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--line-soft);
  transition: background 0.15s;
}

.feed-item:last-child {
  border-bottom: none;
}

.feed-item:hover {
  background: #fffcf8;
}

.feed-type {
  font-size: 10.5px;
  padding: 2px 7px;
  border-radius: 5px;
  background: var(--sand);
  color: var(--ink-2);
  flex: 0 0 auto;
  margin-top: 2px;
}

.feed-type--forum {
  background: var(--olive-soft);
  color: #4f6247;
}

.feed-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.feed-body strong {
  font-size: 13.5px;
  font-weight: 500;
  line-height: 1.5;
}

.feed-body em {
  font-style: normal;
  font-size: 12.5px;
  color: var(--ink-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.feed-meta {
  font-size: 11px;
  color: var(--ink-3);
  margin-top: 2px;
}

.feed-arrow {
  color: var(--line);
  margin-top: 4px;
  flex: 0 0 auto;
}

.feed-item:hover .feed-arrow {
  color: var(--accent);
}
</style>
