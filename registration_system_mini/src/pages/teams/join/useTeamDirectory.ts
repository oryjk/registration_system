import { computed, getCurrentScope, onScopeDispose, ref, type Ref } from "vue";
import type { BackendTeamSummary } from "@/types/backend";

// The existing search endpoint keeps its 50-row page size for older clients.
const TEAM_SEARCH_PAGE_SIZE = 50;
const normalizeName = (value: string) => value.trim().replace(/悅/g, "悦").toLowerCase();

export function useTeamDirectory(keyword: Ref<string>, fetchPage: (offset: number) => Promise<BackendTeamSummary[]>) {
  const teams = ref<BackendTeamSummary[]>([]);
  const loaded = ref(false);
  const loading = ref(false);
  const error = ref("");
  let version = 0;
  let pending: Promise<void> | undefined;
  const results = computed(() => {
    const query = normalizeName(keyword.value);
    return query ? teams.value.filter(team => normalizeName(team.name).includes(query)) : teams.value;
  });

  function reset() {
    version++;
    pending = undefined;
    teams.value = [];
    loaded.value = false;
    loading.value = false;
    error.value = "";
  }

  function load(force = false): Promise<void> {
    if (pending) return pending;
    if (loaded.value && !force) return Promise.resolve();
    const current = ++version;
    loading.value = true;
    error.value = "";
    // 避免在分包 async 循环中使用 for..of / 展开迭代器，防止微信 summer-compiler
    // 生成缺失的 @babel/runtime/helpers/regeneratorValues 依赖导致分包白屏。
    const all: BackendTeamSummary[] = [];
    const indexById: Record<number, number> = {};

    const fetchStep = (offset: number): Promise<void> =>
      Promise.resolve()
        .then(() => fetchPage(offset))
        .then((batch) => {
          if (current !== version) return;
          const previousSize = all.length;
          for (let i = 0; i < batch.length; i++) {
            const item = batch[i];
            if (!item) continue;
            const existingIndex = indexById[item.id];
            if (existingIndex !== undefined) {
              all[existingIndex] = item;
            } else {
              indexById[item.id] = all.length;
              all.push(item);
            }
          }
          if (batch.length && all.length === previousSize) {
            throw new Error("球队列表加载异常，请稍后重试");
          }
          if (batch.length < TEAM_SEARCH_PAGE_SIZE) {
            teams.value = all;
            loaded.value = true;
            return;
          }
          return fetchStep(offset + TEAM_SEARCH_PAGE_SIZE);
        });

    pending = fetchStep(0)
      .catch((cause) => {
        if (current === version) {
          error.value = cause instanceof Error ? cause.message : "球队列表加载失败，请重试";
        }
      })
      .finally(() => {
        if (current === version) {
          loading.value = false;
          pending = undefined;
        }
      });
    return pending;
  }

  if (getCurrentScope()) onScopeDispose(reset);
  return { results, loaded, loading, error, load, reset };
}
