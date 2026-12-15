<script setup lang="ts">
import { useUiStore } from '@/stores/ui';

const ui = useUiStore();
</script>

<template>
  <Teleport to="body">
    <div class="toast-stack" aria-live="polite">
      <div
        v-for="item in ui.toasts"
        :key="item.id"
        class="toast"
        :class="item.tone !== 'default' ? `toast--${item.tone}` : ''"
        @click="ui.dismiss(item.id)"
      >
        {{ item.text }}
      </div>
    </div>
  </Teleport>
</template>
