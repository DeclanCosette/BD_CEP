<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { useInfiniteList } from '@/composables/useInfinite';
import { formatDate, formatDateTime } from '@/lib/date';
import { ApiError } from '@/api/client';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSelect from '@/components/base/BaseSelect.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTabs from '@/components/base/BaseTabs.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import CardFace from '../components/CardFace.vue';
import CardFlip from '../components/CardFlip.vue';
import { CARD_THEME_FALLBACKS, themeImageUrl } from '../themeImage';
import {
  CARD_BOXES,
  CARD_TAGS,
  PLACE_LABELS,
  getCard,
  issueCard,
  listCards,
  listThemes,
  redeemCard,
  searchRecipients,
  tagLabel,
  verifyCard,
  type Card,
  type CardBox,
  type CardDetail,
  type CardListResponse,
  type CardTag,
  type CardTheme,
  type CardUser,
  type CardVerification,
  type RedeemPlace,
  type TopRecipient,
  type VerifyReason,
} from '../api';

const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const { can } = usePermission();
const toast = useToast();

const BOX_TABS: Array<{ key: CardBox; label: string }> = [
  { key: 'received', label: '收到的' },
  { key: 'sent', label: '发出的' },
  { key: 'all', label: '全部' },
  { key: 'pending', label: '待兑换' },
];

function normalizeBox(value: unknown): CardBox {
  return typeof value === 'string' && (CARD_BOXES as readonly string[]).includes(value)
    ? (value as CardBox)
    : 'received';
}

const box = ref<CardBox>(normalizeBox(route.query.box));
const stats = ref<CardListResponse['stats'] | null>(null);
const topRecipients = ref<TopRecipient[] | null>(null);
const total = ref<number | null>(null);

const boxTab = computed<string>({
  get: () => box.value,
  set: (value) => changeBox(normalizeBox(value)),
});

function fetchPage(cursor?: string): Promise<CardListResponse> {
  return listCards({ box: box.value, cursor, limit: 20 }).then((page) => {
    if (!cursor) {
      stats.value = page.stats ?? null;
      topRecipients.value = page.topRecipients ?? [];
      total.value = page.total ?? null;
    }
    return page;
  });
}

const list = useInfiniteList<Card>(fetchPage, { immediate: false });

async function load(reset = true) {
  if (reset) await list.reload();
  else await list.loadMore();
}

function changeBox(next: CardBox) {
  if (box.value === next) return;
  box.value = next;
  void router.replace({
    query: { ...route.query, box: next === 'received' ? undefined : next },
  });
}

watch(
  () => route.query.box,
  (value) => {
    const next = normalizeBox(value);
    if (next !== box.value) box.value = next;
  },
);

watch(box, () => void load(true), { immediate: true });

const forbidden = computed(
  () => list.error.value instanceof ApiError && list.error.value.status === 403,
);

const statsLoading = computed(() => list.loading.value && !stats.value);

const heroStats = computed(() => [
  { label: '本月送出', value: stats.value ? stats.value.sentThisMonth : '—' },
  { label: '我收到的', value: stats.value ? stats.value.receivedTotal : '—' },
  { label: '待兑换', value: stats.value ? stats.value.pendingRedeem : '—' },
  { label: '已兑换', value: stats.value ? stats.value.redeemedTotal : '—' },
]);

const showRank = computed(() => !(list.error.value && !topRecipients.value));

const emptyCopy = computed(() => {
  switch (box.value) {
    case 'sent':
      return '还没有发出的卡。写一张给同事，把具体的感谢说出来。';
    case 'all':
      return '这里还没有卡。写一张给同事，或者去「收到的」里等等。';
    case 'pending':
      return '没有待兑换的卡。收到的卡都在这里等你到前台或咖啡吧兑换。';
    default:
      return '这里还没有卡。写一张给同事，或者在「收到的」里等等。';
  }
});

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : '加载失败，请稍后重试';
}

// ---------------------------------------------------------------- 主题 / 写卡

const themes = ref<CardTheme[]>([]);
const themesLoading = ref(false);
const themesError = ref('');
const brokenThemes = reactive<Record<string, boolean>>({});

const fanBroken = reactive<Record<string, boolean>>({});

const fanThemes = computed(() => {
  if (themes.value.length) {
    return themes.value.slice(0, 4).map((theme, index) => ({
      key: theme.code || `theme-${index}`,
      name: theme.name,
      image: themeImageUrl(theme),
      color: theme.color,
      deep: theme.deep,
    }));
  }
  return CARD_THEME_FALLBACKS.map((theme) => ({
    key: theme.code,
    name: theme.name,
    image: theme.image as string | null,
    color: theme.color,
    deep: theme.deep,
  }));
});

