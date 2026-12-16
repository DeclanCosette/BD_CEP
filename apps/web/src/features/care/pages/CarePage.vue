<script setup lang="ts">
import { computed, onMounted, ref, type CSSProperties } from 'vue';
import { ApiError } from '@/api/client';
import { useSessionStore } from '@/stores/session';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import CarePackageCard from '../components/CarePackageCard.vue';
import {
  claimCarePackage,
  createWish,
  getAnniversary,
  getCareOverview,
  sendCoffee,
  type CareAnniversaryDetail,
  type CareOverview,
  type CarePackageItem,
  type CarePerson,
  type CareWish,
} from '../api';

const session = useSessionStore();
const { can } = usePermission();
const { success, error: toastError } = useToast();

const canWishPermission = computed(() => can('care.wish.create'));
const canCoffeePermission = computed(() => can('care.coffee.send'));
const canClaimPermission = computed(() => can('care.package.claim'));

const ov = ref<CareOverview | null>(null);
const loading = ref(true);
const loadError = ref<string | null>(null);
const tier = ref('all');
const wallLoading = ref(false);

const TIER_TABS: Array<{ key: string; label: string }> = [
  { key: 'all', label: '全部' },
  { key: '1', label: '新芽 1 年' },
  { key: '3', label: '成长 3 年' },
  { key: '5', label: '同行 5 年' },
  { key: '10', label: '十年 10 年' },
];

const hero = computed(() => ov.value?.hero ?? null);
const nextAnniversary = computed(() => ov.value?.nextAnniversary ?? null);
const wishes = computed(() => ov.value?.wishes ?? null);
const wall = computed(() => ov.value?.wall ?? null);
const packages = computed(() => ov.value?.packages ?? null);
const packageItems = computed(() => ov.value?.packages.items ?? []);
const monthStats = computed(() => ov.value?.packages.monthStats ?? null);
const sidebar = computed(() => ov.value?.sidebar ?? null);

const viewerName = computed(() => session.user?.name ?? '我');

const canPostWish = computed(
  () =>
    canWishPermission.value &&
    Boolean(hero.value) &&
    Boolean(wishes.value?.canCreate) &&
    !wishes.value?.readOnly,
);

/** 关怀页统一日期格式：M 月 D 日；优先解析 YYYY-MM-DD / ISO 前缀，避免时区漂移。 */
function careDate(value?: string | null): string {
  if (!value) return '';
  const matched = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (matched) return `${Number(matched[2])} 月 ${Number(matched[3])} 日`;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

const heroMeta = computed(() => {
  const current = hero.value;
  if (!current) return '';
  const parts = [current.department, current.position].filter((part) => Boolean(part && part.trim()));
  if (current.hireDate) parts.push(`${careDate(current.hireDate)} 入职`);
  return parts.join(' · ');
});

const heroCoffeeLabel = computed(() => {
  const current = hero.value;
  if (!current) return '';
  if (current.sentByMe) return `已送咖啡 ${current.coffeeCount}`;
  if (current.coffeeRemaining <= 0) return '已送完';
  return `送一杯咖啡 ${current.coffeeCount}`;
});

const heroCoffeeDisabled = computed(() => {
  const current = hero.value;
  if (!current) return true;
  return !current.canSendCoffee || current.sentByMe || current.coffeeRemaining <= 0;
});

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : '加载失败，请稍后重试';
}

async function loadOverview(silent = false) {
  if (!silent) {
    loading.value = true;
    loadError.value = null;
  }
  try {
    const result = await getCareOverview({ tier: tier.value });
    ov.value = result;
    if (silent) loadError.value = null;
  } catch (error) {
    if (!silent) loadError.value = errorText(error);
    else toastError(errorText(error));
  } finally {
    if (!silent) loading.value = false;
  }
}

onMounted(() => {
  void loadOverview();
});

/* ---------------- 入司日祝福 ---------------- */
const wishText = ref('');
const submittingWish = ref(false);
const loadingMoreWishes = ref(false);

const trimmedWish = computed(() => wishText.value.trim());
const canSubmitWish = computed(
  () =>
    canPostWish.value &&
    !submittingWish.value &&
    trimmedWish.value.length > 0 &&
    trimmedWish.value.length <= 100,
);

function overviewWishesAppend(wish: CareWish) {
  if (!ov.value) return;
  ov.value.wishes = {
    ...ov.value.wishes,
    items: [...ov.value.wishes.items, wish],
    total: ov.value.wishes.total + 1,
  };
}

async function submitWish() {
  const eventId = hero.value?.eventId;
  if (!eventId || !ov.value || !canSubmitWish.value) return;
  const value = trimmedWish.value;
  submittingWish.value = true;
  try {
    const wish = await createWish(eventId, value);
    overviewWishesAppend(wish);
    wishText.value = '';
    success('祝福已发布');
  } catch (error) {
    toastError(errorText(error));
  } finally {
    submittingWish.value = false;
  }
}

