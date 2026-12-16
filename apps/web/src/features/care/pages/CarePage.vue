<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { ApiError } from '@/api/client';
import { useSessionStore } from '@/stores/session';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { useInfiniteList } from '@/composables/useInfinite';
import { formatDate, formatDateTime } from '@/lib/date';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTabs from '@/components/base/BaseTabs.vue';
import CarePackageCard from '../components/CarePackageCard.vue';
import {
  adminCreateCarePackage,
  adminListCarePackages,
  adminUpdateCarePackage,
  claimCarePackage,
  getCareCards,
  getCareOverview,
  listMyClaims,
  type CareAdminPackage,
  type CareCard,
  type CareClaim,
  type CareOverview,
  type CarePackageInput,
  type CarePackageItem,
  type CarePackageType,
} from '../api';

const session = useSessionStore();
const { can } = usePermission();
const { success, error: toastError } = useToast();

const canManage = computed(() => can('care.manage'));
const canClaimPermission = computed(() => can('care.package.claim'));

const overview = ref<CareOverview | null>(null);
const loading = ref(true);
const loadError = ref<string | null>(null);
const cards = ref<CareCard[]>([]);

const tab = ref('packages');

const tabs = computed(() => {
  const items: Array<{ key: string; label: string; count?: number }> = [
    { key: 'packages', label: '关怀礼包' },
    { key: 'claims', label: '我的领取记录' },
  ];
  if (canManage.value) items.push({ key: 'admin', label: '礼包管理' });
  return items;
});

const hero = computed(() => overview.value?.hero ?? null);
const nextAnniversary = computed(() => overview.value?.nextAnniversary ?? null);
const packages = computed(() => overview.value?.packages.items ?? []);
const monthStats = computed(() => overview.value?.packages.monthStats ?? null);

const todayCards = computed<CareCard[]>(() => {
  if (cards.value.length) return cards.value;
  const list: CareCard[] = [];
  const own = overview.value?.viewerAnniversary;
  if (own) {
    list.push({
      id: `anniv-${own.date}`,
      kind: 'anniversary',
      title: '入职纪念',
      displayName: session.user?.name ?? '你',
      avatarUrl: session.user?.avatarUrl ?? null,
      date: own.date,
      daysUntil: own.daysUntil,
      message: `今天是你的第 ${session.user?.yearsOfService ?? ''} 个入司纪念，谢谢你一路同行。`,
    });
  }
  const heroItem = overview.value?.hero;
  if (heroItem) {
    list.push({
      id: heroItem.eventId ?? `hero-${heroItem.userId}`,
      kind: 'anniversary',
      title: '入职纪念',
      displayName: heroItem.displayName,
      avatarUrl: heroItem.avatarUrl,
      date: new Date().toISOString().slice(0, 10),
      message: `${heroItem.department} · ${heroItem.years} 年，愿今天的祝福都落到你身上。`,
    });
  }
  return list;
});

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : '加载失败，请稍后重试';
}

async function loadOverview() {
  loading.value = true;
  loadError.value = null;
  try {
    overview.value = await getCareOverview();
  } catch (error) {
    loadError.value = errorText(error);
  } finally {
    loading.value = false;
  }
}

async function loadCards() {
  try {
    const result = await getCareCards();
    cards.value = result.items ?? [];
  } catch {
    cards.value = [];
  }
}

onMounted(() => {
  void loadOverview();
  void loadCards();
});

/* ---------------- 领取 ---------------- */
const claimingId = ref<string | null>(null);

async function onClaim(pkg: CarePackageItem) {
  if (!overview.value) return;
  claimingId.value = pkg.id;
  try {
    await claimCarePackage(pkg.id, overview.value.packages.date);
    success(`已领取「${pkg.name}」`);
    await loadOverview();
    void claims.reload();
  } catch (error) {
    toastError(errorText(error));
  } finally {
    claimingId.value = null;
  }
}

/* ---------------- 我的领取记录 ---------------- */
const claims = useInfiniteList<CareClaim>(
  (cursor) => listMyClaims({ cursor, limit: 20 }),
  { immediate: false },
);
const claimsLoaded = ref(false);

function ensureClaims() {
  if (claimsLoaded.value) return;
  claimsLoaded.value = true;
  void claims.reload();
}

watch(tab, (value) => {
  if (value === 'claims') ensureClaims();
  if (value === 'admin') void loadAdmin();
});

