import { computed, ref } from 'vue';
import type { Paginated } from '@bd/shared';

export type CursorFetcher<T> = (cursor?: string) => Promise<Paginated<T>>;

/** 游标分页列表：首屏、加载更多、去重、错误重试。 */
export function useInfiniteList<T>(fetcher: CursorFetcher<T>, options: { immediate?: boolean } = {}) {
  const items = ref<T[]>([]) as { value: T[] };
  const nextCursor = ref<string | null>(null);
  const loading = ref(false);
  const loadingMore = ref(false);
  const error = ref<unknown>(null);
  const loaded = ref(false);

  const hasMore = computed(() => nextCursor.value !== null);

  async function load(reset = false): Promise<void> {
    if (reset) {
      items.value = [];
      nextCursor.value = null;
      loaded.value = false;
    }
    if (loading.value || loadingMore.value) return;
    if (!reset && nextCursor.value === null && loaded.value) return;

    const isFirst = !loaded.value;
    if (isFirst) loading.value = true;
    else loadingMore.value = true;
    error.value = null;

    try {
      const page = await fetcher(nextCursor.value ?? undefined);
      const known = new Set((items.value as T[]).map((item) => JSON.stringify(item)));
      const fresh = page.items.filter((item) => !known.has(JSON.stringify(item)));
      items.value = [...(items.value as T[]), ...fresh];
      nextCursor.value = page.nextCursor;
      loaded.value = true;
    } catch (e) {
      error.value = e;
    } finally {
      loading.value = false;
      loadingMore.value = false;
    }
  }

  const reload = () => load(true);
  const loadMore = () => (hasMore.value ? load(false) : Promise.resolve());

  if (options.immediate !== false) void load(true);

  return { items, nextCursor, hasMore, loading, loadingMore, error, loaded, load, reload, loadMore };
}