async function loadMoreWishes() {
  const eventId = hero.value?.eventId;
  const cursor = wishes.value?.nextCursor;
  if (!eventId || !cursor || !ov.value || loadingMoreWishes.value) return;
  loadingMoreWishes.value = true;
  try {
    const detail = await getAnniversary(eventId, { cursor });
    const existing = new Set(ov.value.wishes.items.map((item) => item.id));
    ov.value.wishes = {
      ...ov.value.wishes,
      items: [...ov.value.wishes.items, ...detail.wishes.items.filter((item) => !existing.has(item.id))],
      nextCursor: detail.wishes.nextCursor,
      total: detail.wishes.total,
      readOnly: detail.wishes.readOnly,
      canCreate: detail.wishes.canCreate,
    };
  } catch (error) {
    toastError(errorText(error));
  } finally {
    loadingMoreWishes.value = false;
  }
}

/* ---------------- 年陈墙 ---------------- */
async function selectTier(key: string) {
  if (tier.value === key || wallLoading.value) return;
  tier.value = key;
  wallLoading.value = true;
  try {
    const result = await getCareOverview({ tier: key });
    if (ov.value) ov.value.wall = result.wall;
    else ov.value = result;
  } catch (error) {
    toastError(errorText(error));
  } finally {
    wallLoading.value = false;
  }
}

const loadingMoreWall = ref(false);

async function loadMoreWall() {
  const cursor = wall.value?.nextCursor;
  if (!cursor || !ov.value || loadingMoreWall.value) return;
  loadingMoreWall.value = true;
  try {
    const result = await getCareOverview({ tier: tier.value, cursor });
    const existing = new Set(ov.value.wall.items.map((item) => item.userId));
    ov.value.wall = {
      ...ov.value.wall,
      counts: result.wall.counts,
      items: [...ov.value.wall.items, ...result.wall.items.filter((item) => !existing.has(item.userId))],
      nextCursor: result.wall.nextCursor,
      total: result.wall.total,
    };
  } catch (error) {
    toastError(errorText(error));
  } finally {
    loadingMoreWall.value = false;
  }
}

function tierBadge(person: CarePerson): string {
  return `${person.tier.name} · ${person.years} 年`;
}

function tierStyle(person: CarePerson): CSSProperties {
  return { '--tbc': person.tier.color };
}

function onTierKey(event: KeyboardEvent, index: number) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  const next = event.key === 'ArrowRight'
    ? (index + 1) % TIER_TABS.length
    : (index + TIER_TABS.length - 1) % TIER_TABS.length;
  void selectTier(TIER_TABS[next].key);
}

/* ---------------- 加班关怀 ---------------- */
const claimingId = ref<string | null>(null);

async function onClaim(pkg: CarePackageItem) {
  if (!ov.value || claimingId.value) return;
  claimingId.value = pkg.id;
  try {
    await claimCarePackage(pkg.id, ov.value.packages.date);
    success(`已领取「${pkg.name}」`);
    await loadOverview(true);
  } catch (error) {
    toastError(errorText(error));
  } finally {
    claimingId.value = null;
  }
}

/* ---------------- 入司日弹窗 ---------------- */
const heroModalOpen = ref(false);
const detail = ref<CareAnniversaryDetail | null>(null);
const detailLoading = ref(false);
const detailError = ref<string | null>(null);
const modalWishText = ref('');
const submittingModalWish = ref(false);

const modalWish = computed(() => modalWishText.value.trim());
const canSubmitModalWish = computed(
  () =>
    canPostWish.value &&
    !submittingModalWish.value &&
    modalWish.value.length > 0 &&
    modalWish.value.length <= 100,
);

const detailMeta = computed(() => {
  const event = detail.value?.event;
  if (!event) return '';
  const parts = [event.department, event.position].filter((item) => item && item.trim().length > 0);
  if (event.hireDate) parts.push(`${careDate(event.hireDate)} 加入半岛`);
  return parts.join(' · ');
});

const modalTopWishes = computed(() => detail.value?.wishes.items.slice(0, 3) ?? []);

const modalCoffeeLabel = computed(() => {
  const current = detail.value;
  if (!current) return '送一杯咖啡';
  if (current.coffee.sentByMe) return `已送咖啡 · ${current.event.coffeeCount}`;
  if (current.coffee.remaining <= 0) return '已送完';
  return `送一杯咖啡 · ${current.event.coffeeCount}`;
});

const modalCoffeeDisabled = computed(() => {
  const coffee = detail.value?.coffee;
  if (!coffee) return true;
  return (
    !canCoffeePermission.value ||
    coffee.sentByMe ||
    coffee.remaining <= 0 ||
    !hero.value?.canSendCoffee
  );
});

async function loadDetail() {
  const eventId = hero.value?.eventId;
  if (!eventId) return;
  detailLoading.value = true;
  detailError.value = null;
  try {
    detail.value = await getAnniversary(eventId);
  } catch (error) {
    detailError.value = errorText(error);
  } finally {
    detailLoading.value = false;
  }
}

