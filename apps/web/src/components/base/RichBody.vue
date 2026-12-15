<script setup lang="ts">
import { computed } from 'vue';

interface Block {
  type?: string;
  text?: string;
  items?: string[];
  level?: number;
  url?: string;
  src?: string;
  alt?: string;
  caption?: string;
}

const props = defineProps<{ body: unknown }>();

const blocks = computed<Block[]>(() => {
  const value = props.body;
  if (!value) return [];
  if (typeof value === 'string') return [{ type: 'paragraph', text: value }];
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === 'string' ? { type: 'paragraph', text: item } : (item as Block)));
  }
  if (typeof value === 'object') {
    const record = value as { blocks?: unknown; text?: unknown };
    if (Array.isArray(record.blocks)) return record.blocks as Block[];
    if (typeof record.text === 'string') return [{ type: 'paragraph', text: record.text }];
  }
  return [];
});
</script>

<template>
  <div class="prose">
    <template v-for="(block, index) in blocks" :key="index">
      <h2 v-if="block.type === 'heading' && (block.level ?? 2) <= 2" class="serif">{{ block.text }}</h2>
      <h3 v-else-if="block.type === 'heading'" class="serif">{{ block.text }}</h3>
      <ul v-else-if="block.type === 'list'">
        <li v-for="(item, i) in block.items ?? []" :key="i">{{ item }}</li>
      </ul>
      <blockquote v-else-if="block.type === 'quote'">{{ block.text }}</blockquote>
      <figure v-else-if="block.type === 'image'">
        <img :src="block.url ?? block.src ?? ''" :alt="block.alt ?? block.caption ?? ''" loading="lazy" />
        <figcaption v-if="block.caption" class="muted" style="font-size: 12px; margin-top: 6px">{{ block.caption }}</figcaption>
      </figure>
      <hr v-else-if="block.type === 'divider'" />
      <p v-else style="white-space: pre-wrap">{{ block.text }}</p>
    </template>
  </div>
</template>

<style scoped>
figure {
  margin: 1.4em 0;
}

hr {
  border: 0;
  border-top: 1px solid var(--line);
  margin: 2em 0;
}
</style>