async function loadThemes() {
  if (themes.value.length || themesLoading.value) return;
  themesLoading.value = true;
  themesError.value = '';
  try {
    const result = await listThemes();
    themes.value = result.items;
    if (composerOpen.value && !draft.themeId) draft.themeId = result.items[0]?.id ?? '';
  } catch (error) {
    themesError.value = errorText(error);
  } finally {
    themesLoading.value = false;
  }
}

const composerOpen = ref(false);
const composerSaving = ref(false);
const composerErrors = reactive<Record<string, string>>({});

const draft = reactive({
  themeId: '',
  message: '',
  tag: 'professional' as CardTag,
});

const recipientQuery = ref('');
const recipientResults = ref<CardUser[]>([]);
const recipientLoading = ref(false);
const selectedRecipient = ref<CardUser | null>(null);
let searchTimer: ReturnType<typeof setTimeout> | null = null;

async function runRecipientSearch(text: string) {
  recipientLoading.value = true;
  try {
    const result = await searchRecipients(text);
    recipientResults.value = result.items.filter((user) => user.id !== session.user?.id);
  } catch {
    recipientResults.value = [];
  } finally {
    recipientLoading.value = false;
  }
}

watch(recipientQuery, (value) => {
  if (searchTimer) clearTimeout(searchTimer);
  if (selectedRecipient.value) {
    if (value === selectedRecipient.value.name) return;
    selectedRecipient.value = null;
  }
  const text = value.trim();
  if (!text) {
    recipientResults.value = [];
    recipientLoading.value = false;
    return;
  }
  searchTimer = setTimeout(() => void runRecipientSearch(text), 300);
});

function pickRecipient(user: CardUser) {
  selectedRecipient.value = user;
  recipientQuery.value = user.name;
  recipientResults.value = [];
  if (searchTimer) clearTimeout(searchTimer);
}

function openComposer() {
  for (const key of Object.keys(composerErrors)) delete composerErrors[key];
  draft.themeId = themes.value[0]?.id ?? '';
  draft.message = '';
  draft.tag = 'professional';
  recipientQuery.value = '';
  recipientResults.value = [];
  selectedRecipient.value = null;
  composerOpen.value = true;
  void loadThemes();
}

function validateComposer(): boolean {
  for (const key of Object.keys(composerErrors)) delete composerErrors[key];
  if (!draft.themeId) composerErrors.theme = '请选择一张卡面';
  if (!selectedRecipient.value) composerErrors.recipient = '请选择收卡人';
  const message = draft.message.trim();
  if (!message) composerErrors.message = '写一件具体的事，比写十个形容词更有用';
  else if (message.length > 120) composerErrors.message = '留言最多 120 字';
  return Object.keys(composerErrors).length === 0;
}

async function submitCard() {
  if (composerSaving.value || !validateComposer()) return;
  composerSaving.value = true;
  try {
    await issueCard({
      themeId: draft.themeId,
      toUserId: selectedRecipient.value!.id,
      message: draft.message.trim(),
      tag: draft.tag,
    });
    composerOpen.value = false;
    toast.success('已送出，兑换码已生成');
    await load(true);
  } catch (error) {
    const message = errorText(error);
    if (error instanceof ApiError && error.code === 'CARD_SELF_NOT_ALLOWED') {
      composerErrors.recipient = '不能发卡给自己';
    } else if (error instanceof ApiError && error.code === 'CARD_DAILY_LIMIT_REACHED') {
      composerErrors.message = '今天已经写了 10 张，明天再来';
    } else if (error instanceof ApiError && error.code === 'CARD_THEME_INACTIVE') {
      composerErrors.theme = '这张卡面已停用，换一张吧';
    }
    toast.error(message);
  } finally {
    composerSaving.value = false;
  }
}

// ------------------------------------------------------------------ 翻卡详情

const detailOpen = ref(false);
const detail = ref<CardDetail | null>(null);
const detailId = ref<string | null>(null);
const detailLoading = ref(false);
const detailError = ref('');
const detailFlipped = ref(false);
const selfRedeeming = ref(false);

async function openDetail(id: string) {
  detailOpen.value = true;
  detailId.value = id;
  detail.value = null;
  detailError.value = '';
  detailFlipped.value = false;
  detailLoading.value = true;
  try {
    detail.value = await getCard(id);
  } catch (error) {
    detailError.value = errorText(error);
  } finally {
    detailLoading.value = false;
  }
}