function openHeroModal() {
  if (!hero.value) return;
  modalWishText.value = '';
  heroModalOpen.value = true;
  void loadDetail();
}

async function submitModalWish() {
  const eventId = hero.value?.eventId;
  if (!eventId || !detail.value || !canSubmitModalWish.value) return;
  const value = modalWish.value;
  submittingModalWish.value = true;
  try {
    const wish = await createWish(eventId, value);
    detail.value.wishes = {
      ...detail.value.wishes,
      items: [...detail.value.wishes.items, wish],
      total: detail.value.wishes.total + 1,
    };
    overviewWishesAppend(wish);
    modalWishText.value = '';
    success('祝福已发布');
  } catch (error) {
    toastError(errorText(error));
  } finally {
    submittingModalWish.value = false;
  }
}

/* ---------------- 送咖啡确认弹窗 ---------------- */
const coffeeConfirmOpen = ref(false);
const coffeeSending = ref(false);

function askCoffee() {
  const current = hero.value;
  if (!current || !current.canSendCoffee || !canCoffeePermission.value) return;
  heroModalOpen.value = false;
  coffeeConfirmOpen.value = true;
}

async function confirmCoffee() {
  const current = hero.value;
  if (!current || coffeeSending.value || !current.canSendCoffee) return;
  coffeeSending.value = true;
  try {
    const result = await sendCoffee(current.eventId, current.userId);
    current.sentByMe = true;
    current.canSendCoffee = false;
    current.coffeeCount += 1;
    current.coffeeRemaining = result.remaining;
    if (detail.value && detail.value.event.id === current.eventId) {
      detail.value.coffee.sentByMe = true;
      detail.value.coffee.remaining = result.remaining;
      detail.value.event.coffeeCount += 1;
    }
    coffeeConfirmOpen.value = false;
    success('咖啡券已送出');
  } catch (error) {
    toastError(errorText(error));
  } finally {
    coffeeSending.value = false;
  }
}

