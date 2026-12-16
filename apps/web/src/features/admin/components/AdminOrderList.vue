<script setup lang="ts">
import { computed } from 'vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import type { OrderItemDef } from '../constants';

const props = defineProps<{
  defs: OrderItemDef[];
  disabled?: boolean;
}>();

const model = defineModel<string[]>({ default: () => [] });

const defMap = computed(() => new Map(props.defs.map((def) => [def.key, def])));
const rows = computed(() => {
  const result: Array<{ key: string; index: number; def: OrderItemDef }> = [];
  model.value.forEach((key, index) => {
    const def = defMap.value.get(key);
    if (def) result.push({ key, index, def });
  });
  return result;
});
const rest = computed(() => props.defs.filter((def) => !model.value.includes(def.key)));

function move(index: number, dir: -1 | 1) {
  const next = index + dir;
  if (next < 0 || next >= model.value.length) return;
  const list = [...model.value];
  [list[index], list[next]] = [list[next], list[index]];
  model.value = list;
}

function remove(key: string) {
  model.value = model.value.filter((item) => item !== key);
}

function add(key: string) {
  model.value = [...model.value, key];
}
</script>

<template>
  <div class="ord-list">
    <div v-for="row in rows" :key="row.key" class="ord-row">
      <span class="ord-idx">{{ row.index + 1 }}</span>
      <span class="ord-ico"><BaseIcon :name="row.def.i" :size="15" /></span>
      <span class="ord-b">
        <b>{{ row.def.t }}</b>
        <i>{{ row.def.d }}</i>
      </span>
      <span class="ord-move">
        <button
          class="mini-btn"
          type="button"
          :disabled="disabled || row.index === 0"
          aria-label="上移"
          @click="move(row.index, -1)"
        >
          ↑
        </button>
        <button
          class="mini-btn"
          type="button"
          :disabled="disabled || row.index === rows.length - 1"
          aria-label="下移"
          @click="move(row.index, 1)"
        >
          ↓
        </button>
      </span>
      <button
        class="mini-btn danger"
        type="button"
        :disabled="disabled"
        @click="remove(row.key)"
      >
        移除
      </button>
    </div>

    <div v-if="rest.length" class="ord-off">
      <span>未启用</span>
      <button
        v-for="def in rest"
        :key="def.key"
        class="mini-btn add"
        type="button"
        :disabled="disabled"
        @click="add(def.key)"
      >
        + {{ def.t }}
      </button>
    </div>
  </div>
</template>

<style scoped src="../admin-ui.css"></style>
