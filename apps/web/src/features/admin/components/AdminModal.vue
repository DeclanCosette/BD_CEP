<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue';
import BaseIcon from '@/components/base/BaseIcon.vue';

const props = withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    wide?: boolean;
    closeOnMask?: boolean;
    busy?: boolean;
  }>(),
  { wide: false, closeOnMask: true, busy: false },
);

const open = defineModel<boolean>('open', { default: false });

function close() {
  if (props.busy) return;
  open.value = false;
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') close();
}

watch(
  () => open.value,
  (value) => {
    if (typeof document === 'undefined') return;
    document.body.style.overflow = value ? 'hidden' : '';
    if (value) window.addEventListener('keydown', onKeydown);
    else window.removeEventListener('keydown', onKeydown);
  },
);

onBeforeUnmount(() => {
  if (typeof document === 'undefined') return;
  document.body.style.overflow = '';
  window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="adm-modal-mask" @click.self="closeOnMask && close()">
      <section
        class="adm-modal"
        :class="{ wide }"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
      >
        <header class="adm-modal-head">
          <div>
            <h3>{{ title }}</h3>
            <p v-if="subtitle">{{ subtitle }}</p>
          </div>
          <button class="adm-modal-close" type="button" aria-label="关闭" @click="close">
            <BaseIcon name="close" :size="17" />
          </button>
        </header>
        <slot :close="close" />
      </section>
    </div>
  </Teleport>
</template>

<style scoped src="../admin-ui.css"></style>
