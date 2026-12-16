<script setup lang="ts">
withDefaults(
  defineProps<{
    disabled?: boolean;
    ariaLabel?: string;
  }>(),
  { disabled: false },
);

const model = defineModel<boolean>({ default: false });
</script>

<template>
  <button
    class="switch"
    :class="{ on: model }"
    type="button"
    role="switch"
    :aria-checked="model"
    :aria-label="ariaLabel"
    :disabled="disabled"
    @click="model = !model"
  >
    <i aria-hidden="true"></i>
    <em>{{ model ? '开' : '关' }}</em>
  </button>
</template>

<style scoped src="../admin-ui.css"></style>