watch(detailOpen, (open) => {
  if (!open) detailFlipped.value = false;
});

const detailRevealCode = computed(() => {
  if (!detail.value) return false;
  return detail.value.isRecipient || detail.value.from.id === session.user?.id;
});

const detailStatusText = computed(() => {
  if (!detail.value) return '';
  if (detail.value.status === 'redeemed') return '已兑换';
  if (detail.value.status === 'expired') return '已过期';
  return '待兑换 · 凭码到前台或咖啡吧';
});

async function selfRedeem() {
  if (!detail.value || selfRedeeming.value) return;
  selfRedeeming.value = true;
  try {
    await redeemCard(detail.value.id, { channel: 'self', place: 'self' });
    toast.success('已标记兑换，卡面留给你，兑换码作废');
    detail.value = await getCard(detail.value.id);
    await load(true);
  } catch (error) {
    toast.error(errorText(error));
  } finally {
    selfRedeeming.value = false;
  }
}

// -------------------------------------------------------------------- 核销台

const redeemOpen = ref(false);
const redeemCode = ref('');
const verifying = ref(false);
const verifyError = ref('');
const verification = ref<CardVerification | null>(null);
const redeemPlace = ref<string>('front_desk');
const redeeming = ref(false);

const REASON_TEXT: Record<VerifyReason, string> = {
  ok: '',
  not_found: '兑换码不存在，请核对后重试',
  already_redeemed: '这张卡已经兑换过了',
  expired: '这张卡已过期，请联系 HR',
  self_not_allowed: '不能核销自己的卡',
};

const normalizedCode = computed(() => redeemCode.value.replace(/\s+/g, '').toUpperCase());
const codeReady = computed(() => normalizedCode.value.length >= 6 && normalizedCode.value.length <= 16);

const placeOptions = [
  { value: 'front_desk', label: PLACE_LABELS.front_desk },
  { value: 'coffee_bar', label: PLACE_LABELS.coffee_bar },
];

function openRedeem() {
  redeemCode.value = '';
  verification.value = null;
  verifyError.value = '';
  redeemPlace.value = 'front_desk';
  redeemOpen.value = true;
}

async function verify() {
  if (!codeReady.value || verifying.value) return;
  verifying.value = true;
  verifyError.value = '';
  verification.value = null;
  try {
    const result = await verifyCard(normalizedCode.value);
    verification.value = result;
    if (!result.valid) verifyError.value = REASON_TEXT[result.reason] || '这张卡暂不可核销';
  } catch (error) {
    verifyError.value = errorText(error);
  } finally {
    verifying.value = false;
  }
}

async function confirmRedeem() {
  if (!verification.value?.valid || !verification.value.card || redeeming.value) return;
  redeeming.value = true;
  verifyError.value = '';
  try {
    const result = await redeemCard(verification.value.card.id, {
      channel: 'counter',
      place: redeemPlace.value as RedeemPlace,
      code: normalizedCode.value,
    });
    toast.success(`已标记兑换 · ${result.card.to.name}（${result.card.to.dept || '未填部门'}）`);
    redeemOpen.value = false;
    await load(true);
  } catch (error) {
    verifyError.value = errorText(error);
  } finally {
    redeeming.value = false;
  }
}

watch(redeemCode, () => {
  verification.value = null;
  verifyError.value = '';
});

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer);
});

void loadThemes();
</script>

