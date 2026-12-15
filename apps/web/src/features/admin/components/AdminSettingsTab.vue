<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import type { Permission } from '@bd/shared';
import { ApiError } from '@/api/client';
import { useToast } from '@/composables/useToast';
import { usePermission } from '@/composables/usePermission';
import { formatDateTime } from '@/lib/date';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseCard from '@/components/base/BaseCard.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import {
  fetchAdminSetting,
  fetchAdminSettingKeys,
  updateAdminSetting,
  type AdminSetting,
  type AdminSettingDiffEntry,
  type AdminSettingKey,
} from '../api';

type AdminArea = 'home' | 'care' | 'honor' | 'ai' | 'review' | 'search';

const props = defineProps<{ area: AdminArea }>();

const toast = useToast();
const { can } = usePermission();

interface AreaMeta {
  title: string;
  desc: string;
  key: string;
  writePermission: Permission;
}

const AREA_META: Record<AdminArea, AreaMeta> = {
  home: {
    title: '首页运营',
    desc: '首页区块、AI 入口与公告位等运营配置。',
    key: 'home.config',
    writePermission: 'admin.home.write',
  },
  care: {
    title: '关怀运营',
    desc: '入司日弹窗、祝福墙与加班关怀包开关。',
    key: 'care.config',
    writePermission: 'admin.care.write',
  },
  honor: {
    title: '荣誉运营',
    desc: '季度评选与投票开关等荣誉配置。',
    key: 'honor.config',
    writePermission: 'admin.honor.write',
  },
  ai: {
    title: 'AI 助手',
    desc: '推荐问题等 AI 助手运营配置（ai.config，如 { "starters": ["..."] }）。',
    key: 'ai.config',
    writePermission: 'admin.settings.write',
  },
  review: {
    title: '审核策略',
    desc: '先审后发、SLA 与驳回理由长度等审核策略。',
    key: 'review.config',
    writePermission: 'admin.review.config.write',
  },
  search: {
    title: '搜索运营',
    desc: '搜索热词与排序配置。',
    key: 'search.hot',
    writePermission: 'admin.settings.write',
  },
};

const meta = computed(() => AREA_META[props.area]);

const keys = ref<AdminSettingKey[]>([]);
const setting = ref<AdminSetting | null>(null);
const draft = ref('');
const loading = ref(true);
const saving = ref(false);
const error = ref('');
const parseError = ref('');
const diff = ref<AdminSettingDiffEntry[]>([]);
const conflict = ref(false);

const canWrite = computed(() => can(meta.value.writePermission) && can('admin.settings.write'));

const selectedKey = computed(() => {
  const exact = keys.value.find((item) => item.key === meta.value.key);
  if (exact) return exact;
  return keys.value.find((item) => item.key.startsWith(`${props.area}.`)) ?? null;
});

const keyLabel = computed(() => selectedKey.value?.label ?? meta.value.key);

const dirty = computed(() => {
  if (!setting.value) return draft.value.trim().length > 0;
  return draft.value !== serialize(setting.value.value);
});

function serialize(value: unknown): string {
  if (value === null || value === undefined) return '';
  return JSON.stringify(value, null, 2);
}

function errorText(value: unknown, fallback: string): string {
  if (value instanceof ApiError) return value.message;
  return fallback;
}

async function load() {
  loading.value = true;
  error.value = '';
  diff.value = [];
  conflict.value = false;
  parseError.value = '';
  try {
    const [keyList, current] = await Promise.all([
      fetchAdminSettingKeys(),
      fetchAdminSetting(meta.value.key),
    ]);
    keys.value = keyList.items;
    setting.value = current;
    draft.value = serialize(current.value);
  } catch (e) {
    error.value = errorText(e, '配置加载失败，请稍后重试');
  } finally {
    loading.value = false;
  }
}

function validateJson(): unknown | undefined {
  const text = draft.value.trim();
  if (!text) {
    parseError.value = '配置值不能为空';
    return undefined;
  }
  try {
    const parsed = JSON.parse(text) as unknown;
    if (parsed === null || parsed === undefined) {
      parseError.value = '配置值不能为 null';
      return undefined;
    }
    parseError.value = '';
    return parsed;
  } catch (e) {
    parseError.value = e instanceof Error ? `JSON 解析失败：${e.message}` : 'JSON 解析失败';
    return undefined;
  }
}

function reset() {
  draft.value = setting.value ? serialize(setting.value.value) : '';
  parseError.value = '';
  diff.value = [];
  conflict.value = false;
}

