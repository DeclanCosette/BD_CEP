import { computed } from 'vue';
import { useQuery } from '@tanstack/vue-query';
import { usePermission } from '@/composables/usePermission';
import { getLeaderboard } from './api';

/** 活跃排行窗口固定近 90 天（20 模块口径），不接受其他窗口。 */
export const POINTS_RANKING_WINDOW = 90;
/** /points 与 /honor?period=active_ranking 共用同一份缓存。 */
export const POINTS_RANKING_QUERY_KEY = ['points', 'ranking', POINTS_RANKING_WINDOW] as const;

export function usePointsRanking() {
  const { can } = usePermission();
  const canRanking = computed(() => can('points.ranking.read'));

  const query = useQuery({
    queryKey: POINTS_RANKING_QUERY_KEY,
    queryFn: () => getLeaderboard(POINTS_RANKING_WINDOW),
    staleTime: 300_000,
    enabled: canRanking,
  });

  return { ...query, canRanking };
}
