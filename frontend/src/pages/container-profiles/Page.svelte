<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import { useRefreshKey } from "$shared/stores/refresh.svelte";
  import { navigation } from "$navigation/navigation.svelte";
  import StatusBanner from "$shared/components/StatusBanner.svelte";
  import DockerseaLoading from "$shared/components/DockerseaLoading.svelte";
  import ConfigModal from "$shared/components/ConfigModal.svelte";
  import ConfirmDialog from "$shared/components/ConfirmDialog.svelte";
  import TaskProgressModal from "$shared/components/TaskProgressModal.svelte";
  import { Button } from "$shared/components/buttons";
  import { viewModeStore } from "$shared/stores/viewMode.svelte";
  import ContainerProfileCard from "./components/ContainerProfileCard.svelte";
  import { createContainerProfilesStore } from "./store.svelte";

  let { data } = $props();

  const store = createContainerProfilesStore(
    () => data?.activeVps,
    () => data?.activeProfile?.id || "default",
  );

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

    <Button route="container-profiles" themeKey="container_profiles.new_btn" size="sm" onclick={() => store.openCreate()}>
      {t("container_profiles.new_btn")}
    </Button>
  </div>

  <StatusBanner />

  {#if store.loading}
    <DockerseaLoading message={t("common.loading")} />
  {:else if store.configs.length === 0}
    <div
      class="text-sm text-slate-400 dark:text-slate-500 py-16 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-3xl bg-slate-50/20"
    >
      {t("container_profiles.empty")}
    </div>
  {:else}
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

<TaskProgressModal
  bind:show={store.showPull}
  title={t("container_profiles.pull_title", { image: store.pullImageName })}
  eventPrefix="docker:image:pull"
  oncomplete={store.onPullComplete}
/>