/* ---------------- 管理端 ---------------- */
const adminPackages = ref<CareAdminPackage[]>([]);
const adminLoading = ref(false);
const adminLoaded = ref(false);

async function loadAdmin() {
  if (!canManage.value) return;
  adminLoading.value = true;
  try {
    const result = await adminListCarePackages();
    adminPackages.value = result.items;
    adminLoaded.value = true;
  } catch (error) {
    toastError(errorText(error));
  } finally {
    adminLoading.value = false;
  }
}

const modalOpen = ref(false);
const saving = ref(false);
const editing = ref<CareAdminPackage | null>(null);

const form = reactive({
  id: '',
  name: '',
  type: 'dinner' as CarePackageType,
  value: '',
  start: '',
  end: '',
  description: '',
  active: true,
  sort: '10',
});

const typeOptions = [
  { value: 'dinner', label: '晚餐券' },
  { value: 'taxi', label: '打车券' },
  { value: 'night_snack', label: '夜宵券' },
];

function resetForm() {
  form.id = '';
  form.name = '';
  form.type = 'dinner';
  form.value = '';
  form.start = '';
  form.end = '';
  form.description = '';
  form.active = true;
  form.sort = '10';
}

function openCreate() {
  editing.value = null;
  resetForm();
  modalOpen.value = true;
}

function openEdit(pkg: CareAdminPackage) {
  editing.value = pkg;
  form.id = pkg.id;
  form.name = pkg.name;
  form.type = pkg.type;
  form.value = pkg.value;
  form.start = pkg.timeWindow.start;
  form.end = pkg.timeWindow.end;
  form.description = pkg.description ?? '';
  form.active = pkg.active;
  form.sort = String(pkg.sort);
  modalOpen.value = true;
}

function buildInput(): CarePackageInput {
  return {
    id: form.id.trim(),
    name: form.name.trim(),
    type: form.type,
    value: form.value.trim(),
    timeWindow: { start: form.start, end: form.end },
    description: form.description.trim() || undefined,
    active: form.active,
    sort: Number(form.sort) || 0,
  };
}

async function save() {
  if (!form.id.trim() || !form.name.trim()) {
    toastError('请填写礼包标识与名称');
    return;
  }
  saving.value = true;
  try {
    if (editing.value) {
      const { id: _id, type: _type, ...patch } = buildInput();
      const updated = await adminUpdateCarePackage(editing.value.id, patch, editing.value.etag);
      const index = adminPackages.value.findIndex((item) => item.id === updated.id);
      if (index >= 0) adminPackages.value[index] = updated;
      success('礼包已更新');
    } else {
      const created = await adminCreateCarePackage(buildInput());
      adminPackages.value = [created, ...adminPackages.value];
      success('礼包已创建');
    }
    modalOpen.value = false;
    await loadOverview();
  } catch (error) {
    toastError(errorText(error));
  } finally {
    saving.value = false;
  }
}

function toggleActive(pkg: CareAdminPackage) {
  void (async () => {
    try {
      const updated = await adminUpdateCarePackage(pkg.id, { active: !pkg.active }, pkg.etag);
      const index = adminPackages.value.findIndex((item) => item.id === updated.id);
      if (index >= 0) adminPackages.value[index] = updated;
      success(updated.active ? '已启用' : '已停用');
    } catch (error) {
      toastError(errorText(error));
    }
  })();
}
</script>

