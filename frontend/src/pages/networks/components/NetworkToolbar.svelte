<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import ColumnLayoutSwitcher from "$shared/components/ColumnLayoutSwitcher.svelte";
  import { Button } from "$shared/components/buttons";

  let {
    searchQuery = $bindable(""),
    selectedCount = 0,
    totalFilteredCount = 0,
    allSelected = false,
    onRefresh = () => {},
    onNewNetwork = () => {},
    onToggleAll = () => {},
    onPrune = () => {},
    onDeleteSelected = () => {},
  }: {
    searchQuery?: string;
    selectedCount?: number;
    totalFilteredCount?: number;
    allSelected?: boolean;
    onRefresh?: () => void;
    onNewNetwork?: () => void;
    onToggleAll?: () => void;
    onPrune?: () => void;
    onDeleteSelected?: () => void;
  } = $props();
</script>

<div class="space-y-6">
  <!-- Top Header -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div
      class="inline-flex items-center px-5 py-2.5 rounded-2xl bg-linear-to-br from-violet-100 to-fuchsia-100 dark:from-violet-950/40 dark:to-fuchsia-950/40 border border-violet-200/50 dark:border-violet-800/50 self-start shadow-sm"
    >
      <h1
        class="text-2xl font-bold bg-linear-to-r from-violet-600 to-fuchsia-500 bg-clip-text text-transparent m-0 flex items-center gap-2"
      >
        {t("networks.title")}
      </h1>
    </div>

    <div class="flex items-center gap-2">
      <!-- 1, 2, 3 Colunas Switcher -->
      <ColumnLayoutSwitcher />

      <input
        type="text"
        placeholder={t("networks.search_placeholder")}
        style="background-color: var(--ds-input-bg, #0b0f19); border-color: var(--ds-input-border, rgba(255, 255, 255, 0.1)); color: var(--ds-text-primary, #f8fafc);"
        class="px-4 py-2 text-xs rounded-xl border placeholder-slate-400 focus:outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 transition-all w-60"
        bind:value={searchQuery}
      />
      <Button
        size="sm"
        themeKey="networks.refresh_btn"
        title={t("common.refresh")}
        onclick={onRefresh}
      >
        {t("common.refresh")}
      </Button>
      <Button
        size="sm"
        themeKey="networks.new_network_btn"
        onclick={onNewNetwork}
      >
        {t("networks.new_network")}
      </Button>
    </div>
  </div>

  <!-- Action Bar -->
  <div
    style="background-color: var(--ds-surface-bg, #0b0f19); border-color: var(--ds-surface-border, rgba(255, 255, 255, 0.08)); color: var(--ds-text-primary, #f8fafc);"
    class="flex flex-wrap items-center justify-between gap-3 border p-3.5 rounded-2xl shadow-sm"
  >
    <div class="flex items-center gap-2">
      <Button
        size="sm"
        themeKey="networks.select_all_btn"
        onclick={onToggleAll}
      >
        {allSelected ? t("common.deselect_all") : t("common.select_all")}
      </Button>

      {#if selectedCount > 0}
        <span
          class="text-xs font-semibold text-violet-600 dark:text-violet-400 animate-pulse px-2"
        >
          {selectedCount}
          {t("networks.selected_count")}
        </span>
      {/if}

      <span
        class="text-xs text-slate-400 dark:text-slate-500 px-2 font-semibold"
      >
        {t("networks.net_count_found").replace(
          "{count}",
          String(totalFilteredCount),
        )}
      </span>
    </div>

    <div class="flex items-center gap-2">
      <Button
        size="sm"
        themeKey="networks.prune_btn"
        onclick={onPrune}
      >
        {t("networks.prune_btn")}
      </Button>
      <Button
        size="sm"
        themeKey="networks.delete_btn"
        disabled={selectedCount === 0}
        onclick={onDeleteSelected}
      >
        {t("networks.delete_selected")}
      </Button>
    </div>
  </div>
</div>