function goWishPanel() {
  heroModalOpen.value = false;
  if (typeof document !== 'undefined') {
    const panel = document.getElementById('care-wish-panel');
    panel?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}
</script>

<template>
  <div class="care-page">
    <header class="page-head">
      <div class="page-head__text">
        <h1 class="page-title">关怀中心</h1>
        <p class="page-desc">入司日、年陈、加班。关怀不是一句口号，是具体的那一天、那一杯咖啡。</p>
      </div>
    </header>

    <div v-if="loading" class="care-loading" aria-busy="true">
      <section class="care-hero care-hero--loading">
        <div class="care-hero__loading">
          <BaseSkeleton width="30%" height="12px" />
          <BaseSkeleton width="65%" height="30px" />
          <BaseSkeleton width="85%" height="13px" :count="2" />
        </div>
      </section>
      <div class="care-layout">
        <div class="care-main">
          <div class="care-card care-loading__block">
            <BaseSkeleton width="45%" height="16px" />
            <BaseSkeleton width="100%" height="110px" rounded="10px" />
          </div>
          <div class="care-card care-loading__block">
            <BaseSkeleton width="35%" height="16px" />
            <BaseSkeleton width="100%" height="150px" rounded="10px" />
          </div>
          <div class="care-card care-loading__block">
            <BaseSkeleton width="40%" height="16px" />
            <BaseSkeleton width="100%" height="130px" rounded="10px" />
          </div>
        </div>
        <div class="care-side">
          <div class="care-card care-loading__block">
            <BaseSkeleton width="55%" height="14px" />
            <BaseSkeleton width="100%" height="96px" rounded="10px" />
          </div>
          <div class="care-card care-loading__block">
            <BaseSkeleton width="50%" height="14px" />
            <BaseSkeleton width="100%" height="96px" rounded="10px" />
          </div>
          <div class="care-card care-loading__block">
            <BaseSkeleton width="45%" height="14px" />
            <BaseSkeleton width="100%" height="72px" rounded="10px" />
          </div>
        </div>
      </div>
    </div>

    <div v-else-if="loadError" class="care-error" role="alert">
      <p>{{ loadError }}</p>
      <BaseButton variant="ghost" size="sm" @click="loadOverview()">重试</BaseButton>
    </div>

    <template v-else-if="ov">
      <!-- Hero -->
      <section class="care-hero" aria-label="今日入司纪念">
        <template v-if="hero">
          <div class="care-hero__main">
            <p class="care-hero__eyebrow">入司纪念日 · 全员可见</p>
            <h2 class="care-hero__title">{{ hero.displayName }}，入司 {{ hero.years }} 年</h2>
            <p v-if="hero.quote" class="care-hero__quote">“{{ hero.quote }}”</p>
            <p class="care-hero__meta">{{ heroMeta }}</p>
            <div class="care-hero__actions">
              <BaseButton variant="primary" @click="openHeroModal">
                <BaseIcon name="gift" :size="16" />
                打开祝福弹窗
              </BaseButton>
              <BaseButton
                v-if="canCoffeePermission"
                variant="ghost"
                :class="{ done: hero.sentByMe }"
                :disabled="heroCoffeeDisabled"
                @click="askCoffee"
              >
                <BaseIcon name="heart" :size="16" />
                {{ heroCoffeeLabel }}
              </BaseButton>
            </div>
          </div>
          <div class="care-hero__aside">
            <BaseAvatar
              class="care-hero__avatar"
              :name="hero.displayName"
              :src="hero.avatarUrl"
              size="xl"
              :seed="hero.userId"
            />
            <div class="care-years">
              <b>{{ hero.years }}</b><span>年</span>
            </div>
            <p v-if="hero.hireYear" class="care-hero__join">{{ hero.hireYear }} 年加入</p>
          </div>
        </template>
        <div v-else class="care-hero__empty">
          <p class="care-hero__eyebrow">入司纪念日 · 全员可见</p>
          <h2 class="care-hero__title">今天没有入司纪念</h2>
          <p v-if="nextAnniversary" class="care-hero__quote">
            下一位是 {{ nextAnniversary.displayName }}，{{ careDate(nextAnniversary.date) }}，还有
            {{ nextAnniversary.daysUntil }} 天。
          </p>
          <p v-else class="care-hero__quote">安静的一天，也愿你被好好照顾。</p>
        </div>
      </section>

      <div class="care-layout">
        <div class="care-main">
          <!-- 今日祝福 -->
          <section v-if="hero && wishes" id="care-wish-panel" class="care-section" aria-label="今日祝福">
            <div class="sec">
              <h2 class="sec__title">今天的祝福</h2>
              <span class="sec__extra">{{ wishes.total }} 条</span>
            </div>

            <div class="care-card">
              <p v-if="wishes.readOnly" class="care-readonly">祝福墙暂时只读，仍可查看大家的祝福。</p>

              <form v-else-if="canPostWish" class="bless-form" @submit.prevent="submitWish">
                <textarea
                  v-model="wishText"
                  rows="2"
                  maxlength="100"
                  :placeholder="`写一句给 ${hero.displayName} 的话…`"
                  required
                />
                <div class="bless-foot">
                  <span class="bless-identity">以 {{ viewerName }} 的身份发布 · 全员可见</span>
                  <BaseButton
                    type="submit"
                    variant="primary"
                    :loading="submittingWish"
                    :disabled="!canSubmitWish"
                  >
                    <BaseIcon name="send" :size="16" />
                    {{ submittingWish ? '发布中' : '发布祝福' }}
                  </BaseButton>
                </div>
              </form>

              <p v-else-if="!canWishPermission" class="care-readonly">
                当前账号暂无发布祝福的权限，仍可查看大家的祝福。
              </p>

              <div v-if="wishes.items.length" class="bless-list">
                <article v-for="wish in wishes.items" :key="wish.id" class="bless">
                  <BaseAvatar
                    class="bless__avatar"
                    :name="wish.author.displayName"
                    :src="wish.author.avatarUrl"
                    size="sm"
                    :seed="wish.author.id"
                  />
                  <div class="bless__body">
                    <div class="bless__meta">
                      <b>{{ wish.author.displayName }}</b>
                      <i>{{ careDate(wish.createdAt) }}</i>
                    </div>
                    <p>{{ wish.text }}</p>
                  </div>
                </article>
              </div>
              <p v-else class="care-empty">还没有祝福，来写第一条</p>

              <div v-if="wishes.nextCursor" class="care-more">
                <BaseButton variant="ghost" size="sm" :loading="loadingMoreWishes" @click="loadMoreWishes">
                  加载更多
                </BaseButton>
              </div>
            </div>
          </section>

          <!-- 年陈墙 -->
          <section v-if="wall" class="care-section tier-wall" aria-label="年陈墙">
            <div class="sec">
              <h2 class="sec__title">年陈墙</h2>
              <span class="sec__extra">按入职年份排</span>
            </div>

            <div class="care-card">
              <div class="tier-chips" role="radiogroup" aria-label="年陈墙档位">
                <button
                  v-for="(tab, index) in TIER_TABS"
                  :key="tab.key"
                  type="button"
                  class="tier-chip"
                  :class="{ on: tier === tab.key }"
                  role="radio"
                  :aria-checked="tier === tab.key"
                  @click="selectTier(tab.key)"
                  @keydown="(event) => onTierKey(event, index)"
                >
                  {{ tab.label }}
                </button>
              </div>

              <div v-if="wallLoading" class="tier-grid">
                <div v-for="i in 6" :key="i" class="tier-person tier-person--loading">
                  <BaseSkeleton width="42px" height="42px" rounded="50%" />
                  <BaseSkeleton width="70%" height="13px" />
                  <BaseSkeleton width="50%" height="11px" />
                </div>
              </div>
              <div v-else-if="wall.items.length" class="tier-grid">
                <article v-for="person in wall.items" :key="person.userId" class="tier-person">
                  <BaseAvatar
                    class="tier-person__avatar"
                    :name="person.displayName"
                    :src="person.avatarUrl"
                    size="md"
                    :seed="person.userId"
                  />
                  <b class="tier-person__name">{{ person.displayName }}</b>
                  <p class="tier-person__dept">{{ person.department || '半岛' }}</p>
                  <span class="tier-badge" :style="tierStyle(person)">{{ tierBadge(person) }}</span>
                </article>
              </div>
              <p v-else class="care-empty">这个年陈段还没有人</p>

              <div v-if="wall.nextCursor" class="care-more">
                <BaseButton variant="ghost" size="sm" :loading="loadingMoreWall" @click="loadMoreWall">
                  加载更多
                </BaseButton>
              </div>
            </div>
          </section>

          <!-- 加班关怀 -->
          <section v-if="packages && monthStats" class="care-section" aria-label="加班关怀">
            <div class="sec">
              <h2 class="sec__title">加班关怀</h2>
              <span class="sec__extra">
                {{ monthStats.month }} 月已发放 晚餐 {{ monthStats.dinner }} · 打车 {{ monthStats.taxi }} · 夜宵
                {{ monthStats.nightSnack }}
              </span>
            </div>

            <div v-if="packageItems.length" class="care-pkg-grid">
              <CarePackageCard
                v-for="pkg in packageItems"
                :key="pkg.id"
                :pkg="pkg"
                :claiming="claimingId === pkg.id"
                :can-claim="canClaimPermission"
                @claim="onClaim"
              />
            </div>
            <p v-else class="care-empty">今日没有关怀包</p>

            <div class="notice-line">
              <BaseIcon name="clock" :size="14" />
              <span>关怀包以当日加班打卡为准，未打卡不计入；调休申请仍在 OA 办理。</span>
            </div>
          </section>
        </div>

        <!-- 右栏 -->
        <aside v-if="sidebar" class="care-side" aria-label="关怀侧栏">
          <section class="side-card">
            <h3 class="side-card__title">{{ sidebar.month }} 月入司纪念</h3>
            <div v-if="sidebar.monthAnniversaries.length" class="anniv-list">
              <div
                v-for="person in sidebar.monthAnniversaries"
                :key="person.userId"
                class="anniv-row"
                :class="{ on: hero && person.userId === hero.userId }"
              >
                <BaseAvatar
                  class="anniv-row__avatar"
                  :name="person.displayName"
                  :src="person.avatarUrl"
                  size="xs"
                  :seed="person.userId"
                />
                <span class="anniv-row__text">
                  <b>{{ person.displayName }}</b>
                  <i>{{ person.day }} 日 · {{ person.years }} 年</i>
                </span>
              </div>
            </div>
            <p v-else class="side-empty">本月暂无</p>
          </section>

          <section class="side-card">
            <h3 class="side-card__title">年陈礼（示例）</h3>
            <div class="tier-gifts">
              <div v-for="gift in sidebar.giftSamples" :key="gift.years">
                <b>{{ gift.title }}</b>
                <span>{{ gift.description }}</span>
              </div>
            </div>
            <p class="side-foot">具体方案以 HR 公布为准。</p>
          </section>

          <section class="side-card">
            <h3 class="side-card__title">最近的领取</h3>
            <div v-if="sidebar.recentClaims.length" class="claim-list">
              <div v-for="claim in sidebar.recentClaims" :key="claim.id" class="claim-row">
                <BaseAvatar
                  class="claim-row__avatar"
                  :name="session.user?.name"
                  :src="session.user?.avatarUrl"
                  size="xs"
                  :seed="session.user?.id"
                />
                <span class="claim-row__name">{{ claim.packageName }}</span>
                <time class="claim-row__date">{{ careDate(claim.claimedAt) }}</time>
              </div>
            </div>
            <p v-else class="side-empty">还没有领取记录</p>
          </section>
        </aside>
      </div>
    </template>

    <!-- 入司日弹窗 -->
    <BaseModal
      v-model:open="heroModalOpen"
      size="anniv"
      bare
      labelled-by="care-hero-modal-title"
    >
      <div class="anniv-pop">
        <button type="button" class="anniv-close" aria-label="关闭" @click="heroModalOpen = false">
          <BaseIcon name="close" :size="16" />
        </button>

        <div v-if="detailLoading && !detail" class="anniv-state" aria-busy="true">
          <BaseSkeleton width="64px" height="64px" rounded="50%" />
          <BaseSkeleton width="60%" height="23px" />
          <BaseSkeleton width="80%" height="12px" />
          <BaseSkeleton width="100%" height="72px" rounded="12px" />
        </div>

        <div v-else-if="detailError" class="anniv-state">
          <p>{{ detailError }}</p>
          <BaseButton variant="ghost" size="sm" @click="loadDetail">重试</BaseButton>
        </div>

        <template v-else-if="detail">
          <div class="anniv-top">
            <p class="anniv-label">ANNIVERSARY · 入司纪念日</p>
            <BaseAvatar
              class="anniv-avatar"
              :name="detail.event.displayName"
              :src="detail.event.avatarUrl"
              size="xl"
              :seed="detail.event.userId"
            />
            <h2 id="care-hero-modal-title" class="anniv-title">
              {{ detail.event.displayName }}，第 {{ detail.event.years }} 年
            </h2>
            <p v-if="detailMeta" class="anniv-dept">{{ detailMeta }}</p>
            <p v-if="detail.event.quote" class="anniv-quote">“{{ detail.event.quote }}”</p>
          </div>

          <div class="anniv-body">
            <div v-if="modalTopWishes.length" class="anniv-wishes">
              <div v-for="wish in modalTopWishes" :key="wish.id" class="anniv-wish">
                <b>{{ wish.author.displayName }}</b>
                <span>{{ wish.text }}</span>
              </div>
            </div>
            <p v-else class="anniv-empty">还没有祝福，来写第一条</p>

            <p v-if="detail.wishes.readOnly" class="care-readonly">
              祝福墙暂时只读，仍可查看大家的祝福。
            </p>
            <form v-else-if="canPostWish" class="anniv-form" @submit.prevent="submitModalWish">
              <input
                v-model="modalWishText"
                type="text"
                maxlength="100"
                placeholder="写一句祝福，会出现在这里…"
                aria-label="写一句祝福"
              />
              <BaseButton
                type="submit"
                variant="primary"
                size="sm"
                :loading="submittingModalWish"
                :disabled="!canSubmitModalWish"
              >
                送出
              </BaseButton>
            </form>

            <div class="anniv-actions">
              <BaseButton
                v-if="canCoffeePermission"
                class="anniv-action"
                variant="soft"
                :class="{ done: detail.coffee.sentByMe }"
                :disabled="modalCoffeeDisabled"
                @click="askCoffee"
              >
                <BaseIcon name="heart" :size="16" />
                {{ modalCoffeeLabel }}
              </BaseButton>
              <BaseButton class="anniv-action" variant="ghost" @click="goWishPanel">
                去关怀中心
              </BaseButton>
            </div>
            <p class="anniv-foot">全公司可见 · 祝福与咖啡都会记在 TA 的年陈档案里</p>
          </div>
        </template>
      </div>
    </BaseModal>

    <!-- 送咖啡确认弹窗 -->
    <BaseModal
      v-model:open="coffeeConfirmOpen"
      title="送一杯咖啡"
      size="sm"
      labelled-by="care-coffee-confirm-title"
    >
      <div v-if="hero" class="coffee-confirm">
        <p>
          确认给 <b>{{ hero.displayName }}</b> 送一杯咖啡吗？
        </p>
        <p class="coffee-confirm__hint">送出后即不能撤回，对方会收到一杯咖啡券。</p>
        <p v-if="hero.coffeeRemaining > 0" class="coffee-confirm__count">
          剩余可送 {{ hero.coffeeRemaining }} 杯
        </p>
      </div>
      <template #footer="{ close }">
        <BaseButton variant="ghost" @click="close">再想想</BaseButton>
        <BaseButton variant="primary" :loading="coffeeSending" @click="confirmCoffee">确认送出</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.care-page {
  padding-bottom: 40px;
}

.care-loading {
  display: flex;
  flex-direction: column;
}

.care-loading .care-main {
  gap: 26px;
}

.care-loading__block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.care-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 316px;
  gap: 26px;
  align-items: start;
}