<template>
  <div class="care-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">文化 · 关怀中心</p>
        <h1 class="page-title">关怀中心</h1>
        <p class="page-desc">记得那些一起走过的日子。一句祝福、一张券，都是轻轻的在意。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="canManage" variant="ghost" size="sm" @click="openCreate">
          <BaseIcon name="plus" :size="15" />
          新建礼包
        </BaseButton>
        <BaseButton variant="ghost" size="sm" :loading="loading" @click="loadOverview">
          <BaseIcon name="refresh" :size="15" />
          刷新
        </BaseButton>
      </div>
    </header>

    <!-- Hero -->
    <section class="care-hero" aria-label="今日入司纪念">
      <div v-if="loading" class="care-hero__inner">
        <BaseSkeleton width="40%" height="12px" />
        <BaseSkeleton width="70%" height="30px" />
        <BaseSkeleton width="90%" height="13px" :count="2" />
      </div>
      <div v-else-if="hero" class="care-hero__inner care-hero__inner--split">
        <div class="care-hero__text">
          <p class="care-hero__eyebrow">ANNIVERSARY · 入司纪念日</p>
          <h2 class="care-hero__title">{{ hero.displayName }}，今天是你的第 {{ hero.years }} 年</h2>
          <p class="care-hero__quote">「{{ hero.quote }}」</p>
          <p class="care-hero__meta">
            <span>{{ hero.department }}</span>
            <span>{{ hero.position }}</span>
          </p>
        </div>
        <div class="care-hero__aside">
          <BaseAvatar :name="hero.displayName" :src="hero.avatarUrl" size="xl" />
          <p class="care-hero__years">{{ hero.years }}<span>年</span></p>
          <span class="care-hero__tier" :style="{ color: hero.tier.color, background: `${hero.tier.color}1a` }">
            {{ hero.tier.name }}
          </span>
        </div>
      </div>
      <div v-else class="care-hero__inner">
        <p class="care-hero__eyebrow">ANNIVERSARY · 入司纪念日</p>
        <h2 class="care-hero__title">今天没有入司纪念</h2>
        <p v-if="nextAnniversary" class="care-hero__quote">
          下一位是 {{ nextAnniversary.displayName }}，{{ formatDate(nextAnniversary.date) }}，还有
          {{ nextAnniversary.daysUntil }} 天。
        </p>
        <p v-else class="care-hero__quote">安静的一天，也愿你被好好照顾。</p>
      </div>
    </section>

    <!-- 今日关怀 -->
    <section class="care-section" aria-label="今日关怀">
      <div class="care-section__head">
        <h2 class="care-section__title">今日关怀</h2>
        <span class="care-section__sub">生日与入职纪念</span>
      </div>
      <div v-if="loading" class="care-card-grid">
        <div v-for="i in 2" :key="i" class="care-card">
          <BaseSkeleton width="36px" height="36px" rounded="50%" />
          <BaseSkeleton width="60%" height="14px" />
          <BaseSkeleton width="90%" height="12px" />
        </div>
      </div>
      <div v-else-if="todayCards.length" class="care-card-grid">
        <article v-for="card in todayCards" :key="card.id" class="care-card">
          <BaseAvatar :name="card.displayName" :src="card.avatarUrl" size="md" />
          <div class="care-card__body">
            <p class="care-card__title">
              {{ card.title }}
              <span class="care-card__tag">{{ card.kind === 'birthday' ? '生日' : '入职纪念' }}</span>
            </p>
            <p class="care-card__name">{{ card.displayName }}</p>
            <p v-if="card.message" class="care-card__msg">{{ card.message }}</p>
            <p v-else class="care-card__msg">{{ formatDate(card.date) }}</p>
          </div>
        </article>
      </div>
      <BaseEmpty v-else title="今天没有特别的纪念" desc="但每一天，都值得被温柔以待。" icon="care" />
    </section>

    <!-- 礼包 / 记录 / 管理 -->
    <section class="care-section" aria-label="关怀礼包">
      <BaseTabs v-model="tab" :items="tabs" aria-label="关怀内容" />

      <div v-if="tab === 'packages'" class="care-tab-body">
        <div class="care-section__head">
          <h2 class="care-section__title">关怀礼包</h2>
          <span v-if="monthStats" class="care-section__sub">
            {{ monthStats.month }} 月已发放 · 晚餐 {{ monthStats.dinner }} · 打车 {{ monthStats.taxi }} · 夜宵
            {{ monthStats.nightSnack }}
          </span>
        </div>

        <div v-if="loading" class="care-pkg-grid">
          <div v-for="i in 3" :key="i" class="care-pkg-skeleton">
            <BaseSkeleton width="36px" height="36px" rounded="10px" />
            <BaseSkeleton width="55%" height="14px" />
            <BaseSkeleton width="80%" height="12px" />
            <BaseSkeleton width="100%" height="32px" rounded="8px" />
          </div>
        </div>
        <div v-else-if="loadError" class="care-error" role="alert">
          <p>{{ loadError }}</p>
          <BaseButton variant="ghost" size="sm" @click="loadOverview">重试</BaseButton>
        </div>
        <div v-else-if="packages.length" class="care-pkg-grid">
          <CarePackageCard
            v-for="pkg in packages"
            :key="pkg.id"
            :pkg="pkg"
            :claiming="claimingId === pkg.id"
            :can-claim="canClaimPermission"
            @claim="onClaim"
          />
        </div>
        <BaseEmpty v-else title="今日没有关怀包" desc="未启用的日子，也请好好吃饭。" icon="gift" />
      </div>

      <div v-else-if="tab === 'claims'" class="care-tab-body">
        <div v-if="claims.loading.value" class="care-claim-list">
          <div v-for="i in 3" :key="i" class="care-claim">
            <BaseSkeleton width="50%" height="13px" />
            <BaseSkeleton width="30%" height="12px" />
          </div>
        </div>
        <div v-else-if="claims.error.value" class="care-error" role="alert">
          <p>{{ errorText(claims.error.value) }}</p>
          <BaseButton variant="ghost" size="sm" @click="claims.reload()">重试</BaseButton>
        </div>
        <div v-else-if="claims.items.value.length" class="care-claim-list">
          <article v-for="claim in claims.items.value" :key="claim.id" class="care-claim">
            <div class="care-claim__main">
              <p class="care-claim__name">{{ claim.packageName }}</p>
              <p class="care-claim__meta">{{ formatDate(claim.date) }} · {{ formatDateTime(claim.claimedAt) }}</p>
            </div>
            <span class="care-claim__value">{{ claim.value }}</span>
          </article>
          <div v-if="claims.hasMore.value" class="care-more">
            <BaseButton variant="ghost" size="sm" :loading="claims.loadingMore.value" @click="claims.loadMore()">
              加载更多
            </BaseButton>
          </div>
        </div>
        <BaseEmpty v-else title="还没有领取记录" desc="关怀礼包会在合适的时间出现。" icon="card" />
      </div>

      <div v-else class="care-tab-body">
        <div class="care-section__head">
          <h2 class="care-section__title">礼包管理</h2>
          <span class="care-section__sub">仅管理员可见</span>
        </div>
        <div v-if="adminLoading && !adminLoaded" class="care-claim-list">
          <div v-for="i in 3" :key="i" class="care-claim">
            <BaseSkeleton width="50%" height="13px" />
            <BaseSkeleton width="30%" height="12px" />
          </div>
        </div>
        <div v-else-if="adminPackages.length" class="care-claim-list">
          <article v-for="pkg in adminPackages" :key="pkg.id" class="care-claim">
            <div class="care-claim__main">
              <p class="care-claim__name">
                {{ pkg.name }}
                <span class="care-admin__state" :class="pkg.active ? 'is-on' : 'is-off'">
                  {{ pkg.active ? '启用中' : '已停用' }}
                </span>
              </p>
              <p class="care-claim__meta">
                {{ pkg.value }} · {{ pkg.timeWindow.start }}–{{ pkg.timeWindow.end }} · {{ pkg.id }}
              </p>
            </div>
            <div class="care-admin__actions">
              <BaseButton variant="ghost" size="sm" @click="openEdit(pkg)">编辑</BaseButton>
              <BaseButton variant="ghost" size="sm" @click="toggleActive(pkg)">
                {{ pkg.active ? '停用' : '启用' }}
              </BaseButton>
            </div>
          </article>
        </div>
        <BaseEmpty v-else title="还没有关怀包" desc="新建一个，给加班的夜晚一点暖意。" icon="gift">
          <BaseButton variant="primary" size="sm" @click="openCreate">新建礼包</BaseButton>
        </BaseEmpty>
      </div>
    </section>

    <!-- 管理端编辑弹窗 -->
    <BaseModal v-model:open="modalOpen" :title="editing ? '编辑关怀包' : '新建关怀包'" size="md">
      <div class="care-form">
        <BaseInput v-model="form.id" label="礼包标识" placeholder="pkg_dinner" :disabled="!!editing" />
        <BaseInput v-model="form.name" label="名称" placeholder="晚餐券" />
        <label class="care-form__label">
          <span>类型</span>
          <select v-model="form.type" class="care-form__select" :disabled="!!editing">
            <option v-for="option in typeOptions" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </label>
        <BaseInput v-model="form.value" label="面值" placeholder="25 元" />
        <div class="care-form__row">
          <BaseInput v-model="form.start" label="开始时间" placeholder="20:00" />
          <BaseInput v-model="form.end" label="结束时间" placeholder="23:59" />
        </div>
        <BaseInput v-model="form.description" label="说明" placeholder="20:00 后凭券到食堂领取" />
        <BaseInput v-model="form.sort" label="排序" type="number" placeholder="10" />
        <label class="care-form__check">
          <input v-model="form.active" type="checkbox" />
          <span>启用此关怀包</span>
        </label>
      </div>
      <template #footer="{ close }">
        <BaseButton variant="ghost" @click="close">取消</BaseButton>
        <BaseButton variant="primary" :loading="saving" @click="save">保存</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.care-page {
  padding-bottom: 40px;
}

