<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import { useRefreshKey } from "$shared/stores/refresh.svelte";
  import StatusBanner from "$shared/components/StatusBanner.svelte";
  import ConfirmDialog from "$shared/components/ConfirmDialog.svelte";
  import { Button } from "$shared/components/buttons";
  import ServerCard from "./components/ServerCard.svelte";
  import { createServersStore } from "./store.svelte";
  import { createConfigStore } from "../config/store.svelte";
  import VpsCard from "../config/VpsCard.svelte";
  import VpsModal from "../config/VpsModal.svelte";
  import DiagnosticModal from "../config/DiagnosticModal.svelte";
  import type { VpsFormData, VpsServer } from "../config/types";
  import type { Route } from "$navigation/navigation.types";

  let { data, navigate }: { data: any; navigate?: (route: Route) => void } =
    $props();

  let activeTab = $state<"list" | "manage">("list");

  const serverStore = createServersStore(() => data);
  const configStore = createConfigStore(() => data);

  $effect(() => {
    useRefreshKey();
    void serverStore.load();
    void configStore.load();
  });

  const diagnosticTitle = $derived(configStore.diagnosticTitle);
  const diagnosticLoading = $derived(configStore.diagnosticLoading);
  const diagnosticResult = $derived(configStore.diagnosticResult);
  const serverToDelete = $derived(configStore.serverToDelete);

  const openCreateModal = () => configStore.openCreate();
  const openEditModal = (server: VpsServer) => configStore.openEdit(server);
  const handleDeleteVps = (server: VpsServer) => configStore.requestDelete(server);

  async function runDiagnostic(vpsData?: VpsFormData) {
    await configStore.test(vpsData);
  }

  async function handleSaveVps(savedForm: VpsFormData) {
    if (!savedForm.name.trim()) return;
    await configStore.save(savedForm);
    await serverStore.load();
  }

  async function confirmDeleteVps() {
    await configStore.confirmDelete();
    await serverStore.load();
  }

  async function handleSelectVps(server: VpsServer) {
    await configStore.select(server);
  }
</script>

<div class="space-y-6">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div
      class="inline-flex items-center px-5 py-2.5 rounded-2xl bg-linear-to-br from-violet-100 to-fuchsia-100 dark:from-violet-950/40 dark:to-fuchsia-950/40 border border-violet-200/50 dark:border-violet-800/50 self-start shadow-sm"
    >
      <h1
        class="text-2xl font-bold bg-linear-to-r from-violet-600 to-fuchsia-500 bg-clip-text text-transparent m-0"
      >
        {t("sidebar.devices")}
      </h1>
    </div>

    <div class="flex items-center gap-2">
      <div
        class="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0b0f19]/80 p-1"
      >
        <button
          type="button"
          onclick={() => (activeTab = "list")}
          class="px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer border-none transition-all {activeTab ===
          'list'
            ? 'bg-violet-600 text-white shadow-sm'
            : 'bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}"
        >
          {t("sidebar.devices")} ({data.servers.length})
        </button>
        <button
          type="button"
          onclick={() => (activeTab = "manage")}
          class="px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer border-none transition-all {activeTab ===
          'manage'
            ? 'bg-violet-600 text-white shadow-sm'
            : 'bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}"
        >
          {t("devices.manage_vps")}
        </button>
      </div>
    </div>
  </div>

  <StatusBanner />

  {#if activeTab === "list"}
    {#if data.servers.length === 0}
      <div
        class="flex flex-col items-center justify-center py-20 px-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-3xl bg-white/80 dark:bg-[#0b0f19]/80 backdrop-blur-sm shadow-sm max-w-2xl mx-auto"
      >
        <h2 class="text-xl font-bold text-slate-800 dark:text-white mb-2">
          {t("devices.empty_title")}
        </h2>
        <p class="text-sm text-slate-500 dark:text-slate-400 mb-6 max-w-md">
          {t("devices.empty_desc")}
        </p>
        <Button
          themeKey="servers.add_first_btn"
          onclick={() => {
            activeTab = "manage";
            openCreateModal();
          }}
        >
          {t("devices.add_first")}
        </Button>
      </div>
    {:else}
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {#each data.servers as server (server.id)}
          <ServerCard
            {server}
            usage={serverStore.usageCache[server.id]}
            isActive={data.activeVps?.id === server.id}
            isLoading={serverStore.loadingUsage[server.id]}
            onRefresh={() => serverStore.fetchUsage(server, true)}
            onActivate={() => serverStore.activate(server)}
            onViewContainers={() => navigate?.("containers")}
          />
        {/each}
      </div>
    {/if}
  {:else}
    <!-- Servidores Configurados (Gerenciar / Adicionar / Editar) -->
    <div
      class="relative rounded-[24px] ds-card border border-[var(--ds-card-border)] backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.45)] p-6 space-y-6 text-slate-100 overflow-hidden"
    >
      <!-- Glow highlight top -->
      <div class="absolute -top-12 -left-12 w-32 h-32 bg-violet-600/15 rounded-full blur-2xl pointer-events-none"></div>

      <div
        class="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h2
            class="text-lg font-extrabold text-white flex items-center gap-2 tracking-tight"
          >
            {t("config.servers_title")}
          </h2>
          <p class="text-xs text-slate-400 mt-1">
            {t("config.servers_desc")}
          </p>
        </div>

        <Button themeKey="config.add_server_btn" onclick={openCreateModal}>
          <span class="text-sm font-normal">+</span>
          {t("config.add_server_btn")}
        </Button>
      </div>

      <!-- Servers List (Rows) -->
      <div class="relative flex flex-col gap-3">
        {#each data.servers as server (server.id)}
          <VpsCard
            {server}
            isActive={data.activeVps?.id === server.id}
            onSelect={handleSelectVps}
            onTest={runDiagnostic}
            onEdit={openEditModal}
            onDelete={handleDeleteVps}
          />
        {:else}
          <div
            class="text-center py-12 border border-dashed border-white/10 rounded-3xl bg-white/[0.02] italic text-slate-400"
          >
            {t("config.empty_servers")}
          </div>
        {/each}
      </div>
    </div>
  {/if}
</div>

<!-- Modal: Criar / Editar VPS -->
<VpsModal
  bind:show={configStore.showVpsModal}
  bind:form={configStore.form}
  onSave={handleSaveVps}
  onTest={runDiagnostic}
  onAutoDetect={configStore.autoDetect}
/>

<!-- Modal: Diagnóstico de Conexão VPS -->
<DiagnosticModal
  bind:show={configStore.showDiagnosticModal}
  title={diagnosticTitle}
  loading={diagnosticLoading}
  result={diagnosticResult}
/>

<!-- Confirmação de Exclusão de VPS Modal -->
<ConfirmDialog
  bind:show={configStore.showDeleteConfirm}
  title="Remover VPS"
  message={`Tem certeza de que deseja remover o servidor '${serverToDelete?.name || ""}'?\nEssa ação não poderá ser desfeita.`}
  confirmText="Remover Servidor"
  type="danger"
  onConfirm={confirmDeleteVps}
/>
