<script setup lang="ts">
import { useId } from 'vue';

defineOptions({ inheritAttrs: false });

withDefaults(
  defineProps<{
    label?: string;
    hint?: string;
    error?: string;
    disabled?: boolean;
    placeholder?: string;
    options: Array<{ value: string; label: string }>;
  }>(),
  { disabled: false, options: () => [] },
);

const model = defineModel<string | number | null>({ default: null });
const id = useId();
</script>

<template>
  <label class="field" :for="id">
    <span v-if="label" class="field__label">{{ label }}</span>
    <select
      :id="id"
      v-model="model"
      class="select"
      :disabled="disabled"
      :aria-invalid="error ? 'true' : undefined"
      v-bind="$attrs"
    >
      <option v-if="placeholder" :value="null">{{ placeholder }}</option>
      <option v-for="opt in options" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
    </select>
    <span v-if="error" class="field__error">{{ error }}</span>
    <span v-else-if="hint" class="field__hint">{{ hint }}</span>
  </label>
</template>
