<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import { createHonorPeriod, type HonorPeriodCreated } from '../api';
import { honorErrorText } from '../errors';
import { combineLocalDateTime, formatDateTimeLocal, pad2, toDateInput } from '../utils';

type Preset = 'quarter' | 'annual' | 'custom';

const props = withDefaults(
  defineProps<{
    existingCodes?: string[];
  }>(),
  { existingCodes: () => [] },
);

const open = defineModel<boolean>('open', { default: false });
const emit = defineEmits<{ created: [period: HonorPeriodCreated] }>();

const PRESETS: Array<{ value: Preset; label: string }> = [
  { value: 'quarter', label: '季度之星' },
  { value: 'annual', label: '年度优秀' },
  { value: 'custom', label: '自定义' },
];
const TIME_OPTIONS = ['09:00', '12:00', '18:00', '23:59'];
const QUICK_OPTIONS: Array<{ key: string; label: string; days: number | 'month-end' }> = [
  { key: '3d', label: '3 天后', days: 3 },
  { key: '7d', label: '7 天后', days: 7 },
  { key: '14d', label: '14 天后', days: 14 },
  { key: 'month-end', label: '本月底 23:59', days: 'month-end' },
];

const preset = ref<Preset>('quarter');
const code = ref('');
const label = ref('');
const title = ref('');
const date = ref('');
const time = ref('23:59');
const activeQuick = ref('');
const errors = ref<Record<string, string>>({});
const serverError = ref('');
const busy = ref(false);

function uniqueCode(base: string): string {
  const taken = new Set(props.existingCodes);
  if (!taken.has(base)) return base.slice(0, 32);
  for (let i = 2; i < 100; i += 1) {
    const suffix = `_${i}`;
    const candidate = `${base.slice(0, 32 - suffix.length)}${suffix}`;
    if (!taken.has(candidate)) return candidate;
  }
  return base.slice(0, 32);
}

function buildDefaults(type: Preset): { code: string; label: string; title: string } {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const quarter = Math.floor((month - 1) / 3) + 1;
  if (type === 'quarter') {
    return {
      code: uniqueCode(`q${quarter}_${year}`),
      label: `${year} Q${quarter}`,
      title: '季度之星 · 评选中',
    };
  }
  if (type === 'annual') {
    return {
      code: uniqueCode(`annual_${year}`),
      label: `${year} 年度`,
      title: '年度优秀员工 · 评选中',
    };
  }
  return {
    code: uniqueCode(`honor_${year}_${pad2(month)}`),
    label: `${year} 荣誉评选`,
    title: '荣誉评选',
  };
}

function applyPreset(type: Preset): void {
  preset.value = type;
  const defaults = buildDefaults(type);
  code.value = defaults.code;
  label.value = defaults.label;
  title.value = defaults.title;
  errors.value = {};
  serverError.value = '';
}

function applyQuick(days: number | 'month-end'): void {
  const now = new Date();
  if (days === 'month-end') {
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    date.value = toDateInput(lastDay);
  } else {
    const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    date.value = toDateInput(target);
  }
  time.value = '23:59';
  activeQuick.value = days === 'month-end' ? 'month-end' : `${days}d`;
  if (errors.value.deadline) {
    errors.value = { ...errors.value, deadline: '' };
  }
}

const deadlineDate = computed(() => combineLocalDateTime(date.value, time.value));

const deadlineError = computed(() => {
  if (!date.value) return '请选择截止日期';
  const target = deadlineDate.value;
  if (!target) return '截止时间格式无效';
  if (target.getTime() <= Date.now() + 60 * 60 * 1000) {
    return '截止时间必须晚于当前时间 1 小时';
  }
  return '';
});

const deadlineSummary = computed(() => {
  const target = deadlineDate.value;
  if (!target) return '';
  const diff = target.getTime() - Date.now();
  const days = Math.max(0, Math.ceil(diff / 86400_000));
  return `将于 ${formatDateTimeLocal(target)} 截止（还剩 ${days} 天）`;
});

function validate(): boolean {
  const next: Record<string, string> = {};
  if (!/^[a-z0-9_]{3,32}$/.test(code.value.trim())) {
    next.code = '编码仅允许 3—32 位小写字母/数字/下划线';
  }
  const labelText = label.value.trim();
  if (labelText.length < 2 || labelText.length > 16) {
    next.label = '展示名称需为 2—16 个字';
  }
  const titleText = title.value.trim();
  if (titleText.length < 2 || titleText.length > 24) {
    next.title = '标题需为 2—24 个字';
  }
  if (deadlineError.value) {
    next.deadline = deadlineError.value;
  }
  errors.value = next;
  return Object.keys(next).length === 0;
}