.care-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.care-side {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* ---------------- Hero ---------------- */
.care-hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 190px;
  gap: 20px;
  align-items: center;
  border-radius: var(--r-lg);
  border: 1px solid #EDD9C3;
  background: linear-gradient(115deg, #FFF8F0 0%, #FBEDDD 60%, #F7E4D0 100%);
  padding: 32px 34px;
  margin-bottom: 26px;
  overflow: hidden;
}

.care-hero__main,
.care-hero__empty {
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
  color: #3B2A1D;
  margin: 10px 0 0;
}

.care-hero__quote {
  font-family: var(--serif);
  font-size: 15px;
  line-height: 1.75;
  color: #6B4C36;
  margin-top: 10px;
  max-width: 480px;
}

.care-hero__meta {
  margin-top: 10px;
  font-size: 12px;
  color: #8A7663;
}

.care-hero__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 18px;
}

.care-hero__actions .btn--ghost {
  background: rgba(255, 255, 255, 0.8);
}

.care-hero__actions .btn.done {
  color: var(--accent-d);
  border-color: #E3B79A;
}

.care-hero__actions .btn.done:disabled {
  background: rgba(255, 255, 255, 0.8);
}

.care-hero__aside {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 18px 0;
  border-left: 1px solid rgba(196, 107, 69, 0.18);
  text-align: center;
}

