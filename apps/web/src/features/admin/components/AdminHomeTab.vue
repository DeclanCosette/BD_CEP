<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ApiError } from '@/api/client';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import AdminOrderList from './AdminOrderList.vue';
import {
  QUICK_DEF,
  TODAY_DEF,
  asRecord,
  errorText,
  strFrom,
  strOrNull,
  stringList,
} from '../constants';
import { fetchAdminSetting, updateAdminSetting } from '../api';

const toast = useToast();
const { can } = usePermission();
const canWrite = computed(() => can('admin.home.write'));

const DEFAULT_CTA = '新人闯关';
const DEFAULT_ASK = '问 AI 一句：年假可以跨年结转吗？';
const DEFAULT_TODAY = ['cards', 'care', 'honor'];
const DEFAULT_QUICK = ['news', 'forum', 'albums', 'videos', 'docs', 'qa', 'polls', 'ai'];

const loading = ref(true);
const error = ref('');
const saving = ref(false);
const version = ref(0);
const rawValue = ref<Record<string, unknown>>({});

const ctaText = ref(DEFAULT_CTA);
const askPlaceholder = ref(DEFAULT_ASK);
const notice = ref('');
const todayKeys = ref<string[]>([...DEFAULT_TODAY]);
const quickKeys = ref<string[]>([...DEFAULT_QUICK]);

const todayValid = computed(
  () => todayKeys.value.length <= 3 && new Set(todayKeys.value).size === todayKeys.value.length,
);
const quickValid = computed(
  () => quickKeys.value.length <= 12 && new Set(quickKeys.value).size === quickKeys.value.length,
);
const canSubmit = computed(
  () =>
    canWrite.value &&
    !saving.value &&
    ctaText.value.trim().length > 0 &&
    ctaText.value.trim().length <= 12 &&
    askPlaceholder.value.trim().length > 0 &&
    askPlaceholder.value.trim().length <= 40 &&
    notice.value.trim().length <= 80 &&
    todayValid.value &&
    quickValid.value,
);

function applyValue(value: unknown) {
  const record = asRecord(value);
  const hasValue = record !== null;
  ctaText.value = hasValue ? strFrom(record, 'ctaText', DEFAULT_CTA) : DEFAULT_CTA;
  askPlaceholder.value = hasValue ? strFrom(record, 'askPlaceholder', DEFAULT_ASK) : DEFAULT_ASK;
  notice.value = (hasValue ? strOrNull(record, 'notice') : null) ?? '';
  todayKeys.value = hasValue ? stringList(record, 'todayKeys') : [...DEFAULT_TODAY];
  quickKeys.value = hasValue ? stringList(record, 'quickKeys') : [...DEFAULT_QUICK];
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const setting = await fetchAdminSetting('home.config');
    version.value = setting.version;
    rawValue.value = asRecord(setting.value) ?? {};
    applyValue(setting.value);
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : errorText(e, '首页配置加载失败，请稍后重试');
  } finally {
    loading.value = false;
  }
}

async function save() {
  if (!canSubmit.value) {
    if (!canWrite.value) {
      toast.warn('当前账号没有首页配置写权限');
      return;
    }
    if (!ctaText.value.trim() || ctaText.value.trim().length > 12) {
      toast.warn('主按钮文案需为 1—12 字');
    } else if (!askPlaceholder.value.trim() || askPlaceholder.value.trim().length > 40) {
      toast.warn('AI 输入框提示语需为 1—40 字');
    } else if (notice.value.trim().length > 80) {
      toast.warn('顶部公告最多 80 字');
    } else if (!todayValid.value) {
      toast.warn('今日条最多 3 项');
    } else if (!quickValid.value) {
      toast.warn('快捷入口最多 12 项');
    }
    return;
  }
  saving.value = true;
  try {
    const value = {
      ...rawValue.value,
      ctaText: ctaText.value.trim(),
      askPlaceholder: askPlaceholder.value.trim(),
      notice: notice.value.trim() || null,
      todayKeys: [...todayKeys.value],
      quickKeys: [...quickKeys.value],
    };
    const result = await updateAdminSetting('home.config', {
      value,
      baseVersion: version.value,
    });
    version.value = result.version;
    rawValue.value = asRecord(result.value) ?? value;
    applyValue(result.value);
    toast.success('首页配置已保存并生效');
  } catch (e) {
    toast.error(errorText(e, '保存失败，请稍后重试'));
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="admin-tab">
    <div v-if="loading" class="adm-card">
      <div v-for="i in 5" :key="i" class="adm-skeleton-row"></div>
    </div>

    <div v-else-if="error" class="adm-card">
      <BaseEmpty title="首页配置加载失败" :desc="error" icon="info">
        <BaseButton variant="ghost" size="sm" @click="load">
          <BaseIcon name="refresh" :size="14" />重试
        </BaseButton>
      </BaseEmpty>
    </div>

    <form v-else class="adm-form" @submit.prevent="save">
      <section class="adm-card">
        <h3 class="side-t">首屏文案</h3>
        <div class="home-fields">
          <label class="adm-field">
            <span>主按钮</span>
            <input
              v-model="ctaText"
              name="cta"
              maxlength="12"
              placeholder="新人闯关"
              :disabled="!canWrite"
            />
          </label>
          <label class="adm-field">
            <span>AI 输入框提示语</span>
            <input
              v-model="askPlaceholder"
              name="askPlaceholder"
              maxlength="40"
              :disabled="!canWrite"
            />
          </label>
          <label class="adm-field">
            <span>顶部公告（留空则不显示）</span>
            <textarea
              v-model="notice"
              name="notice"
              rows="2"
              maxlength="80"
              placeholder="例如：12 月 18 日 14:00 年度总结会，直播入口在「视频与直播」"
              :disabled="!canWrite"
            ></textarea>
          </label>
        </div>
        <div class="adm-actions home-actions">
          <BaseButton type="submit" variant="primary" :loading="saving" :disabled="!canSubmit">
            <BaseIcon v-if="!saving" name="check" :size="16" />保存并生效
          </BaseButton>
          <span v-if="!canWrite" class="adm-muted adm-sm">只读</span>
        </div>
      </section>

      <div class="adm-grid">
        <section class="adm-card">
          <h3 class="side-t">今日条</h3>
          <p class="adm-note adm-note--top">首页 hero 下面那条，最多 3 项，顺序即展示顺序。</p>
          <AdminOrderList v-model="todayKeys" :defs="TODAY_DEF" :disabled="!canWrite || saving" />
        </section>

        <section class="adm-card">
          <h3 class="side-t">快捷入口</h3>
          <p class="adm-note adm-note--top">首页 8 宫格，建议保持 8 个以内，多了会换行。</p>
          <AdminOrderList v-model="quickKeys" :defs="QUICK_DEF" :disabled="!canWrite || saving" />
        </section>
      </div>
    </form>
  </div>
</template>

<style scoped src="../admin-ui.css"></style>
<style scoped>
.home-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.home-actions {
  margin-top: 16px;
}
</style>