async function submit(): Promise<void> {
  serverError.value = '';
  if (!validate()) return;
  const target = deadlineDate.value;
  if (!target) return;
  busy.value = true;
  try {
    const created = await createHonorPeriod({
      code: code.value.trim(),
      label: label.value.trim(),
      title: title.value.trim(),
      deadline: target.toISOString(),
    });
    emit('created', created);
    open.value = false;
  } catch (e) {
    serverError.value = honorErrorText(e);
  } finally {
    busy.value = false;
  }
}

watch(open, (value) => {
  if (!value) return;
  busy.value = false;
  serverError.value = '';
  errors.value = {};
  applyPreset('quarter');
  applyQuick(14);
});
</script>

<template>
  <BaseModal v-model:open="open" title="发起荣誉评选" size="md">
    <div class="create-form">
      <div class="field">
        <span class="field__label">评选类型</span>
        <div class="preset-row" role="group" aria-label="评选类型预设">
          <button
            v-for="item in PRESETS"
            :key="item.value"
            type="button"
            class="preset-chip"
            :class="{ 'is-active': preset === item.value }"
            :aria-pressed="preset === item.value"
            @click="applyPreset(item.value)"
          >
            {{ item.label }}
          </button>
        </div>
        <span class="field__hint">切换类型会自动填入默认名称与合规编码，名称仍可修改。</span>
      </div>

      <BaseInput
        v-model="code"
        label="评选编码"
        readonly
        :error="errors.code"
        hint="自动生成，创建后不可修改；仅允许小写字母、数字与下划线"
      />

      <div class="form-row">
        <BaseInput
          v-model="label"
          label="展示名称"
          placeholder="如 2026 Q4"
          :maxlength="16"
          :error="errors.label"
          :hint="`${label.length}/16 字`"
        />
        <BaseInput
          v-model="title"
          label="标题"
          placeholder="如 季度之星 · 评选中"
          :maxlength="24"
          :error="errors.title"
          :hint="`${title.length}/24 字`"
        />
      </div>

      <div class="field">
        <span class="field__label">快捷截止时间</span>
        <div class="quick-row" role="group" aria-label="快捷截止时间">
          <button
            v-for="item in QUICK_OPTIONS"
            :key="item.key"
            type="button"
            class="preset-chip"
            :class="{ 'is-active': activeQuick === item.key }"
            :aria-pressed="activeQuick === item.key"
            @click="applyQuick(item.days)"
          >
            {{ item.label }}
          </button>
        </div>
      </div>

      <div class="form-row">
        <label class="field">
          <span class="field__label">截止日期</span>
          <input
            v-model="date"
            class="input"
            type="date"
            :aria-invalid="errors.deadline ? 'true' : undefined"
            @input="activeQuick = ''"
          />
        </label>
        <label class="field">
          <span class="field__label">截止时间</span>
          <select v-model="time" class="select" @change="activeQuick = ''">
            <option v-for="item in TIME_OPTIONS" :key="item" :value="item">{{ item }}</option>
          </select>
        </label>
      </div>

      <p
        class="deadline-summary"
        :class="{ 'is-error': !!deadlineError }"
        role="status"
        aria-live="polite"
      >
        {{ deadlineError ? deadlineError : deadlineSummary || '请选择截止日期与时间' }}
      </p>
      <p v-if="deadlineError && deadlineSummary" class="field__hint">{{ deadlineSummary }}</p>

      <p v-if="serverError" class="form-error" role="alert">{{ serverError }}</p>
    </div>
    <template #footer>
      <BaseButton variant="ghost" :disabled="busy" @click="open = false">取消</BaseButton>
      <BaseButton variant="primary" :loading="busy" @click="submit">确认发起</BaseButton>
    </template>
  </BaseModal>
</template>

<style scoped>
.create-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.preset-row,
.quick-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.preset-chip {
  height: 32px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
  font-size: 12.5px;
  color: var(--ink-2);
  transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;
}

.preset-chip:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.preset-chip.is-active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-d);
  font-weight: 600;
}

.form-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.deadline-summary {
  padding: 9px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--sand);
  font-size: 12.5px;
  color: var(--ink-2);
}

.deadline-summary.is-error {
  border-color: var(--bad-text);
  color: var(--bad-text);
  background: var(--card);
}

.form-error {
  padding: 9px 12px;
  border: 1px solid var(--bad-text);
  border-radius: 10px;
  font-size: 12.5px;
  color: var(--bad-text);
  background: var(--card);
}

@media (max-width: 700px) {
  .form-row {
    grid-template-columns: 1fr;
  }
}
</style>