.care-hero__aside .care-hero__avatar {
  width: 64px;
  height: 64px;
  font-size: 23px;
  box-shadow: 0 10px 22px -14px rgba(60, 40, 24, 0.7);
}

.care-years {
  display: flex;
  align-items: baseline;
  gap: 3px;
}

.care-years b {
  font-family: var(--serif);
  font-size: 44px;
  font-weight: 600;
  line-height: 1.05;
  color: var(--accent-d);
}

.care-years span {
  font-size: 13px;
  color: #9A7B60;
}

.care-hero__join {
  font-size: 11.5px;
  color: #8A7663;
}

.care-hero__loading {
  grid-column: 1 / -1;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 150px;
  justify-content: center;
}

/* ---------------- 区块标题 / 白卡 ---------------- */
.care-section {
  min-width: 0;
}

.sec {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin: 26px 0 12px;
}

.care-main > .care-section:first-child .sec {
  margin-top: 0;
}

.sec__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--ink);
}

.sec__title::before {
  content: '';
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: var(--accent);
}

.sec__extra {
  font-size: 12.5px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.care-card {
  min-width: 0;
  padding: 20px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
  box-shadow: var(--sh-1);
}

/* ---------------- 今日祝福 ---------------- */
.bless-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.bless-form textarea {
  width: 100%;
  min-height: 64px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #FFFDFA;
  color: var(--ink);
  font-size: 13.5px;
  line-height: 1.6;
  resize: vertical;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}

.bless-form textarea:focus {
  border-color: #D9B49E;
  box-shadow: 0 0 0 3px rgba(196, 107, 69, 0.1);
}

.bless-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.bless-identity {
  font-size: 12px;
  color: var(--ink-3);
}

.bless-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin-top: 18px;
}

