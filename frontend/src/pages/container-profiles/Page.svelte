<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import { useRefreshKey } from "$shared/stores/refresh.svelte";
  import { navigation } from "$navigation/navigation.svelte";
  import StatusBanner from "$shared/components/StatusBanner.svelte";
  import DockerseaLoading from "$shared/components/DockerseaLoading.svelte";
  import ConfigModal from "$shared/components/ConfigModal.svelte";
  import ConfirmDialog from "$shared/components/ConfirmDialog.svelte";
  import TaskProgressModal from "$shared/components/TaskProgressModal.svelte";
  import { Button, EditButtonIcon, TrashButtonIcon } from "$shared/components/buttons";
  import { viewModeStore } from "$shared/stores/viewMode.svelte";
  import ContainerProfileCard from "./components/ContainerProfileCard.svelte";
  import GroupModal from "./components/GroupModal.svelte";
  import { createContainerProfilesStore } from "./store.svelte";

  let { data } = $props();

  const store = createContainerProfilesStore(
    () => data?.activeVps,
    () => data?.activeProfile?.id || "default",
  );

  const ungroupedConfigs = $derived(
    store.configs.filter((c) => !c.groupId || !store.groups.some((g) => g.id === c.groupId)),
  );

  const visibleGroups = $derived(
    store.selectedGroupId === "all"
      ? store.groups
      : store.selectedGroupId === "ungrouped"
        ? []
        : store.groups.filter((g) => g.id === store.selectedGroupId),
  );

  function configsInGroup(groupId: string) {
    return store.configs.filter((c) => c.groupId === groupId);
  }

  const COLLAPSED_KEY = "docksea:container-profile-collapsed-groups";
  let collapsedGroups = $state<Record<string, boolean>>(
    (() => {
      try {
        return JSON.parse(localStorage.getItem(COLLAPSED_KEY) || "{}");
      } catch {
        return {};
      }
    })(),
  );

  function toggleGroupCollapsed(key: string) {
    collapsedGroups = { ...collapsedGroups, [key]: !collapsedGroups[key] };
    try {
      localStorage.setItem(COLLAPSED_KEY, JSON.stringify(collapsedGroups));
    } catch {
      /* ignore storage errors */
    }
  }

  $effect(() => {
    useRefreshKey();
    void data?.activeVps?.id;
    void data?.activeProfile?.id;
    store.fetchAll();
  });

  // Atalho vindo da aba Imagens: abre "Novo perfil" com a imagem escolhida
  $effect(() => {
    const pending = navigation.pendingImage;
    if (pending) {
      navigation.pendingImage = "";
      store.openCreate(pending);
    }
  });
</script>

