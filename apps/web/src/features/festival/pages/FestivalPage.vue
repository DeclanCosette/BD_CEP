<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '@/api/client';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { useSessionStore } from '@/stores/session';
import {
  claimFestival,
  createBlessing,
  deleteBlessing,
  getCurrentFestival,
  listBlessings,
  updateFestival,
  type FestivalUpdateInput,
} from '../api';
import type { FestivalBlessing, FestivalCurrent } from '../types';
import BlessingWall from '../components/BlessingWall.vue';
import FestivalEditModal from '../components/FestivalEditModal.vue';
import FestivalHero from '../components/FestivalHero.vue';
import FestivalSidebar from '../components/FestivalSidebar.vue';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const session = useSessionStore();
const { can } = usePermission();

const data = ref<FestivalCurrent | null>(null);
const loading = ref(true);
const error = ref('');
const claiming = ref(false);
const submitting = ref(false);
const loadingMore = ref(false);
const editOpen = ref(false);
const saving = ref(false);
const wallRef = ref<InstanceType<typeof BlessingWall> | null>(null);

const canManage = computed(() => can('festival.manage'));
const canCreate = computed(() => can('festival.blessing.create'));
const festivalId = computed(() => (typeof route.query.festival === 'string' ? route.query.festival : undefined));
const festival = computed(() => data.value?.festival ?? null);
const claimStatus = computed(() => data.value?.claim ?? { claimed: false, claimedAt: null, canClaim: false });
const blessingItems = computed(() => data.value?.blessings.items ?? []);
const blessingTotal = computed(() => data.value?.blessings.total ?? 0);
const blessingNextCursor = computed(() => data.value?.blessings.nextCursor ?? null);
const yearList = computed(() => data.value?.yearList ?? []);
const pastList = computed(() => data.value?.past ?? []);
const blessings = computed(() => data.value?.blessings);
const readOnly = computed(() => blessings.value?.readOnly ?? true);

function errorMessage(e: unknown, fallback = '加载失败，请稍后重试'): string {
  return e instanceof ApiError ? e.message : fallback;
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    data.value = await getCurrentFestival({ festival: festivalId.value, limit: 20 });
  } catch (e) {
    error.value = errorMessage(e);
    toast.error(error.value);
  } finally {
    loading.value = false;
  }
}

async function claim() {
  if (!festival.value || claiming.value) return;
  claiming.value = true;
  try {
    const result = await claimFestival(festival.value.id);
    if (data.value) {
      data.value.claim = {
        claimed: true,
        claimedAt: result.claimedAt,
        canClaim: false,
      };
    }
    toast.success('领取成功，福利由 HR/行政线下发放');
  } catch (e) {
    toast.error(errorMessage(e, '领取失败，请稍后重试'));
    if (e instanceof ApiError && e.code === 'FESTIVAL_ALREADY_CLAIMED') {
      if (data.value) data.value.claim = { ...data.value.claim, claimed: true, canClaim: false };
    }
  } finally {
    claiming.value = false;
  }
}

async function submitBlessing(text: string) {
  if (!festival.value || submitting.value) return;
  submitting.value = true;
  try {
    const created = await createBlessing(festival.value.id, text);
    if (data.value) {
      data.value.blessings.items = [created, ...data.value.blessings.items];
      data.value.blessings.total = (data.value.blessings.total ?? 0) + 1;
    }
    wallRef.value?.reset();
    toast.success('祝福已发布');
  } catch (e) {
    toast.error(errorMessage(e, '发布失败，请稍后重试'));
  } finally {
    submitting.value = false;
  }
}

async function removeBlessing(id: string) {
  try {
    await deleteBlessing(id);
    if (data.value) {
      data.value.blessings.items = data.value.blessings.items.filter((item: FestivalBlessing) => item.id !== id);
      data.value.blessings.total = Math.max(0, (data.value.blessings.total ?? 1) - 1);
    }
    toast.success('已删除');
  } catch (e) {
    toast.error(errorMessage(e, '删除失败，请稍后重试'));
  }
}