<template>
  <div class="cards-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">文化 · 点赞卡</p>
        <h1 class="page-title">点赞卡</h1>
        <p class="page-desc">
          把一句具体的感谢写在卡上。线上送出，线下到前台或咖啡吧换实体卡。
        </p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="can('cards.redeem')" variant="ghost" @click="openRedeem">
          <BaseIcon name="card" :size="16" />
          核销
        </BaseButton>
        <BaseButton v-if="can('cards.issue')" variant="primary" @click="openComposer">
          <BaseIcon name="plus" :size="16" />
          送出一张卡
        </BaseButton>
      </div>
    </header>

    <section v-if="!forbidden" class="card-hero" aria-label="点赞卡介绍">
      <div class="card-hero__left">
        <span class="card-hero__eyebrow">线上送出 · 线下交换</span>
        <h1 class="card-hero__title">一句具体的感谢，<br />比十句「辛苦了」有用。</h1>
        <p class="card-hero__desc">
          四张卡对应四种被看见的方式：专业、创新、客户、协同。写上 TO 和 FROM，它会变成一张可以递到手里的卡。
        </p>
        <div class="card-hero__actions">
          <BaseButton v-if="can('cards.issue')" variant="primary" @click="openComposer">
            <BaseIcon name="edit" :size="16" />
            写一张卡
          </BaseButton>
          <RouterLink to="/care" class="btn btn--ghost card-hero__ghost">
            <BaseIcon name="gift" :size="16" />
            去关怀中心
          </RouterLink>
        </div>
        <div class="card-hero__stats">
          <div v-for="item in heroStats" :key="item.label" class="card-hero__stat">
            <BaseSkeleton v-if="statsLoading" width="42px" height="22px" rounded="6px" />
            <b v-else>{{ item.value }}</b>
            <span>{{ item.label }}</span>
          </div>
        </div>
      </div>
      <div class="card-fan" aria-label="四张主题卡面">
        <template v-for="(item, index) in fanThemes" :key="item.key">
          <img
            v-if="item.image && !fanBroken[item.key]"
            class="fan-card"
            :class="`fan-${index}`"
            :src="item.image"
            :alt="`${item.name}卡`"
            loading="lazy"
            @error="fanBroken[item.key] = true"
          />
          <span
            v-else
            class="fan-card fan-card--fallback"
            :class="`fan-${index}`"
            :style="{ background: item.color, color: item.deep }"
            role="img"
            :aria-label="`${item.name}卡`"
          >
            {{ item.name }}
          </span>
        </template>
      </div>
    </section>

    <div class="cards-box">
      <BaseTabs v-model="boxTab" :items="BOX_TABS" aria-label="卡片箱体" />
      <span class="cards-box__count">{{ total ?? list.items.value.length }} 张</span>
    </div>

    <div v-if="forbidden" class="card cards-state">
      <BaseEmpty title="没有访问权限" desc="点赞卡仅对收发双方可见。" icon="lock" />
    </div>

    <div v-else-if="list.error.value" class="card cards-state" role="alert">
      <p class="cards-state__error">{{ errorText(list.error.value) }}</p>
      <BaseButton size="sm" @click="load(true)">重试</BaseButton>
    </div>

    <div v-else-if="list.loading.value" class="cards-wall">
      <div v-for="i in 6" :key="i" class="cards-wall__skeleton">
        <BaseSkeleton height="258px" rounded="var(--r)" />
        <BaseSkeleton width="70%" height="12px" />
        <BaseSkeleton width="50%" height="10px" />
      </div>
    </div>

    <div v-else-if="list.items.value.length === 0" class="card cards-state">
      <BaseEmpty title="这里还没有卡" :desc="emptyCopy" icon="card">
        <BaseButton
          v-if="can('cards.issue')"
          size="sm"
          variant="primary"
          style="margin-top: 6px"
          @click="openComposer"
        >
          写一张卡
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else class="cards-wall">
      <button
        v-for="card in list.items.value"
        :key="card.id"
        type="button"
        class="cards-wall__item"
        :aria-label="`打开 ${card.theme?.name ?? '点赞卡'} 卡，来自 ${card.from.name}，发给 ${card.to.name}`"
        @click="openDetail(card.id)"
      >
        <CardFace :card="card" />
      </button>

      <div v-if="list.hasMore.value" class="cards-wall__more">
        <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="load(false)">
          加载更多
        </BaseButton>
      </div>
    </div>

    <section
      v-if="!forbidden"
      class="cards-extra"
      :class="{ 'cards-extra--single': !showRank }"
      aria-label="点赞卡辅助信息"
    >
      <div v-if="showRank" class="card cards-extra__card">
        <h3 class="cards-extra__title">收到最多的人</h3>
        <div v-if="list.loading.value && topRecipients === null" class="card-rank">
          <div v-for="i in 5" :key="i" class="card-rank__row">
            <BaseSkeleton width="20px" height="20px" rounded="6px" />
            <BaseSkeleton width="26px" height="26px" rounded="50%" />
            <BaseSkeleton width="60%" height="12px" />
            <BaseSkeleton width="32px" height="12px" />
          </div>
        </div>
        <div v-else-if="topRecipients && topRecipients.length" class="card-rank">
          <div v-for="(item, index) in topRecipients.slice(0, 5)" :key="item.user.id" class="card-rank__row">
            <i class="card-rank__rk" :class="{ 'is-top': index < 3 }">{{ index + 1 }}</i>
            <BaseAvatar :name="item.user.name" :src="item.user.avatarUrl" :seed="item.user.id" size="sm" />
            <span class="card-rank__who">
              <b>{{ item.user.name }}</b>
              <em>{{ item.user.dept || '未填部门' }}</em>
            </span>
            <strong>{{ item.receivedCount }} 张</strong>
          </div>
        </div>
        <p v-else class="cards-extra__empty">还没有排行数据</p>
      </div>

      <div class="card cards-extra__card">
        <h3 class="cards-extra__title">线下怎么换</h3>
        <ol class="swap-steps">
          <li>
            <i>1</i>
            <span>收到卡后，凭卡片上的兑换码到前台或咖啡吧</span>
          </li>
          <li>
            <i>2</i>
            <span>选一张实体卡带走，或者换一杯咖啡</span>
          </li>
          <li>
            <i>3</i>
            <span>前台核销，卡面留给你，兑换码作废</span>
          </li>
        </ol>
        <div class="swap-note">
          <BaseIcon name="mapPin" :size="14" />
          <span>前台 工作日 9:00—18:00 · 咖啡吧 10:00—20:00</span>
        </div>
      </div>
    </section>

    <!-- 翻卡详情 -->
    <BaseModal v-model:open="detailOpen" title="这张卡" size="sm" labelled-by="card-detail-title">
      <div v-if="detailLoading" class="detail-loading">
        <div class="detail-loading__card">
          <BaseSkeleton width="100%" height="100%" rounded="14px" />
        </div>
        <BaseSkeleton width="60%" height="12px" />
      </div>
      <div v-else-if="detailError" class="detail-error">
        <p>{{ detailError }}</p>
        <BaseButton size="sm" @click="detailId && openDetail(detailId)">重试</BaseButton>
      </div>
      <div v-else-if="detail" class="detail">
        <CardFlip
          :card="detail"
          :reveal-code="detailRevealCode"
          :flipped="detailFlipped"
          @toggle="detailFlipped = !detailFlipped"
        />
        <div class="detail__meta">
          <div class="detail__row">
            <span class="detail__label">状态</span>
            <BaseChip :tone="detail.status === 'issued' ? 'gold' : 'olive'">{{ detailStatusText }}</BaseChip>
          </div>
          <div class="detail__row">
            <span class="detail__label">标签</span>
            <span>{{ tagLabel(detail.tag) }}</span>
          </div>
          <div class="detail__row">
            <span class="detail__label">有效期至</span>
            <span>{{ detail.expiresAt ? formatDate(detail.expiresAt) : '—' }}</span>
          </div>
          <div v-if="detail.redemption" class="detail__row">
            <span class="detail__label">核销</span>
            <span>
              {{ formatDateTime(detail.redemption.createdAt) }} ·
              {{ PLACE_LABELS[detail.redemption.place] }}
            </span>
          </div>
        </div>
      </div>
      <template #footer>
        <BaseButton variant="ghost" @click="detailOpen = false">关闭</BaseButton>
        <BaseButton v-if="detail" variant="ghost" @click="detailFlipped = !detailFlipped">
          <BaseIcon name="refresh" :size="14" />
          翻面
        </BaseButton>
        <BaseButton
          v-if="detail && detail.isRecipient && detail.canRedeem"
          variant="primary"
          :loading="selfRedeeming"
          @click="selfRedeem"
        >
          标记已兑换
        </BaseButton>
      </template>
    </BaseModal>

    <!-- 写卡 -->
    <BaseModal v-model:open="composerOpen" title="写一张点赞卡" labelled-by="card-send-title">
      <form class="send" @submit.prevent="submitCard">
        <div class="send__block">
          <p class="send__label">选一张卡</p>
          <div v-if="themesLoading" class="send__themes">
            <div v-for="i in 4" :key="i" class="send__theme-skeleton">
              <BaseSkeleton width="100%" height="100%" rounded="10px" />
            </div>
          </div>
          <p v-else-if="themesError" class="send__error">{{ themesError }}</p>
          <div v-else class="send__themes">
            <button
              v-for="theme in themes"
              :key="theme.id"
              type="button"
              class="send__theme"
              :class="{ 'is-active': draft.themeId === theme.id }"
              :style="{ '--swatch': theme.color, '--swatch-deep': theme.deep }"
              :aria-label="`选择${theme.name}卡`"
              :aria-pressed="draft.themeId === theme.id"
              @click="draft.themeId = theme.id"
            >
              <img
                v-if="themeImageUrl(theme) && !brokenThemes[theme.id]"
                :src="themeImageUrl(theme) ?? ''"
                :alt="`${theme.name}卡`"
                @error="brokenThemes[theme.id] = true"
              />
              <span v-else class="send__theme-fallback" aria-hidden="true" />
              <span class="send__theme-name">{{ theme.name }}</span>
            </button>
          </div>
          <p v-if="composerErrors.theme" class="send__error">{{ composerErrors.theme }}</p>
        </div>

        <div class="send__block">
          <p class="send__label">收卡人</p>
          <div class="send__recipient">
            <BaseInput
              v-model="recipientQuery"
              placeholder="输入姓名或部门搜索"
              autocomplete="off"
            />
            <span v-if="recipientLoading" class="send__hint">搜索中…</span>
            <ul v-if="recipientResults.length" class="send__results">
              <li v-for="user in recipientResults" :key="user.id">
                <button type="button" class="send__result" @click="pickRecipient(user)">
                  <span class="send__result-name">{{ user.name }}</span>
                  <span class="send__result-dept">{{ user.dept || '未填部门' }}</span>
                </button>
              </li>
            </ul>
            <p v-if="selectedRecipient" class="send__hint">
              已选择：{{ selectedRecipient.name }} · {{ selectedRecipient.dept || '未填部门' }}
            </p>
          </div>
          <p v-if="composerErrors.recipient" class="send__error">{{ composerErrors.recipient }}</p>
        </div>

        <div class="send__block">
          <p class="send__label">想对 TA 说</p>
          <BaseTextarea
            v-model="draft.message"
            :maxlength="120"
            :rows="4"
            placeholder="写一件具体的事，比写十个形容词更有用。"
            :error="composerErrors.message"
          />
        </div>

        <div class="send__block">
          <p class="send__label">这张卡关于</p>
          <div class="send__tags">
            <button
              v-for="tag in CARD_TAGS"
              :key="tag"
              type="button"
              class="send__tag"
              :class="{ 'is-active': draft.tag === tag }"
              @click="draft.tag = tag"
            >
              {{ tagLabel(tag) }}
            </button>
          </div>
        </div>
      </form>
      <template #footer>
        <BaseButton variant="ghost" @click="composerOpen = false">取消</BaseButton>
        <BaseButton variant="primary" :loading="composerSaving" @click="submitCard">送出</BaseButton>
      </template>
    </BaseModal>

    <!-- 核销 -->
    <BaseModal v-model:open="redeemOpen" title="核销点赞卡" size="sm" labelled-by="card-redeem-title">
      <div class="redeem">
        <p class="redeem__desc">输入或扫描卡面兑换码，核对收卡人后再确认核销。</p>
        <div class="redeem__input">
          <BaseInput
            v-model="redeemCode"
            placeholder="PEN-XXXX"
            autocomplete="off"
            inputmode="text"
            @keyup.enter="verify"
          />
          <BaseButton variant="soft" :loading="verifying" :disabled="!codeReady" @click="verify">
            校验
          </BaseButton>
        </div>

        <p v-if="verifyError" class="redeem__error" role="alert">{{ verifyError }}</p>

        <div v-if="verification?.card" class="redeem__card">
          <p class="redeem__name">TO {{ verification.card.toName }} · {{ verification.card.toDept || '未填部门' }}</p>
          <p class="redeem__line">卡面：{{ verification.card.themeName ?? '点赞卡' }}</p>
          <p class="redeem__line">
            状态：{{ verification.card.status === 'issued' ? '待兑换' : verification.card.status === 'redeemed' ? '已兑换' : '已过期' }}
            <template v-if="verification.card.redeemedAt">
              · {{ formatDateTime(verification.card.redeemedAt) }}
              <template v-if="verification.card.redeemedPlace">
                · {{ PLACE_LABELS[verification.card.redeemedPlace] }}
              </template>
            </template>
          </p>
        </div>

        <div v-if="verification?.valid" class="redeem__place">
          <p class="send__label">核销地点</p>
          <BaseSelect v-model="redeemPlace" :options="placeOptions" />
        </div>
      </div>
      <template #footer>
        <BaseButton variant="ghost" @click="redeemOpen = false">取消</BaseButton>
        <BaseButton
          variant="primary"
          :disabled="!verification?.valid"
          :loading="redeeming"
          @click="confirmRedeem"
        >
          确认核销
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.cards-page {
  display: flex;
  flex-direction: column;
}