/* Hero */
.care-hero {
  border-radius: var(--r-lg);
  border: 1px solid #EFDCC6;
  background: linear-gradient(135deg, #FFF8F0 0%, #FBEDDD 55%, #F7E4D0 100%);
  padding: 32px 34px;
  margin-bottom: 28px;
  overflow: hidden;
}

.care-hero__inner {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 120px;
  justify-content: center;
}

.care-hero__inner--split {
  display: grid;
  grid-template-columns: 1fr 190px;
  gap: 24px;
  align-items: center;
}

.care-hero__text {
  min-width: 0;
}

.care-hero__eyebrow {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.14em;
  color: var(--ink-3);
  text-transform: uppercase;
}

.care-hero__title {
  font-family: var(--serif);
  font-size: 30px;
  font-weight: 600;
  line-height: 1.42;
  color: var(--ink);
  margin: 10px 0 8px;
}

.care-hero__quote {
  font-size: 13px;
  line-height: 1.8;
  color: var(--ink-2);
  max-width: 520px;
}

.care-hero__meta {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: var(--ink-3);
}

.care-hero__meta span + span::before {
  content: '·';
  margin-right: 14px;
}

.care-hero__aside {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.care-hero__years {
  font-family: var(--serif);
  font-size: 44px;
  font-weight: 600;
  line-height: 1;
  color: var(--accent);
}

.care-hero__years span {
  font-size: 15px;
  margin-left: 2px;
}

.care-hero__tier {
  font-size: 10.5px;
  padding: 2px 9px;
  border-radius: 999px;
  font-weight: 500;
}

/* Sections */
.care-section {
  margin-bottom: 30px;
}

.care-section__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.care-section__title {
  font-size: 16px;
  font-weight: 600;
  color: var(--ink);
}

.care-section__sub {
  font-size: 12px;
  color: var(--ink-3);
}

.care-tab-body {
  margin-top: 18px;
}

/* 今日关怀 */
.care-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 14px;
}

.care-card {
  display: flex;
  gap: 12px;
  padding: 16px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
  box-shadow: var(--sh-1);
}

.care-card__body {
  min-width: 0;
}

.care-card__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.care-card__tag {
  font-size: 10.5px;
  padding: 1px 7px;
  border-radius: 999px;
  color: var(--olive);
  background: rgba(79, 98, 71, 0.1);
}

.care-card__name {
  margin: 3px 0 4px;
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
}

.care-card__msg {
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--ink-2);
}

