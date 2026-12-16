<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import type { CSSProperties } from 'vue';
import { ApiError } from '@/api/client';
import { usePermission } from '@/composables/usePermission';
import { useSessionStore } from '@/stores/session';
import { useToast } from '@/composables/useToast';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import AdminModal from './AdminModal.vue';
import AdminSwitch from './AdminSwitch.vue';
import { CARE_TIERS, asRecord, boolFrom, errorText, numFrom } from '../constants';
import {
  fetchAdminSetting,
  updateAdminSetting,
  type AdminCareStats,
} from '../api';

const toast = useToast();
const session = useSessionStore();
const { can } = usePermission();
const canWrite = computed(() => can('admin.care.write'));

const loading = ref(true);
const error = ref('');
const saving = ref(false);
const version = ref(0);
const rawValue = ref<Record<string, unknown>>({});
const careStats = ref<AdminCareStats>({ dinner: 0, taxi: 0, night: 0 });

const config = reactive({
  anniversaryPopup: true,
  blessingWall: true,
  coffeeQuota: 200,
  overtimeCareEnabled: true,
});
const quotaInput = ref<number | string>(200);

function applyValue(value: unknown) {
  const record = asRecord(value);
  const popup = boolFrom(record, 'anniversaryPopup', boolFrom(record, 'anniversaryPopupEnabled', true));
  let blessing = true;
  if (record && typeof record.blessingWall === 'boolean') {
    blessing = record.blessingWall;
  } else if (record && typeof record.wishWallReadOnly === 'boolean') {
    blessing = !record.wishWallReadOnly;
  }
  const quota = Math.max(1, Math.min(9999, Math.round(numFrom(record, 'coffeeQuota', numFrom(record, 'coffeeCapPerEvent', 200)))));
  config.anniversaryPopup = popup;
  config.blessingWall = blessing;
  config.coffeeQuota = quota;
  quotaInput.value = quota;
  config.overtimeCareEnabled = boolFrom(record, 'overtimeCareEnabled', true);
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const setting = await fetchAdminSetting('care.config');
    version.value = setting.version;
    rawValue.value = asRecord(setting.value) ?? {};
    careStats.value = setting.careStats ?? { dinner: 0, taxi: 0, night: 0 };
    applyValue(setting.value);
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : errorText(e, '关怀配置加载失败，请稍后重试');
  } finally {
    loading.value = false;
  }
}

async function patchCare(patch: Partial<typeof config>): Promise<boolean> {
  if (saving.value) return false;
  saving.value = true;
  try {
    const next = { ...config, ...patch };
    const value = {
      ...rawValue.value,
      anniversaryPopup: next.anniversaryPopup,
      anniversaryPopupEnabled: next.anniversaryPopup,
      blessingWall: next.blessingWall,
      wishWallReadOnly: !next.blessingWall,
      coffeeQuota: next.coffeeQuota,
      coffeeCapPerEvent: next.coffeeQuota,
      overtimeCareEnabled: next.overtimeCareEnabled,
    };
    const result = await updateAdminSetting('care.config', {
      value,
      baseVersion: version.value,
    });
    version.value = result.version;
    rawValue.value = asRecord(result.value) ?? value;
    applyValue(result.value);
    if (result.careStats) careStats.value = result.careStats;
    return true;
  } catch (e) {
    toast.error(errorText(e, '保存失败，请稍后重试'));
    return false;
  } finally {
    saving.value = false;
  }
}

async function toggle(key: 'anniversaryPopup' | 'blessingWall' | 'overtimeCareEnabled', next: boolean) {
  const ok = await patchCare({ [key]: next });
  if (!ok) return;
  if (key === 'anniversaryPopup') toast.success(next ? '已开启入司日弹窗' : '已关闭入司日弹窗');
  else if (key === 'blessingWall') toast.success(next ? '祝福墙已开放' : '祝福墙已改为只读');
  else toast.success(next ? '已开启加班关怀包' : '已关闭加班关怀包');
}