.card-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: 20px;
  align-items: center;
  margin-bottom: 18px;
  padding: 34px 34px 30px;
  border: 1px solid var(--card-hero-line);
  border-radius: var(--r-lg);
  background: linear-gradient(
    120deg,
    var(--card-hero-paper-1) 0%,
    var(--card-hero-paper-2) 55%,
    var(--card-hero-paper-3) 100%
  );
  overflow: hidden;
}

.card-hero__left {
  position: relative;
  z-index: 1;
  min-width: 0;
}

.card-hero__eyebrow {
  display: inline-block;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--card-hero-sub);
}

.card-hero__title {
  margin: 12px 0 10px;
  font-family: var(--serif);
  font-size: 30px;
  font-weight: 600;
  line-height: 1.42;
  letter-spacing: 0.01em;
  color: var(--card-hero-ink);
}

.card-hero__desc {
  margin: 0;
  max-width: 460px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--card-hero-sub);
}

.card-hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 18px;
}

.card-hero__ghost {
  background: rgba(255, 255, 255, 0.78);
  text-decoration: none;
}

.card-hero__ghost:hover {
  background: var(--card);
}

.card-hero__stats {
  display: flex;
  flex-wrap: wrap;
  gap: 26px;
  margin-top: 24px;
}

.card-hero__stat {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.card-hero__stat b {
  font-family: var(--serif);
  font-size: 22px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--accent-d);
}

