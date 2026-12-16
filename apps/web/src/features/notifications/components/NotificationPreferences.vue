<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { ApiError } from '@/api/client';
import { useToast } from '@/composables/useToast';
import { usePermission } from '@/composables/usePermission';
import { fetchNotificationPreferences, updateNotificationPreferences } from '../api';
import { metaFor, NOTIFICATION_TYPE_GROUPS } from '../meta';
import type { NotificationPreference } from '../types';

const toast = useToast();
const { can } = usePermission();
const canWrite = computed(() => can('notifications.preference.write'));

const preference = ref<NotificationPreference | null>(null);
const loading = ref(true);
const saving = ref(false);
const error = ref(false);
const expanded = ref(false);

const enabledMap = ref<Record<string, boolean>>({});
const quietEnabled = ref(true);
const quietStart = ref('22:00');
const quietEnd = ref('08:00');

function syncForm(value: NotificationPreference) {
  const next: Record<string, boolean> = {};
  for (const item of value.types) next[item.type] = item.enabled;
  enabledMap.value = next;
  quietEnabled.value = value.quietHours.enabled;
  quietStart.value = value.quietHours.start;
  quietEnd.value = value.quietHours.end;
}

async function load() {
  loading.value = true;
  error.value = false;
  try {
    const value = await fetchNotificationPreferences();
    preference.value = value;
    syncForm(value);
  } catch {
    error.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

const groups = computed(() =>
  NOTIFICATION_TYPE_GROUPS.map((group) => ({
    ...group,
    items: (preference.value?.types ?? []).filter((item) => group.types.includes(item.type)),
  })).filter((group) => group.items.length > 0),
);

function toggle(type: string) {
  if (!canWrite.value) return;
  const item = preference.value?.types.find((entry) => entry.type === type);
  if (item?.mandatory) return;
  enabledMap.value = { ...enabledMap.value, [type]: !enabledMap.value[type] };
}

const timeError = computed(() => {
  if (!quietEnabled.value) return '';
  if (quietStart.value === quietEnd.value) return '免打扰起止时间不能相同';
  return '';
});

const dirty = computed(() => {
  const base = preference.value;
  if (!base) return false;
  for (const item of base.types) {
    if (!item.mandatory && (enabledMap.value[item.type] ?? true) !== item.enabled) return true;
  }
  return (
    quietEnabled.value !== base.quietHours.enabled ||
    quietStart.value !== base.quietHours.start ||
    quietEnd.value !== base.quietHours.end
  );
});

async function save() {
  if (!canWrite.value || saving.value || timeError.value) return;
  saving.value = true;
  try {
    const types = (preference.value?.types ?? [])
      .filter((item) => !item.mandatory && (enabledMap.value[item.type] ?? true) !== item.enabled)
      .map((item) => ({ type: item.type, enabled: enabledMap.value[item.type] ?? true }));

    const payload = {
      types,
      quietHours: {
        enabled: quietEnabled.value,
        start: quietStart.value,
        end: quietEnd.value,
      },
    };

    const value = await updateNotificationPreferences(payload, preference.value?.version);
    preference.value = value;
    syncForm(value);
    toast.success('通知偏好已保存');
  } catch (e) {
    if (e instanceof ApiError && e.code === 'CONFLICT_VERSION') {
      toast.warn('偏好已在别处更新，已刷新为最新值');
      await load();
    } else {
      toast.error(e instanceof ApiError ? e.message : '保存失败，请稍后重试');
    }
  } finally {
    saving.value = false;
  }
}

watch(
  () => preference.value?.version,
  () => {
    if (preference.value) syncForm(preference.value);
  },
);
</script>

<template>
  <section class="card pref">
    <button class="pref__head" type="button" :aria-expanded="expanded" @click="expanded = !expanded">
      <span class="pref__head-main">
        <span class="pref__head-icon"><BaseIcon name="bell" :size="16" /></span>
        <span>
          <span class="pref__title">通知设置</span>
          <span class="pref__desc">按类型开关，设置免打扰时段</span>
        </span>
      </span>
      <BaseIcon name="chevronDown" :size="16" :class="['pref__chevron', { 'is-open': expanded }]" />
    </button>

    <div v-if="expanded" class="pref__body">
      <div v-if="loading" class="pref__loading">
        <BaseSkeleton v-for="i in 4" :key="i" height="38px" />
      </div>

      <div v-else-if="error" class="pref__error">
        <span>通知偏好加载失败</span>
        <BaseButton size="sm" variant="ghost" @click="load">重试</BaseButton>
      </div>

      <template v-else>
        <p v-if="!canWrite" class="pref__readonly">当前为只读展示，暂无修改权限。</p>

        <div v-for="group in groups" :key="group.key" class="pref__group">
          <p class="pref__group-title">{{ group.label }}</p>
          <div class="pref__list">
            <div v-for="item in group.items" :key="item.type" class="pref__row">
              <span class="pref__row-label">
                {{ metaFor(item.type).label }}
                <span v-if="item.mandatory" class="pref__lock">
                  <BaseIcon name="lock" :size="12" /> 必达
                </span>
              </span>
              <button
                type="button"
                role="switch"
                class="switch"
                :class="{ 'is-on': item.mandatory ? true : enabledMap[item.type] }"
                :aria-checked="item.mandatory ? true : !!enabledMap[item.type]"
                :aria-disabled="item.mandatory || !canWrite"
                :disabled="item.mandatory || !canWrite"
                :title="item.mandatory ? '此类通知不可关闭' : undefined"
                @click="toggle(item.type)"
              >
                <span class="switch__knob" />
              </button>
            </div>
          </div>
        </div>

        <div class="pref__quiet">
          <div class="pref__row">
            <span class="pref__row-label">
              免打扰时段
              <span class="pref__hint">22:00—08:00 仅站内信，企微消息将在 08:00 后发送</span>
            </span>
            <button
              type="button"
              role="switch"
              class="switch"
              :class="{ 'is-on': quietEnabled }"
              :aria-checked="quietEnabled"
              :disabled="!canWrite"
              @click="quietEnabled = !quietEnabled"
            >
              <span class="switch__knob" />
            </button>
          </div>

          <div v-if="quietEnabled" class="pref__times">
            <label class="pref__time">
              <span>开始</span>
              <input v-model="quietStart" class="input" type="time" :disabled="!canWrite" />
            </label>
            <span class="pref__time-sep">至</span>
            <label class="pref__time">
              <span>结束</span>
              <input v-model="quietEnd" class="input" type="time" :disabled="!canWrite" />
            </label>
          </div>
          <p v-if="timeError" class="pref__time-error">{{ timeError }}</p>
        </div>

        <div v-if="canWrite" class="pref__foot">
          <BaseButton
            variant="primary"
            size="sm"
            :loading="saving"
            :disabled="!dirty || !!timeError"
            @click="save"
          >
            保存设置
          </BaseButton>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.pref {
  overflow: hidden;
}

.pref__head {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 16px 18px;
  text-align: left;
}

.pref__head-main {
  display: flex;
  align-items: center;
  gap: 12px;
}

.pref__head-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: var(--sand);
  color: var(--ink-2);
}

.pref__title {
  display: block;
  font-size: 14.5px;
  font-weight: 600;
}

.pref__desc {
  display: block;
  margin-top: 1px;
  font-size: 12px;
  color: var(--ink-3);
}

.pref__chevron {
  color: var(--ink-3);
  transition: transform 0.18s ease;
}

.pref__chevron.is-open {
  transform: rotate(180deg);
}

.pref__body {
  padding: 4px 18px 18px;
  border-top: 1px solid var(--line-soft);
}

.pref__loading {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px 0;
}

.pref__error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 0;
  font-size: 13px;
  color: var(--ink-2);
}

