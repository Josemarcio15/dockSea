<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import { notifyWarning } from "$shared/stores/notification.svelte";
  import { Button } from "$shared/components/buttons";
  import NginxEditor from "./NginxEditor.svelte";

  let {
    site = $bindable(),
    content = $bindable(),
    activeTab = $bindable(),
    available = [],
    enabled = [],
    editorKey = 0,
    loadingFile = false,
    busy = null,
    onOpenSite,
    onNewSite,
    onRun,
    onRequestDelete,
    onViewLogs,
  }: {
    site: string;
    content: string;
    activeTab: "available" | "enabled";
    available: string[];
    enabled: string[];
    editorKey: number;
    loadingFile: boolean;
    busy: string | null;
    onOpenSite: (filename: string) => void;
    onNewSite: () => void;
    onRun: (action: "enable" | "test" | "restart" | "save") => void;
    onRequestDelete: () => void;
    onViewLogs: () => void;
  } = $props();

  let siteFilter = $state("");

  const activeSites = $derived(activeTab === "available" ? available : enabled);
  const filteredSites = $derived.by(() => {
    const q = siteFilter.trim().toLowerCase();
    return q ? activeSites.filter((name) => name.toLowerCase().includes(q)) : activeSites;
  });
</script>

<section
  class="space-y-6 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b0f19] p-6 shadow-sm"
>
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div
      class="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-1"
    >
      <button
        type="button"
        class="px-4 py-1.5 rounded-lg text-xs font-bold {activeTab ===
        'available'
          ? 'bg-violet-600 text-white'
          : 'text-slate-600'}"
        onclick={() => (activeTab = "available")}
      >
        {t("extras.sites_available")} ({available.length})
      </button>
      <button
        type="button"
        class="px-4 py-1.5 rounded-lg text-xs font-bold {activeTab === 'enabled'
          ? 'bg-violet-600 text-white'
          : 'text-slate-600'}"
        onclick={() => (activeTab = "enabled")}
      >
        {t("extras.sites_enabled")} ({enabled.length})
      </button>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        themeKey="extras.test_nginx_btn"
        loading={busy === "test"}
        onclick={() => onRun("test")}
      >
        {t("extras.test_nginx")}
      </Button>
      <Button
        size="sm"
        themeKey="extras.restart_nginx_btn"
        loading={busy === "restart"}
        onclick={() => onRun("restart")}
      >
        {t("extras.restart_nginx")}
      </Button>
      <Button size="sm" themeKey="extras.view_logs_btn" onclick={onViewLogs}>
        {t("extras.view_logs")}
      </Button>
      <Button
        size="sm"
        themeKey="extras.delete_file_btn"
        disabled={!site.trim() || !!busy}
        onclick={() =>
          site.trim()
            ? onRequestDelete()
            : notifyWarning(t("extras.select_file_warn"))}
      >
        {t("extras.delete_file")}
      </Button>
      <Button size="sm" themeKey="extras.new_site_btn" onclick={onNewSite}>
        {t("extras.new_site")}
      </Button>
    </div>
  </div>

  <div class="space-y-3">
    <div class="relative max-w-sm">
      <svg
        class="pointer-events-none w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      >
        <circle cx="11" cy="11" r="7" />
        <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35" />
      </svg>
      <input
        type="text"
        bind:value={siteFilter}
        placeholder={`${t("common.search")}...`}
        class="w-full pl-9 pr-8 py-2 rounded-xl text-xs border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-violet-500 transition-colors"
      />
      {#if siteFilter}
        <button
          type="button"
          aria-label={t("common.close")}
          class="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-200 cursor-pointer bg-transparent border-none"
          onclick={() => (siteFilter = "")}
        >
          ✕
        </button>
      {/if}
    </div>

    <div class="min-h-12 flex items-center">
      {#if filteredSites.length > 0}
        <div class="flex flex-wrap gap-2">
          {#each filteredSites as filename}
            <button
              type="button"
              class="px-3 py-1.5 rounded-xl text-xs font-mono border transition-colors {site ===
              filename
                ? 'border-violet-500 bg-violet-600 text-white shadow-md shadow-violet-500/25 dark:bg-violet-600 dark:text-white'
                : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:border-violet-400 hover:bg-violet-50 dark:hover:bg-violet-950/30'}"
              onclick={() => onOpenSite(filename)}
            >
              {filename}
            </button>
          {/each}
        </div>
      {:else if siteFilter.trim()}
        <span class="text-xs text-slate-400">
          Nenhum site encontrado para "{siteFilter.trim()}".
        </span>
      {/if}
    </div>
  </div>

  <NginxEditor
    bind:site
    bind:content
    tab={activeTab}
    {editorKey}
    loading={loadingFile}
  />

  <div class="flex flex-wrap gap-2.5 pt-2">
    <Button
      size="md"
      themeKey="extras.enable_site_btn"
      loading={busy === "enable"}
      onclick={() => onRun("enable")}
    >
      {t("extras.btn_enable")}
    </Button>
    <Button
      size="md"
      themeKey="extras.save_site_btn"
      loading={busy === "save"}
      onclick={() => onRun("save")}
    >
      {t("extras.btn_save")}
    </Button>
  </div>
</section>