.card-hero__stat span {
  font-size: 11.5px;
  color: var(--card-meta);
}

.card-fan {
  position: relative;
  height: 300px;
}

.fan-card {
  position: absolute;
  top: 6px;
  left: 15%;
  width: 40%;
  aspect-ratio: 2 / 3;
  object-fit: cover;
  border-radius: 10px;
  border: 3px solid var(--card);
  box-shadow: 0 18px 34px -18px rgba(60, 40, 24, 0.55);
  transition: transform 0.35s ease;
}

.fan-card--fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 15px;
  letter-spacing: 0.08em;
}

.fan-0 {
  transform: rotate(-12deg);
  z-index: 1;
}

.fan-1 {
  transform: rotate(-4deg) translate(15%, 8px);
  z-index: 2;
}

.fan-2 {
  transform: rotate(5deg) translate(29%, 14px);
  z-index: 3;
}

.fan-3 {
  transform: rotate(13deg) translate(43%, 22px);
  z-index: 2;
}

.card-hero:hover .fan-0 {
  transform: rotate(-15deg) translateY(-5px);
}

.card-hero:hover .fan-1 {
  transform: rotate(-6deg) translate(14%, 4px);
}

.card-hero:hover .fan-2 {
  transform: rotate(7deg) translate(31%, 9px);
}

