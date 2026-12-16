<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    title?: string;
    size?: 'sm' | 'md' | 'lg' | 'anniv';
    closeOnMask?: boolean;
    hideClose?: boolean;
    bare?: boolean;
    labelledBy?: string;
  }>(),
  { size: 'md', closeOnMask: true, hideClose: false, bare: false },
);

const open = defineModel<boolean>('open', { default: false });

function close() {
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
  document.body.style.overflow = '';
  window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="modal-mask" @click.self="closeOnMask && close()">
      <section
        class="modal"
        :class="size !== 'md' ? `modal--${size}` : ''"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="labelledBy"
      >
        <header v-if="!bare" class="modal__head">
          <h2 :id="labelledBy" class="modal__title">
            <slot name="title">{{ title }}</slot>
          </h2>
          <button v-if="!hideClose" class="modal__close" type="button" aria-label="关闭" @click="close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <div class="modal__body" :class="{ 'modal__body--bare': bare }">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="modal__foot">
          <slot name="footer" :close="close" />
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.modal--anniv {
  width: min(452px, 100%);
  padding: 0;
}

.modal__body--bare {
  padding: 0;
}

.modal__close {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  color: var(--ink-3);
  flex: 0 0 auto;
}

.modal__close:hover {
  background: var(--sand);
  color: var(--ink);
}

@media (max-width: 700px) {
  .modal--anniv {
    width: 100%;
  }
}
</style>