/* 礼包 */
.care-pkg-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 14px;
}

.care-pkg-skeleton {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  background: var(--sand);
  border: 1px solid var(--line);
  border-radius: var(--r);
}

/* 领取记录 / 管理列表 */
.care-claim-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.care-claim {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 13px 16px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
}

.care-claim__main {
  min-width: 0;
}

.care-claim__name {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
}

.care-claim__meta {
  margin-top: 3px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.care-claim__value {
  font-size: 13px;
  color: var(--accent);
  white-space: nowrap;
}

.care-admin__state {
  font-size: 10.5px;
  padding: 1px 7px;
  border-radius: 999px;
  font-weight: 400;
}

.care-admin__state.is-on {
  color: var(--olive);
  background: rgba(79, 98, 71, 0.1);
}

.care-admin__state.is-off {
  color: var(--ink-3);
  background: var(--sand);
}

.care-admin__actions {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.care-more {
  display: flex;
  justify-content: center;
  padding: 10px 0;
}

.care-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 16px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
  color: var(--ink-2);
  font-size: 13px;
}

/* 表单 */
.care-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.care-form__row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.care-form__label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--ink-2);
}

.care-form__select {
  height: 36px;
  padding: 0 10px;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--card);
  color: var(--ink);
  font-size: 13px;
}

.care-form__check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--ink-2);
}

@media (max-width: 700px) {
  .care-hero {
    padding: 22px 20px;
  }

  .care-hero__inner--split {
    grid-template-columns: 1fr;
  }

  .care-hero__aside {
    flex-direction: row;
    justify-content: flex-start;
    gap: 14px;
  }

  .care-hero__years {
    font-size: 36px;
  }

  .care-pkg-grid {
    grid-template-columns: 1fr;
  }

  .care-form__row {
    grid-template-columns: 1fr;
  }
}
</style>