async function save() {
  if (!setting.value || saving.value || !canWrite.value) return;
  const value = validateJson();
  if (value === undefined) return;

  saving.value = true;
  conflict.value = false;
  try {
    const result = await updateAdminSetting(setting.value.key, {
      value,
      baseVersion: setting.value.version,
    });
    setting.value = result;
    draft.value = serialize(result.value);
    diff.value = result.diff;
    toast.success(`已保存「${keyLabel.value}」，版本 v${result.version}`);
  } catch (e) {
    if (e instanceof ApiError && e.code === 'ADMIN_SETTING_VERSION_CONFLICT') {
      conflict.value = true;
      toast.warn('配置版本已过期，请刷新后重试');
    } else {
      toast.error(errorText(e, '保存失败，请稍后重试'));
    }
  } finally {
    saving.value = false;
  }
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

watch(() => props.area, load);
onMounted(load);
</script>

<template>
  <div class="admin-tab">
    <BaseCard v-if="loading" pad>
      <BaseSkeleton height="18px" width="30%" />
      <BaseSkeleton height="160px" width="100%" />
    </BaseCard>

    <BaseCard v-else-if="error" pad>
      <BaseEmpty title="配置加载失败" :desc="error" icon="info">
        <BaseButton variant="ghost" size="sm" @click="load">
          <BaseIcon name="refresh" :size="14" />重试
        </BaseButton>
      </BaseEmpty>
    </BaseCard>

    <template v-else-if="setting">
      <BaseCard pad>
        <template #header>
          <div class="admin-settings-head">
            <div>
              <h3 class="card__title">{{ meta.title }}</h3>
              <p class="card__sub">{{ meta.desc }}</p>
            </div>
            <div class="admin-settings-meta">
              <BaseChip>{{ selectedKey?.key ?? meta.key }}</BaseChip>
              <BaseChip tone="accent">v{{ setting.version }}</BaseChip>
            </div>
          </div>
        </template>

        <p v-if="setting.updatedAt" class="admin-settings-updated">
          最近更新 {{ formatDateTime(setting.updatedAt) }}
          <template v-if="setting.updatedBy">· {{ setting.updatedBy.name }}</template>
        </p>

        <div class="admin-settings-editor">
          <BaseTextarea
            v-model="draft"
            label="配置值（JSON）"
            :rows="16"
            :error="parseError"
            :disabled="!canWrite"
            :show-count="false"
            spellcheck="false"
          />
        </div>

        <p v-if="!canWrite" class="admin-settings-readonly">
          <BaseIcon name="lock" :size="14" />
          当前账号对该页签只有查看权限。
        </p>

        <div class="admin-settings-actions">
          <BaseButton variant="ghost" :disabled="!dirty || saving" @click="reset">还原</BaseButton>
          <BaseButton variant="primary" :loading="saving" :disabled="!canWrite || !dirty" @click="save">
            <BaseIcon name="check" :size="15" />保存配置
          </BaseButton>
        </div>
      </BaseCard>

      <BaseCard v-if="conflict" pad>
        <template #header>
          <h3 class="card__title">版本冲突</h3>
        </template>
        <p class="admin-settings-conflict">
          你编辑期间配置已被他人更新。请刷新获取最新版本后再保存，避免覆盖对方的修改。
        </p>
        <BaseButton variant="soft" size="sm" @click="load">
          <BaseIcon name="refresh" :size="14" />刷新最新版本
        </BaseButton>
      </BaseCard>

      <BaseCard v-if="diff.length" pad>
        <template #header>
          <h3 class="card__title">本次变更</h3>
          <p class="card__sub">保存成功后返回的字段级差异</p>
        </template>
        <table class="table">
          <thead>
            <tr>
              <th>字段</th>
              <th>修改前</th>
              <th>修改后</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="entry in diff" :key="entry.field">
              <td><code class="admin-settings-field">{{ entry.field }}</code></td>
              <td class="admin-settings-before">{{ formatValue(entry.before) }}</td>
              <td class="admin-settings-after">{{ formatValue(entry.after) }}</td>
            </tr>
          </tbody>
        </table>
      </BaseCard>
    </template>
  </div>
</template>

<style scoped>
.admin-tab {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.admin-settings-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.admin-settings-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.admin-settings-updated {
  font-size: 12px;
  color: var(--ink-3);
  margin-bottom: 12px;
}

.admin-settings-editor {
  margin-bottom: 14px;
}

.admin-settings-readonly {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--ink-3);
  margin-bottom: 12px;
}

.admin-settings-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.admin-settings-conflict {
  font-size: 13.5px;
  color: var(--ink-2);
  margin-bottom: 12px;
}

.admin-settings-field {
  font-size: 12.5px;
  color: var(--ink-2);
  background: var(--sand);
  border-radius: 6px;
  padding: 2px 7px;
}

.admin-settings-before {
  color: var(--ink-3);
  font-size: 12.5px;
  word-break: break-all;
}

.admin-settings-after {
  color: var(--olive);
  font-size: 12.5px;
  word-break: break-all;
}
</style>
