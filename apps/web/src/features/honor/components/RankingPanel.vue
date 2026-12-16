<script setup lang="ts">
import { computed } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import PointsRuleCard from '../../points/components/PointsRuleCard.vue';
import RankingDeptList from '../../points/components/RankingDeptList.vue';
import RankingPersonalList from '../../points/components/RankingPersonalList.vue';
import { toHonorRuleRows } from '../../points/rules';
import { usePointsRanking } from '../../points/usePointsRanking';

const {
  data: ranking,
  isLoading,
  isError,
  refetch,
  canRanking,
} = usePointsRanking();

const entries = computed(() => ranking.value?.personal ?? []);
const departments = computed(() => ranking.value?.departments ?? []);
const rules = computed(() => toHonorRuleRows(ranking.value?.pointsRules ?? []));

const myRank = computed(() => {
  const value = ranking.value?.myRank;
  if (!value) return null;
  return { rank: value.rank, points: value.points, total: value.total };
});

function retry(): void {
  void refetch();
}
</script>

<template>
  <div class="ranking-panel">
    <section v-if="!canRanking" class="card rank-state">
      <BaseEmpty
        title="暂无查看排行的权限"
        desc="可以联系管理员开通排行查看权限。"
        icon="lock"
      />
    </section>

    <section v-else-if="isError" class="card rank-state">
      <BaseEmpty
        title="排行榜暂时没有加载出来。"
        desc="网络或服务可能开小差了，稍后再试一次。"
        icon="info"
      >
        <BaseButton size="sm" variant="ghost" @click="retry">重试</BaseButton>
      </BaseEmpty>
    </section>

    <div v-else-if="isLoading" class="rank-layout" aria-hidden="true">
      <section class="card rank-card">
        <h2 class="rank-card__title">个人活跃榜 · 近 90 天</h2>
        <BaseSkeleton height="38px" :count="10" />
      </section>
      <div class="rank-side">
        <section class="card rank-card">
          <h2 class="rank-card__title">部门榜 · 人均</h2>
          <BaseSkeleton height="30px" :count="5" />
        </section>
        <section class="card rank-card">
          <h2 class="rank-card__title">积分怎么来</h2>
          <BaseSkeleton height="16px" :count="9" />
        </section>
      </div>
    </div>

    <div v-else class="rank-layout">
      <section class="card rank-card" aria-label="个人活跃榜">
        <h2 class="rank-card__title">个人活跃榜 · 近 90 天</h2>
        <RankingPersonalList
          :entries="entries"
          :my-rank="myRank"
          empty-title="近 90 天暂无积分记录"
        />
      </section>

      <div class="rank-side">
        <section class="card rank-card" aria-label="部门榜">
          <h2 class="rank-card__title">部门榜 · 人均</h2>
          <RankingDeptList
            :entries="departments"
            empty-title="暂无满足展示条件的部门"
            empty-desc="部门人均分仅在在职人数 ≥5 时展示。"
          />
        </section>

        <PointsRuleCard :rules="rules" footer="" />
      </div>
    </div>

    <p class="ranking-footer">仅用于内部激励，不作为考核依据。</p>
  </div>
</template>

<style scoped>
.ranking-panel {
  min-width: 0;
}

.rank-layout {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

.rank-side {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.rank-card {
  min-width: 0;
  padding: 18px 20px;
}

.rank-card__title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 16px;
  line-height: 1.4;
  color: var(--ink);
}

.rank-card__title::before {
  content: '';
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: var(--accent);
}

.rank-state {
  padding: 8px;
}

.ranking-footer {
  margin-top: 14px;
  font-size: 12px;
  color: var(--ink-3);
  text-align: center;
}

@media (max-width: 980px) {
  .rank-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 700px) {
  .rank-card {
    padding: 16px 14px;
  }
}
</style>