async function loadMore() {
  if (!festival.value || !data.value || loadingMore.value) return;
  const cursor = data.value.blessings.nextCursor;
  if (!cursor) return;
  loadingMore.value = true;
  try {
    const page = await listBlessings(festival.value.id, cursor, 20);
    const known = new Set(data.value.blessings.items.map((item) => item.id));
    data.value.blessings.items = [
      ...data.value.blessings.items,
      ...page.items.filter((item) => !known.has(item.id)),
    ];
    data.value.blessings.nextCursor = page.nextCursor ?? null;
  } catch (e) {
    toast.error(errorMessage(e, '加载更多失败'));
  } finally {
    loadingMore.value = false;
  }
}

async function saveFestival(payload: FestivalUpdateInput) {
  if (!festival.value || saving.value) return;
  saving.value = true;
  try {
    await updateFestival(festival.value.id, payload);
    toast.success('节日信息已更新');
    editOpen.value = false;
    await load();
  } catch (e) {
    toast.error(errorMessage(e, '保存失败，请稍后重试'));
  } finally {
    saving.value = false;
  }
}

function selectFestival(id: string) {
  if (id === festival.value?.id) return;
  void router.replace({ query: { ...route.query, festival: id } });
}

watch(
  () => route.query.festival,
  () => void load(),
);

onMounted(load);
</script>

<template>
  <div class="festival-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">节日关怀</p>
        <h1 class="page-title">节气、节日、纪念日</h1>
        <p class="page-desc">该放假放假，该吃汤圆吃汤圆。</p>
      </div>
      <div v-if="canManage && festival" class="page-head__actions">
        <BaseButton variant="ghost" size="sm" @click="editOpen = true">
          <BaseIcon name="edit" :size="14" />
          编辑节日
        </BaseButton>
      </div>
    </header>

    <div v-if="loading" class="stack">
      <div class="paper paper--festival fes-skeleton">
        <BaseSkeleton height="26px" width="120px" />
        <BaseSkeleton height="42px" width="220px" style="margin-top: 14px" />
        <BaseSkeleton height="16px" width="80%" style="margin-top: 18px" />
        <BaseSkeleton height="46px" width="150px" style="margin-top: 18px" />
      </div>
      <div class="split">
        <div class="card card--pad stack">
          <BaseSkeleton v-for="i in 3" :key="i" height="48px" />
        </div>
        <div class="stack">
          <BaseSkeleton height="140px" rounded="14px" />
          <BaseSkeleton height="120px" rounded="14px" />
        </div>
      </div>
    </div>

    <div v-else-if="error" class="card card--pad">
      <div class="empty">
        <span class="empty__icon"><BaseIcon name="info" :size="20" /></span>
        <p class="empty__title">节日内容暂时加载失败</p>
        <p class="empty__desc">{{ error }}</p>
        <BaseButton variant="ghost" size="sm" style="margin-top: 10px" @click="load">重新加载</BaseButton>
      </div>
    </div>

    <template v-else>
      <FestivalHero
        :festival="festival"
        :claim="claimStatus"
        :can-claim="can('festival.claim')"
        :claiming="claiming"
        @claim="claim"
      />

      <div class="split">
        <BlessingWall
          ref="wallRef"
          :items="blessingItems"
          :total="blessingTotal"
          :read-only="readOnly"
          :can-create="canCreate"
          :submitting="submitting"
          :has-more="!!blessingNextCursor"
          :loading-more="loadingMore"
          :current-user-id="session.user?.id ?? null"
          :current-user-name="session.user?.name ?? null"
          @submit="submitBlessing"
          @remove="removeBlessing"
          @more="loadMore"
        />

        <FestivalSidebar
          :year-list="yearList"
          :past="pastList"
          :active-id="festival?.id ?? null"
          @select="selectFestival"
        />
      </div>
    </template>

    <FestivalEditModal
      v-if="festival"
      v-model:open="editOpen"
      :festival="festival"
      :saving="saving"
      @save="saveFestival"
    />
  </div>
</template>

<style scoped>
.festival-page {
  padding-bottom: 20px;
}

.fes-skeleton {
  padding: 34px 36px;
}

@media (max-width: 980px) {
  .festival-page :deep(.split) {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
