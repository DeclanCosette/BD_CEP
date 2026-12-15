<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ text: string; offsets: number[][] }>();

interface Segment {
  text: string;
  mark: boolean;
}

const segments = computed<Segment[]>(() => {
  const text = props.text ?? '';
  if (!text || !props.offsets?.length) return [{ text, mark: false }];
  const marks: number[][] = [];
  let last = 0;
  for (const range of props.offsets) {
    if (!Array.isArray(range) || range.length !== 2) continue;
    const start = Math.max(last, Number(range[0]));
    const end = Math.min(text.length, Number(range[1]));
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    marks.push([start, end]);
    last = end;
  }
  if (marks.length === 0) return [{ text, mark: false }];

  const out: Segment[] = [];
  let cursor = 0;
  for (const [start, end] of marks) {
    if (start > cursor) out.push({ text: text.slice(cursor, start), mark: false });
    out.push({ text: text.slice(start, end), mark: true });
    cursor = end;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor), mark: false });
  return out;
});
</script>

<template>
  <template v-for="(segment, index) in segments" :key="index">
    <mark v-if="segment.mark" class="hl">{{ segment.text }}</mark>
    <template v-else>{{ segment.text }}</template>
  </template>
</template>

<style scoped>
.hl {
  background: var(--accent-soft);
  color: var(--accent-d);
  border-radius: 0;
  padding: 0;
}
</style>