<div class="space-y-6">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div
      class="inline-flex items-center px-5 py-2.5 rounded-2xl bg-linear-to-br from-violet-100 to-fuchsia-100 dark:from-violet-950/40 dark:to-fuchsia-950/40 border border-violet-200/50 dark:border-violet-800/50 self-start shadow-sm"
    >
      <h1
        class="text-2xl font-bold bg-linear-to-r from-violet-600 to-fuchsia-500 bg-clip-text text-transparent m-0"
      >
        {t("container_profiles.title")}
      </h1>
    </div>

    <div class="flex items-center gap-2">
      <Button route="container-profiles" size="sm" onclick={() => store.openCreateGroup()}>
        {t("container_profiles.new_group_btn")}
      </Button>
      <Button route="container-profiles" themeKey="container_profiles.new_btn" size="sm" onclick={() => store.openCreate()}>
        {t("container_profiles.new_btn")}
      </Button>
    </div>
  </div>

  <StatusBanner />

  {#if store.groups.length > 0}
    <div class="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onclick={() => (store.selectedGroupId = "all")}
        class="px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-colors {store.selectedGroupId === 'all'
          ? 'bg-violet-600 border-violet-400 text-white'
          : 'bg-white/5 border-white/10 text-slate-300 hover:border-violet-400/50'}"
      >
        {t("container_profiles.group_filter_all")} ({store.configs.length})
      </button>
      {#each store.groups as grp (grp.id)}
        {@const count = configsInGroup(grp.id).length}
        <button
          type="button"
          onclick={() => (store.selectedGroupId = grp.id)}
          class="px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-colors {store.selectedGroupId === grp.id
            ? 'bg-violet-600 border-violet-400 text-white'
            : 'bg-white/5 border-white/10 text-slate-300 hover:border-violet-400/50'}"
        >
          {grp.name} ({count})
        </button>
      {/each}
      {#if ungroupedConfigs.length > 0}
        <button
          type="button"
          onclick={() => (store.selectedGroupId = "ungrouped")}
          class="px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer transition-colors {store.selectedGroupId === 'ungrouped'
            ? 'bg-violet-600 border-violet-400 text-white'
            : 'bg-white/5 border-white/10 text-slate-300 hover:border-violet-400/50'}"
        >
          {t("container_profiles.group_ungrouped")} ({ungroupedConfigs.length})
        </button>
      {/if}
    </div>
  {/if}

  {#if store.loading}
    <DockerseaLoading message={t("common.loading")} />
  {:else if store.configs.length === 0 && store.groups.length === 0}
    <div
      class="text-sm text-slate-400 dark:text-slate-500 py-16 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-3xl bg-slate-50/20"
    >
      {t("container_profiles.empty")}
    </div>
  {:else if store.groups.length === 0}
    <div class={viewModeStore.getGridClass()}>
      {#each store.configs as cfg (cfg.id)}
        <ContainerProfileCard
          profile={cfg}
          imageReady={data?.activeVps ? store.imageExists(cfg.image) : null}
          remoteStatus={store.remoteStatusOf(cfg.image)}
          onLaunch={() => store.launchFromProfile(cfg)}
          onEdit={() => store.openEdit(cfg)}
          onDelete={() => store.requestDelete(cfg)}
        />
      {/each}
    </div>
  {:else}
    <div class="space-y-8">
      {#each visibleGroups as grp (grp.id)}
        {@const members = configsInGroup(grp.id)}
        {@const isCollapsed = !!collapsedGroups[grp.id]}
        <section class="space-y-3">
          <div class="flex items-center justify-between gap-3 px-1">
            <button
              type="button"
              onclick={() => toggleGroupCollapsed(grp.id)}
              aria-expanded={!isCollapsed}
              class="flex items-center gap-2.5 min-w-0 flex-1 text-left bg-transparent border-none p-0 cursor-pointer group"
            >
              <svg
                class="w-4 h-4 text-slate-400 group-hover:text-violet-300 transition-transform duration-200 shrink-0 {isCollapsed ? '-rotate-90' : 'rotate-0'}"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.5"
              >
                <path stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6" />
              </svg>
              <svg
                class="w-4 h-4 text-violet-400 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
              </svg>
              <h2 class="text-base font-extrabold text-white group-hover:text-violet-200 truncate m-0 transition-colors">
                {grp.name}
              </h2>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-violet-500/15 border border-violet-400/30 text-violet-300 shrink-0">
                {members.length}
              </span>
            </button>
            <div class="flex items-center gap-1.5 shrink-0">
              <EditButtonIcon size="sm" title={t("common.edit")} onclick={() => store.openEditGroup(grp)} />
              <TrashButtonIcon size="sm" onclick={() => store.requestDeleteGroup(grp)} />
            </div>
          </div>

          {#if !isCollapsed}
            {#if members.length === 0}
              <div class="text-xs text-slate-400 py-8 text-center border border-dashed border-slate-200/40 dark:border-slate-800 rounded-2xl">
                {t("container_profiles.group_empty")}
              </div>
            {:else}
              <div class={viewModeStore.getGridClass()}>
                {#each members as cfg (cfg.id)}
                  <ContainerProfileCard
                    profile={cfg}
                    imageReady={data?.activeVps ? store.imageExists(cfg.image) : null}
                    remoteStatus={store.remoteStatusOf(cfg.image)}
                    onLaunch={() => store.launchFromProfile(cfg)}
                    onEdit={() => store.openEdit(cfg)}
                    onDelete={() => store.requestDelete(cfg)}
                  />
                {/each}
              </div>
            {/if}
          {/if}
        </section>
      {/each}

      {#if (store.selectedGroupId === "all" || store.selectedGroupId === "ungrouped") && ungroupedConfigs.length > 0}
        {@const isUngroupedCollapsed = !!collapsedGroups["__ungrouped__"]}
        <section class="space-y-3">
          <button
            type="button"
            onclick={() => toggleGroupCollapsed("__ungrouped__")}
            aria-expanded={!isUngroupedCollapsed}
            class="flex items-center gap-2.5 px-1 text-left bg-transparent border-none p-0 cursor-pointer group"
          >
            <svg
              class="w-4 h-4 text-slate-400 group-hover:text-violet-300 transition-transform duration-200 shrink-0 {isUngroupedCollapsed ? '-rotate-90' : 'rotate-0'}"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6" />
            </svg>
            <h2 class="text-base font-extrabold text-slate-300 group-hover:text-white m-0 transition-colors">
              {t("container_profiles.group_ungrouped")}
            </h2>
            <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-white/5 border border-white/10 text-slate-300">
              {ungroupedConfigs.length}
            </span>
          </button>
          {#if !isUngroupedCollapsed}
            <div class={viewModeStore.getGridClass()}>
              {#each ungroupedConfigs as cfg (cfg.id)}
                <ContainerProfileCard
                  profile={cfg}
                  imageReady={data?.activeVps ? store.imageExists(cfg.image) : null}
                  remoteStatus={store.remoteStatusOf(cfg.image)}
                  onLaunch={() => store.launchFromProfile(cfg)}
                  onEdit={() => store.openEdit(cfg)}
                  onDelete={() => store.requestDelete(cfg)}
                />
              {/each}
            </div>
          {/if}
        </section>
      {/if}
    </div>
  {/if}
</div>

<ConfigModal
  bind:show={store.showModal}
  image={store.modalImage}
  imageOptions={store.imageOptions}
  initialProfile={store.modalProfile}
  hideProfileList={true}
  profileOnly={true}
  savedConfigs={store.configs}
  serverId={data?.activeVps?.id || ""}
  activeVps={data?.activeVps}
  onsubmit={store.launch}
  onsaveprofile={store.saveProfile}
  ondeleteprofile={() => {}}
/>

<ConfirmDialog
  bind:show={store.showDeleteConfirm}
  title={t("container_profiles.delete_title")}
  message={t("container_profiles.delete_message", {
    name: store.profileToDelete?.name || "",
  })}
  confirmText={t("container_profiles.delete_confirm")}
  type="danger"
  onConfirm={store.confirmDelete}
/>

<GroupModal
  bind:show={store.showGroupModal}
  group={store.editingGroup}
  configs={store.configs}
  groups={store.groups}
  onSave={store.saveGroup}
/>

<ConfirmDialog
  bind:show={store.showGroupDeleteConfirm}
  title={t("container_profiles.group_delete_title")}
  message={t("container_profiles.group_delete_message", {
    name: store.groupToDelete?.name || "",
  })}
  confirmText={t("container_profiles.group_delete_confirm")}
  type="danger"
  onConfirm={store.confirmDeleteGroup}
/>

<TaskProgressModal
  bind:show={store.showPull}
  title={t("container_profiles.pull_title", { image: store.pullImageName })}
  eventPrefix="docker:image:pull"
  oncomplete={store.onPullComplete}
/>