.pref__readonly {
  margin-top: 12px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.pref__group {
  margin-top: 16px;
}

.pref__group-title {
  font-size: 11.5px;
  letter-spacing: 0.1em;
  color: var(--ink-3);
  margin-bottom: 8px;
}

.pref__list {
  display: flex;
  flex-direction: column;
}

.pref__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line-soft);
}

.pref__row:last-child {
  border-bottom: 0;
}

.pref__row-label {
  font-size: 13.5px;
  color: var(--ink-2);
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.pref__lock {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--ink-3);
}

.pref__hint {
  font-size: 11.5px;
  color: var(--ink-3);
}

.switch {
  width: 38px;
  height: 21px;
  flex: 0 0 auto;
  border-radius: 999px;
  background: var(--sand-3);
  position: relative;
  transition: background 0.18s ease;
}

.switch.is-on {
  background: var(--olive);
}

.switch:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.switch__knob {
  position: absolute;
  top: 2.5px;
  left: 2.5px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  box-shadow: var(--sh-1);
  transition: transform 0.18s ease;
}

.switch.is-on .switch__knob {
  transform: translateX(17px);
}

.pref__quiet {
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px dashed var(--line);
}

.pref__times {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  margin-top: 10px;
  flex-wrap: wrap;
}

.pref__time {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  color: var(--ink-3);
}

.pref__time .input {
  height: 36px;
  width: 128px;
}

.pref__time-sep {
  padding-bottom: 9px;
  font-size: 12px;
  color: var(--ink-3);
}

.pref__time-error {
  margin-top: 8px;
  font-size: 12px;
  color: var(--bad-text);
}

.pref__foot {
  display: flex;
  justify-content: flex-end;
  margin-top: 18px;
}

@media (max-width: 700px) {
  .pref__times {
    flex-direction: column;
    align-items: stretch;
  }

  .pref__time .input {
    width: 100%;
  }

  .pref__time-sep {
    display: none;
  }
}
</style>
