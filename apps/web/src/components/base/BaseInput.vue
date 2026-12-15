<script setup lang="ts">
import { computed, useId } from 'vue';

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    label?: string;
    hint?: string;
    error?: string;
    placeholder?: string;
    type?: string;
    disabled?: boolean;
    autocomplete?: string;
    maxlength?: number;
    inputmode?: 'text' | 'search' | 'numeric' | 'decimal' | 'tel' | 'email' | 'url';
  }>(),
  { type: 'text', disabled: false },
);

const model = defineModel<string>({ default: '' });
const id = useId();
const describedBy = computed(() => (props.error || props.hint ? `${id}-hint` : undefined));
</script>

<template>
  <label class="field" :for="id">
    <span v-if="label" class="field__label">{{ label }}</span>
    <input
      :id="id"
      v-model="model"
      class="input"
      :class="{ 'input--error': !!error }"
      :type="type"
      :placeholder="placeholder"
      :disabled="disabled"
      :autocomplete="autocomplete"
      :maxlength="maxlength"
      :inputmode="inputmode"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      v-bind="$attrs"
    />
    <span v-if="error" :id="`${id}-hint`" class="field__error">{{ error }}</span>
    <span v-else-if="hint" :id="`${id}-hint`" class="field__hint">{{ hint }}</span>
  </label>
</template>

<style scoped>
.input--error {
  border-color: var(--bad-text);
}
</style>