.bless {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.bless .bless__avatar {
  width: 34px;
  height: 34px;
  font-size: 13px;
}

.bless__body {
  flex: 1;
  min-width: 0;
}

.bless__meta {
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex-wrap: wrap;
}

.bless__meta b {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
}

.bless__meta i {
  font-style: normal;
  font-size: 11px;
  color: var(--ink-3);
}

.bless__body p {
  margin-top: 2px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-2);
  white-space: pre-wrap;
  word-break: break-word;
}

.care-readonly {
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--bg);
  font-size: 12px;
  color: var(--ink-3);
}

.care-empty {
  padding: 18px 0 6px;
  text-align: center;
  font-size: 12.5px;
  color: var(--ink-3);
}

.care-more {
  display: flex;
  justify-content: center;
  padding-top: 12px;
}

/* ---------------- 年陈墙 ---------------- */
.tier-chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.tier-chip {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink-2);
  font-size: 12.5px;
  transition: background 0.15s, color 0.15s;
}

.tier-chip:hover {
  background: var(--sand);
}

.tier-chip.on {
  background: var(--ink);
  color: #FBF7F1;
}

.tier-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 12px;
}

.tier-person {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 16px 10px 13px;
  background: var(--bg);
  border: 1px solid var(--line-soft);
  border-radius: 12px;
  text-align: center;
}

.tier-person--loading {
  min-height: 118px;
  justify-content: center;
}

.tier-person .tier-person__avatar {
  width: 42px;
  height: 42px;
  font-size: 15px;
}

.tier-person__name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
}

.tier-person__dept {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  color: var(--ink-3);
}

.tier-badge {
  margin-top: 2px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--tbc);
  background: #fff;
  color: var(--tbc);
  font-size: 10px;
  letter-spacing: 0.03em;
  white-space: nowrap;
}

/* ---------------- 加班关怀 ---------------- */
.care-pkg-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.notice-line {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 22px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--sand);
  font-size: 11.5px;
  color: var(--ink-3);
}

.notice-line svg {
  flex: 0 0 auto;
}

/* ---------------- 右栏 ---------------- */
.side-card {
  min-width: 0;
  padding: 20px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
  box-shadow: var(--sh-1);
}

.side-card__title {
  margin-bottom: 12px;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ink);
}

.anniv-list {
  display: flex;
  flex-direction: column;
}

.anniv-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 6px;
  border-radius: 9px;
  border-bottom: 1px solid var(--line-soft);
}

.anniv-row:last-child {
  border-bottom: none;
}

.anniv-row.on {
  background: var(--accent-soft);
}

.anniv-row .anniv-row__avatar {
  width: 26px;
  height: 26px;
  font-size: 10.5px;
}

.anniv-row__text {
  display: flex;
  flex-direction: column;
  line-height: 1.4;
  min-width: 0;
}

.anniv-row__text b {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
}

.anniv-row__text i {
  font-style: normal;
  font-size: 11px;
  color: var(--ink-3);
}