async function saveQuota() {
  const value = Number(quotaInput.value);
  if (!Number.isInteger(value) || value < 1 || value > 9999) {
    toast.warn('咖啡券上限需为 1—9999 的整数');
    quotaInput.value = config.coffeeQuota;
    return;
  }
  const ok = await patchCare({ coffeeQuota: value });
  if (ok) toast.success(`咖啡券上限已保存为 ${value} 杯`);
}

// ----------------------------------------------------------- 预览弹窗

const previewOpen = ref(false);

const previewName = computed(() => session.user?.name ?? '示例员工');
const previewYears = computed(() => {
  const years = session.user?.yearsOfService;
  return typeof years === 'number' && years >= 0 ? years : 6;
});
const previewDept = computed(() => {
  const dept = session.user?.deptName;
  const title = session.user?.title;
  return [dept, title].filter(Boolean).join(' · ') || '人力资源部';
});
const previewTier = computed(() => {
  const years = previewYears.value;
  if (years >= 10) return CARE_TIERS[3];
  if (years >= 5) return CARE_TIERS[2];
  if (years >= 3) return CARE_TIERS[1];
  return CARE_TIERS[0];
});

function tierStyle(color: string): CSSProperties {
  return { '--c': color } as CSSProperties;
}

onMounted(load);
</script>