.card-hero:hover .fan-3 {
  transform: rotate(16deg) translate(46%, 16px);
}

.cards-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.cards-box__count {
  font-size: 12px;
  color: var(--ink-3);
  white-space: nowrap;
}

.cards-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 28px 20px;
  text-align: center;
}

.cards-state__error {
  color: var(--bad-text);
  font-size: 13px;
}

.cards-wall {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(172px, 1fr));
  gap: 18px;
}

.cards-wall__item {
  display: block;
  width: 100%;
  min-width: 0;
  padding: 0;
  text-align: left;
  border-radius: var(--r);
}

.cards-wall__item:hover :deep(.card-face__art) {
  transform: translateY(-3px);
  box-shadow: 0 18px 32px -18px rgba(60, 40, 24, 0.6);
}

.cards-wall__item:hover :deep(.card-face__img) {
  transform: scale(1.03);
}

.cards-wall__item:active :deep(.card-face__art) {
  transform: scale(0.995);
}

.cards-wall__skeleton {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cards-wall__more {
  grid-column: 1 / -1;
  display: flex;
  justify-content: center;
  padding: 12px 0;
}

/* ---------------- 辅助两栏 ---------------- */
.cards-extra {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-top: 26px;
}

.cards-extra--single {
  grid-template-columns: minmax(0, 1fr);
}

.cards-extra__card {
  min-width: 0;
  padding: 22px 24px;
}

.cards-extra__title {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
}

.cards-extra__empty {
  margin: 0;
  padding: 8px 0;
  font-size: 12.5px;
  color: var(--ink-3);
}

.card-rank {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.card-rank__row {
  display: grid;
  grid-template-columns: 20px 26px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 7px 0;
  border-bottom: 1px solid var(--line-soft);
}

.card-rank__row:last-child {
  border-bottom: none;
}

.card-rank__row :deep(.avatar) {
  width: 26px;
  height: 26px;
  font-size: 11px;
}

.card-rank__rk {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  background: var(--bg);
  color: var(--ink-3);
  font-size: 11px;
  font-style: normal;
}

.card-rank__rk.is-top {
  background: var(--accent-soft);
  color: var(--accent-d);
  font-weight: 600;
}

.card-rank__who {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.35;
}

.card-rank__who b {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-rank__who em {
  font-size: 11px;
  font-style: normal;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-rank__row strong {
  font-size: 12px;
  font-weight: 600;
  color: var(--accent-d);
  white-space: nowrap;
}

.swap-steps {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.swap-steps li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.swap-steps i {
  flex: 0 0 20px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  margin-top: 1px;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent-d);
  font-size: 11px;
  font-style: normal;
}

.swap-steps span {
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--ink-2);
}

.swap-note {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--line);
  font-size: 11.5px;
  color: var(--ink-3);
}

/* ---------------- 详情 ---------------- */
.detail-loading,
.detail-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 8px 0 16px;
}

.detail-loading__card {
  width: min(268px, 100%);
  aspect-ratio: 2 / 3;
}

.detail-loading__card :deep(.skeleton-wrap) {
  height: 100%;
}

.detail-error {
  color: var(--bad-text);
  font-size: 13px;
}

.detail {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.detail__meta {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12.5px;
  color: var(--ink-2);
}

.detail__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.detail__label {
  color: var(--ink-3);
}

/* ---------------- 写卡 ---------------- */
.send {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.send__block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.send__label {
  font-size: 13px;
  font-weight: 500;
  color: var(--ink-2);
}

.send__themes {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.send__theme-skeleton {
  aspect-ratio: 2 / 3;
}

.send__theme-skeleton :deep(.skeleton-wrap) {
  height: 100%;
}

.send__theme {
  position: relative;
  display: block;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 10px;
  overflow: hidden;
  background: var(--sand);
  opacity: 0.62;
  transition: opacity 0.18s ease, border-color 0.18s ease, transform 0.18s ease;
}

.send__theme:hover {
  opacity: 0.88;
  transform: translateY(-1px);
}

.send__theme.is-active {
  opacity: 1;
  border-color: var(--accent);
}

.send__theme img {
  display: block;
  width: 100%;
  aspect-ratio: 2 / 3;
  object-fit: cover;
}

.send__theme-fallback {
  display: block;
  width: 100%;
  aspect-ratio: 2 / 3;
  background: linear-gradient(150deg, var(--swatch), var(--swatch-deep));
}

.send__theme-name {
  position: absolute;
  inset: auto 0 0 0;
  padding: 14px 4px 5px;
  font-size: 11px;
  letter-spacing: 0.06em;
  color: var(--card);
  text-align: center;
  background: linear-gradient(to top, rgba(40, 28, 18, 0.72), transparent);
}

.send__recipient {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.send__results {
  list-style: none;
  margin: 0;
  padding: 4px;
  max-height: 220px;
  overflow: auto;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  box-shadow: var(--sh-2);
}

.send__result {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  width: 100%;
  padding: 8px 10px;
  border-radius: 7px;
  text-align: left;
}

.send__result:hover {
  background: var(--sand);
}

.send__result-name {
  font-size: 13.5px;
  color: var(--ink);
}

.send__result-dept {
  font-size: 12px;
  color: var(--ink-3);
}

.send__hint {
  font-size: 12px;
  color: var(--ink-3);
}

.send__error {
  font-size: 12px;
  color: var(--bad-text);
}

.send__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.send__tag {
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 12.5px;
}

.send__tag.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: #FBF7F1;
}

/* ---------------- 核销 ---------------- */
.redeem {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.redeem__desc {
  font-size: 12.5px;
  color: var(--ink-3);
  line-height: 1.7;
}

.redeem__input {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.redeem__input :deep(.field) {
  flex: 1;
}

.redeem__error {
  font-size: 12.5px;
  color: var(--bad-text);
}

.redeem__card {
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--sand);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.redeem__name {
  font-family: var(--serif);
  font-size: 15px;
  color: var(--ink);
}

.redeem__line {
  font-size: 12px;
  color: var(--ink-2);
}

.redeem__place {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

@media (max-width: 1180px) {
  .card-hero {
    grid-template-columns: minmax(0, 1fr) 260px;
    padding: 28px;
  }

  .card-fan {
    height: 250px;
  }
}

@media (max-width: 980px) {
  .card-hero {
    grid-template-columns: minmax(0, 1fr);
  }

  .card-fan {
    display: none;
  }

  .cards-extra {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 700px) {
  .card-hero {
    padding: 22px 20px;
    border-radius: 18px;
  }

  .card-hero__title {
    font-size: 24px;
  }

  .card-hero__stats {
    gap: 18px;
  }

  .card-hero__stat b {
    font-size: 19px;
  }

  .cards-wall {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  .send__themes {
    gap: 6px;
  }
}
</style>