.tier-gifts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tier-gifts > div {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.tier-gifts b {
  flex: 0 0 44px;
  font-size: 12px;
  font-weight: 600;
  color: var(--accent-d);
}

.tier-gifts span {
  font-size: 12px;
  line-height: 1.6;
  color: var(--ink-2);
}

.side-foot {
  margin-top: 8px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.side-empty {
  padding: 4px 0;
  font-size: 12px;
  color: var(--ink-3);
}

.claim-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.claim-row {
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid var(--line-soft);
}

.claim-row:last-child {
  border-bottom: none;
}

.claim-row .claim-row__avatar {
  width: 22px;
  height: 22px;
  font-size: 9px;
}

.claim-row__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
}

.claim-row__date {
  font-size: 11px;
  color: var(--ink-3);
  white-space: nowrap;
}

/* ---------------- 错误 ---------------- */
.care-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
  box-shadow: var(--sh-1);
  color: var(--ink-2);
  font-size: 13px;
}

/* ---------------- 入司日弹窗 ---------------- */
.anniv-pop {
  position: relative;
}

.anniv-close {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.7);
  color: #7A6653;
  transition: background 0.15s, color 0.15s;
}

.anniv-close:hover {
  background: #fff;
  color: var(--ink);
}

.anniv-top {
  padding: 32px 26px 24px;
  text-align: center;
  background:
    radial-gradient(circle at 50% 0%, rgba(246, 196, 69, 0.28), transparent 62%),
    linear-gradient(160deg, #FDF4E7, #F8E8D5 70%, #F4DFC8);
}

.anniv-label {
  font-size: 10px;
  letter-spacing: 0.2em;
  color: #9A7B60;
  text-transform: uppercase;
}

.anniv-top .anniv-avatar {
  display: grid;
  width: 64px;
  height: 64px;
  margin: 14px auto 10px;
  font-size: 23px;
  box-shadow: 0 0 0 5px rgba(255, 255, 255, 0.75), 0 12px 24px -16px rgba(60, 40, 24, 0.8);
}

.anniv-title {
  font-family: var(--serif);
  font-size: 23px;
  font-weight: 600;
  line-height: 1.35;
  color: #3B2A1D;
}

.anniv-dept {
  margin-top: 6px;
  font-size: 11.5px;
  color: #8A7663;
}

.anniv-quote {
  max-width: 300px;
  margin: 14px auto 0;
  font-family: var(--serif);
  font-size: 14px;
  line-height: 1.75;
  color: #6B4C36;
}

.anniv-body {
  padding: 20px 24px 22px;
}

.anniv-wishes {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-bottom: 16px;
}

.anniv-wish {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.anniv-wish b {
  flex: 0 0 auto;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--ink-2);
}

.anniv-wish span {
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--ink-2);
  white-space: pre-wrap;
  word-break: break-word;
}

.anniv-empty {
  margin-bottom: 16px;
  font-size: 12px;
  color: var(--ink-3);
}

.anniv-form {
  display: flex;
  align-items: center;
  gap: 8px;
}

.anniv-form input {
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: var(--bg);
  color: var(--ink);
  font-size: 13px;
}

.anniv-form input:focus {
  outline: none;
  border-color: #D9B49E;
  box-shadow: 0 0 0 3px rgba(196, 107, 69, 0.1);
}

.anniv-actions {
  display: flex;
  gap: 8px;
  margin-top: 14px;
}

.anniv-action {
  flex: 1;
  min-width: 0;
}

.anniv-actions .btn.done {
  color: var(--accent-d);
  border-color: #E3B79A;
}

.anniv-foot {
  margin-top: 12px;
  font-size: 11px;
  line-height: 1.6;
  color: var(--ink-3);
  text-align: center;
}

.anniv-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 48px 24px;
  text-align: center;
  font-size: 12.5px;
  color: var(--ink-3);
}

/* ---------------- 送咖啡确认弹窗 ---------------- */
.coffee-confirm {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 14px;
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--ink-2);
}

.coffee-confirm b {
  color: var(--ink);
}

.coffee-confirm__hint {
  font-size: 12px;
  color: var(--ink-3);
}

.coffee-confirm__count {
  font-size: 12px;
  color: var(--accent-d);
}

/* ---------------- 响应式 ---------------- */
@media (max-width: 1180px) {
  .care-hero {
    grid-template-columns: minmax(0, 1fr) 160px;
    padding: 26px 28px;
  }

  .care-layout {
    grid-template-columns: minmax(0, 1fr) 280px;
  }
}

@media (max-width: 980px) {
  .care-hero {
    grid-template-columns: minmax(0, 1fr);
  }

  .care-hero__aside {
    flex-direction: row;
    justify-content: flex-end;
    gap: 14px;
    padding: 16px 0 0;
    border-left: none;
    border-top: 1px solid rgba(196, 107, 69, 0.18);
    text-align: left;
  }

  .care-years b {
    font-size: 36px;
  }

  .care-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 700px) {
  .care-hero {
    padding: 22px 20px;
    border-radius: 18px;
  }

  .care-hero__title {
    font-size: 24px;
  }

  .care-pkg-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .anniv-actions {
    flex-direction: column;
  }

  .anniv-wish {
    flex-direction: column;
    gap: 2px;
  }
}

@media (max-width: 420px) {
  .care-hero {
    padding: 20px;
  }
}
</style>
