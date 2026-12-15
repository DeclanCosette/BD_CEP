<script setup lang="ts">
import { computed, useId } from 'vue';

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    label?: string;
    hint?: string;
    error?: string;
    placeholder?: string;
    rows?: number;
    maxlength?: number;
    disabled?: boolean;
    showCount?: boolean;
  }>(),
  { rows: 5, disabled: false, showCount: true },
);

const model = defineModel<string>({ default: '' });
const id = useId();
const length = computed(() => model.value.length);
</script>

<template>
  <label class="field" :for="id">
    <span v-if="label" class="field__label">{{ label }}</span>
    <textarea
      :id="id"
      v-model="model"
      class="textarea"
      :placeholder="placeholder"
      :rows="rows"
      :maxlength="maxlength"
      :disabled="disabled"
      :aria-invalid="error ? 'true' : undefined"
      v-bind="$attrs"
    />
    <span class="field__foot">
      <span v-if="error" class="field__error">{{ error }}</span>
      <span v-else-if="hint" class="field__hint">{{ hint }}</span>
      <span v-else />
      <span v-if="showCount && maxlength" class="field__hint">{{ length }}/{{ maxlength }}</span>
    </span>
  </label>
</template>

<style scoped>
.field__foot {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}
</style>