<template>
  <div class="admin-tab">
    <div v-if="loading" class="adm-card">
      <div v-for="i in 5" :key="i" class="adm-skeleton-row"></div>
    </div>

    <div v-else-if="error" class="adm-card">
      <BaseEmpty title="关怀配置加载失败" :desc="error" icon="info">
        <BaseButton variant="ghost" size="sm" @click="load">
          <BaseIcon name="refresh" :size="14" />重试
        </BaseButton>
      </BaseEmpty>
    </div>

    <template v-else>
      <div class="adm-grid">
        <section class="adm-card">
          <h3 class="side-t">入司日</h3>

          <div class="cfg-row">
            <div class="cfg-b">
              <b>当天弹窗</b>
              <span>入司日当天打开平台自动弹出，可写祝福、送咖啡券。关掉后只在关怀中心里展示。</span>
            </div>
            <div class="cfg-ctrl">
              <AdminSwitch
                :model-value="config.anniversaryPopup"
                :disabled="!canWrite || saving"
                aria-label="入司日当天弹窗"
                @update:model-value="(value) => toggle('anniversaryPopup', value)"
              />
            </div>
          </div>

          <div class="cfg-row">
            <div class="cfg-b">
              <b>祝福墙</b>
              <span>关闭后祝福区变为只读，历史祝福仍然可见。</span>
            </div>
            <div class="cfg-ctrl">
              <AdminSwitch
                :model-value="config.blessingWall"
                :disabled="!canWrite || saving"
                aria-label="祝福墙"
                @update:model-value="(value) => toggle('blessingWall', value)"
              />
            </div>
          </div>

          <form class="cfg-row cfg-inline" @submit.prevent="saveQuota">
            <div class="cfg-b">
              <b>咖啡券上限</b>
              <span>每场入司日最多送出多少杯，超出后按钮置灰。</span>
            </div>
            <div class="cfg-ctrl">
              <input
                v-model.number="quotaInput"
                class="inp-num"
                type="number"
                name="coffeeQuota"
                min="1"
                max="9999"
                step="1"
                aria-label="咖啡券上限（杯）"
                :disabled="!canWrite"
              />
              <span class="unit">杯</span>
              <button class="btn btn--sm btn--ghost" type="submit" :disabled="!canWrite || saving">保存</button>
            </div>
          </form>

          <div class="cfg-actions">
            <button class="btn btn--sm btn--ghost" type="button" @click="previewOpen = true">
              <BaseIcon name="play" :size="14" />预览弹窗
            </button>
            <span class="adm-muted adm-sm">当前演示对象：{{ previewName }} · {{ previewYears }} 年</span>
          </div>
        </section>

        <section class="adm-card">
          <h3 class="side-t">年陈档位</h3>
          <div class="tier-table">
            <div v-for="tier in CARE_TIERS" :key="tier.key" class="tier-row">
              <span class="tier-dot" :style="tierStyle(tier.color)"></span>
              <b>{{ tier.name }}</b>
              <span class="muted">{{ tier.years }}</span>
            </div>
          </div>
          <p class="adm-note">
            档位阈值写在 <code>tierOf()</code>，改一处全站生效（个人名片、年陈墙、荣誉榜都用它）。
          </p>
        </section>
      </div>

      <section class="adm-card adm-card--mt">
        <h3 class="side-t">加班关怀</h3>
        <div class="cfg-row">
          <div class="cfg-b">
            <b>关怀包</b>
            <span>20:00 后晚餐券、22:00 后打车券、23:00 后夜宵套餐，打卡后可在关怀中心领取。</span>
          </div>
          <div class="cfg-ctrl">
            <AdminSwitch
              :model-value="config.overtimeCareEnabled"
              :disabled="!canWrite || saving"
              aria-label="加班关怀包"
              @update:model-value="(value) => toggle('overtimeCareEnabled', value)"
            />
          </div>
        </div>
        <p class="adm-note">
          本月已领：晚餐 {{ careStats.dinner }} 份 · 打车 {{ careStats.taxi }} 单 · 夜宵 {{ careStats.night }} 份。数据来自关怀中心本月领取记录，只读。
        </p>
      </section>
    </template>

    <AdminModal
      v-model:open="previewOpen"
      title="入司日弹窗预览"
      subtitle="按当前配置效果展示，只读预览，不会发送祝福或占用咖啡券。"
      wide
    >
      <div class="anniv-preview">
        <div class="anniv-card">
          <span class="anniv-mark"><BaseIcon name="gift" :size="20" /></span>
          <p class="anniv-kicker">入司纪念日</p>
          <h4>{{ previewName }}，今天是你加入半岛的第 {{ previewYears }} 年</h4>
          <p class="anniv-meta">{{ previewDept }} · {{ previewTier.name }}档（{{ previewTier.years }}）</p>
          <p class="anniv-text">谢谢你把这段路走得这么认真。写一句祝福，或者送一杯咖啡，让今天热一点。</p>
          <div class="anniv-actions">
            <span class="btn btn--primary btn--sm">写祝福</span>
            <span class="btn btn--ghost btn--sm">送咖啡券</span>
          </div>
        </div>
        <ul class="anniv-hints">
          <li>当天弹窗：{{ config.anniversaryPopup ? '开启，入司日当天自动弹出' : '关闭，仅在关怀中心展示' }}</li>
          <li>祝福墙：{{ config.blessingWall ? '开放，可写祝福' : '只读，历史祝福仍可见' }}</li>
          <li>咖啡券上限：每场入司日最多 {{ config.coffeeQuota }} 杯</li>
        </ul>
      </div>
      <div class="adm-modal-actions">
        <button class="btn btn--ghost" type="button" @click="previewOpen = false">关闭</button>
      </div>
    </AdminModal>
  </div>
</template>

<style scoped src="../admin-ui.css"></style>
<style scoped>
.anniv-preview {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.anniv-card {
  background: var(--accent-soft);
  border: 1px solid #F0D8C6;
  border-radius: 14px;
  padding: 18px 18px 16px;
  text-align: left;
}
.anniv-mark {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--card);
  color: var(--accent);
  display: grid;
  place-items: center;
  margin-bottom: 10px;
}
.anniv-kicker {
  font-size: 11px;
  letter-spacing: 0.12em;
  color: var(--accent-d);
  margin-bottom: 4px;
}
.anniv-card h4 {
  font-family: var(--serif);
  font-size: 18px;
  font-weight: 600;
  color: var(--ink);
  line-height: 1.5;
}
.anniv-meta {
  font-size: 12px;
  color: var(--ink-2);
  margin-top: 5px;
}
.anniv-text {
  font-size: 12.5px;
  color: var(--ink-2);
  line-height: 1.75;
  margin-top: 8px;
}
.anniv-actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}
.anniv-hints {
  margin: 0;
  padding: 0 0 0 18px;
  font-size: 11.5px;
  color: var(--ink-3);
  line-height: 1.9;
}
</style>
