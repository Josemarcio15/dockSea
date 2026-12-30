<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import { untrack } from "svelte";
  import * as VolumeService from "$bindings/volumes/volumeservice.js";
  import * as NetworkService from "$bindings/networks/networkservice.js";
  import type { VpsServer } from "$bindings/core/db/models.js";

  import ConfigSavedProfiles from "./config-modal/ConfigSavedProfiles.svelte";
  import ConfigJsonEditor from "./config-modal/ConfigJsonEditor.svelte";
  import ConfigFieldsForm from "./config-modal/ConfigFieldsForm.svelte";
  import ConfigPersistenceDialog from "./config-modal/ConfigPersistenceDialog.svelte";
  import { getDefaultContainerPath } from "./config-modal/types";
  import { createConfigModalState } from "./config-modal/formState.svelte";

  let {
    show = $bindable(false),
    image = "",
    imageOptions = [],
    initialProfile = null,
    hideProfileList = false,
    profileOnly = false,
    savedConfigs = [],
    serverId = "",
    activeVps,
    onsubmit = (config: any) => {},
    onsaveprofile = (profile: any) => {},
    ondeleteprofile = (profileId: string) => {},
  }: {
    show: boolean;
    image: string;
    imageOptions?: string[];
    initialProfile?: any;
    hideProfileList?: boolean;
    profileOnly?: boolean;
    savedConfigs: any[];
    serverId: string;
    activeVps?: VpsServer;
    onsubmit: (config: any) => void;
    onsaveprofile: (profile: any) => void;
    ondeleteprofile: (profileId: string) => void;
  } = $props();

  let existingVolumes = $state<string[]>([]);
  let existingNetworks = $state<string[]>([]);
  let showConfirmNoVolume = $state(false);

  const form = createConfigModalState(
    () => savedConfigs,
    (p) => onsaveprofile(p),
  );

  $effect(() => {
    if (!show || !activeVps) return;
    existingVolumes = [];
    existingNetworks = [];
    VolumeService.ListVolumes(activeVps)
      .then((vols) => {
        existingVolumes = (vols || []).map((v) => v.name);
      })
      .catch(() => {});
    NetworkService.ListNetworks(activeVps)
      .then((nets) => {
        existingNetworks = (nets || []).map((n) => n.name);
      })
      .catch(() => {});
  });

  $effect(() => {
    if (show) {
      const initial = initialProfile;
      const img = image;
      untrack(() => {
        form.initForImage(img);
        if (initial) form.loadProfile(initial);
      });
    } else {
      untrack(() => form.resetState());
    }
  });

  function validateAndSubmit() {
    if (!form.image.trim()) return;
    if (form.volumes.length === 0) {
      showConfirmNoVolume = true;
    } else {
      submitForm();
    }
  }

  function submitForm() {
    showConfirmNoVolume = false;
    show = false;

    const volList = form.volumes
      .filter((v) => v.host.trim() && v.container.trim())
      .map((v) => `${v.host}:${v.container || getDefaultContainerPath(form.image)}`);
    const commandStr = form.commands.filter((c) => c.trim() !== "").join(" && ");

    onsubmit({
      containerName: form.containerName,
      image: form.image.trim(),
      ports: form.ports,
      envs: form.envs,
      volumes: volList,
      network: form.network,
      restartPolicy: form.restartPolicy,
      projectName: form.projectName,
      command: commandStr || undefined,
    });
  }
</script>

{#if show}
  <div
    class="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center z-50 p-3 sm:p-5"
  >
    <div
      class="relative border border-indigo-500/20 rounded-[24px] shadow-[0_25px_70px_-10px_rgba(0,0,0,0.85),0_0_40px_rgba(109,40,217,0.18)] w-[94vw] max-w-[1180px] h-[92vh] flex flex-col text-slate-100 overflow-hidden bg-linear-to-b from-[#131129] via-[#0e0d21] to-[#0a0918]"
    >
      <!-- Ambient top glow -->
      <div
        class="pointer-events-none absolute -top-24 left-1/4 w-96 h-48 rounded-full bg-violet-600/20 blur-3xl"
      ></div>

      <!-- Header -->
      <div
        class="relative flex justify-between items-center px-6 pt-5 pb-3.5"
      >
        <div class="flex items-center gap-3.5">
          <!-- 3D Purple Cube Icon -->
          <div
            class="w-10 h-10 rounded-xl bg-linear-to-br from-violet-500/25 to-fuchsia-600/20 border border-violet-400/30 flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.35)] shrink-0"
          >
            <svg class="w-6 h-6 text-violet-300" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2.5L3.5 7.25V16.75L12 21.5L20.5 16.75V7.25L12 2.5Z"
                fill="url(#cube-grad)"
                fill-opacity="0.35"
                stroke="url(#cube-stroke)"
                stroke-width="1.7"
                stroke-linejoin="round"
              />
              <path
                d="M3.5 7.25L12 12L20.5 7.25M12 12V21.5"
                stroke="url(#cube-stroke)"
                stroke-width="1.7"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <defs>
                <linearGradient id="cube-grad" x1="3.5" y1="2.5" x2="20.5" y2="21.5" gradientUnits="userSpaceOnUse">
                  <stop stop-color="#c084fc" />
                  <stop offset="1" stop-color="#6366f1" />
                </linearGradient>
                <linearGradient id="cube-stroke" x1="3.5" y1="2.5" x2="20.5" y2="21.5" gradientUnits="userSpaceOnUse">
                  <stop stop-color="#e879f9" />
                  <stop offset="1" stop-color="#818cf8" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <div class="flex flex-col">
            <h2 class="text-lg font-extrabold text-white tracking-tight leading-tight m-0">
              {t("images.config_title")}
            </h2>
            <p class="text-xs text-slate-400 m-0 mt-0.5">
              {t("config_modal.subtitle")}
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-label={t("common.close")}
          class="w-8 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          onclick={() => (show = false)}
        >
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- Segmented Tabs Bar -->
      <div class="px-6 pb-3">
        <div
          class="flex rounded-xl border border-indigo-400/15 bg-[#090817]/80 p-1 shadow-inner"
        >
          <button
            type="button"
            class="flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-bold cursor-pointer border transition-all {form.editorTab === 'fields'
              ? 'bg-linear-to-r from-indigo-600/80 via-violet-600/85 to-purple-600/80 border-violet-400/40 text-white shadow-[0_4px_18px_rgba(124,58,237,0.4)]'
              : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'}"
            onclick={() => (form.editorTab = "fields")}
          >
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 3L3 7.5 12 12l9-4.5L12 3z" />
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 12l9 4.5 9-4.5M3 16.5L12 21l9-4.5" />
            </svg>
            {t("config_modal.tab_fields")}
          </button>
          <button
            type="button"
            class="flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-bold cursor-pointer border transition-all {form.editorTab === 'json'
              ? 'bg-linear-to-r from-indigo-600/80 via-violet-600/85 to-purple-600/80 border-violet-400/40 text-white shadow-[0_4px_18px_rgba(124,58,237,0.4)]'
              : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'}"
            onclick={() => {
              form.editorTab = "json";
              form.syncJsonEditor();
            }}
          >
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            {t("config_modal.tab_config")}
          </button>
        </div>
      </div>

      <!-- Body -->
      <div
        class="px-6 py-2 overflow-y-auto flex-1 grid grid-cols-1 {hideProfileList ? '' : 'lg:grid-cols-[280px_minmax(0,1fr)]'} gap-4 min-h-0"
      >
        {#if !hideProfileList}
          <ConfigSavedProfiles
            {savedConfigs}
            onSelectProfile={form.loadProfile}
            onCreateNew={form.createNewProfile}
            onDeleteProfile={ondeleteprofile}
          />
        {/if}

        <div class="{hideProfileList ? '' : 'lg:col-start-2'} flex flex-col min-w-0 gap-3 pb-2">
          {#if form.editorTab === "json"}
            <ConfigJsonEditor
              bind:jsonEditor={form.jsonEditor}
              jsonMessage={form.jsonMessage}
              jsonIsValid={form.jsonIsValid}
              saveDisabled={form.saveDisabled}
              onLoadExample={form.loadExample}
              onCopyJson={form.copyJson}
              onSaveProfile={form.saveJsonProfile}
              onJsonChange={form.handleJsonChange}
            />
          {/if}

          {#if form.editorTab === "fields"}
            <ConfigFieldsForm
              bind:image={form.image}
              {imageOptions}
              bind:containerName={form.containerName}
              bind:projectName={form.projectName}
              bind:ports={form.ports}
              bind:envs={form.envs}
              bind:volumes={form.volumes}
              bind:network={form.network}
              bind:restartPolicy={form.restartPolicy}
              bind:commands={form.commands}
              bind:description={form.description}
              bind:profileName={form.profileName}
              {existingVolumes}
              {existingNetworks}
              hasEmptyVolume={form.hasEmptyVolume}
              saveDisabled={form.saveDisabled}
              nameAlreadyExists={form.nameAlreadyExists}
              suggestedProfileName={form.suggestedProfileName}
              loadedProfileId={form.loadedProfileId}
              isNameChanged={form.isNameChanged}
              onModified={() => (form.isModified = true)}
              onTriggerSave={() => {
                form.triggerSave();
              }}
            />
          {/if}
        </div>
      </div>

      <!-- Footer -->
      <div
        class="flex justify-end items-center gap-3 px-6 py-3.5 border-t border-indigo-400/10 bg-[#090817]/70"
      >
        <button
          type="button"
          data-theme-key="config_modal.cancel_btn"
          class="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-full text-xs font-semibold text-slate-200 hover:text-white bg-[#17162e] hover:bg-[#222042] border border-white/10 cursor-pointer transition-all"
          onclick={() => (show = false)}
        >
          <svg class="w-3.5 h-3.5 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
          {t("config_modal.cancel_btn")}
        </button>

        {#if profileOnly}
          <button
            type="button"
            data-theme-key="config_modal.create_container_btn"
            disabled={form.saveDisabled || !form.image.trim() || form.hasEmptyVolume}
            class="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full text-xs font-bold text-white bg-linear-to-r from-indigo-500 via-violet-500 to-purple-600 hover:from-indigo-400 hover:via-violet-400 hover:to-purple-500 border border-violet-300/30 shadow-[0_6px_20px_rgba(124,58,237,0.45)] cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none"
            onclick={() => {
              if (form.editorTab === "json") {
                form.saveJsonProfile();
                if (form.jsonIsValid && !form.saveDisabled) show = false;
              } else {
                form.triggerSave();
                show = false;
              }
            }}
          >
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14" />
            </svg>
            {initialProfile ? t("common.save") : t("container_profiles.new_btn")}
          </button>
        {:else}
          <button
            type="button"
            data-theme-key="config_modal.create_container_btn"
            disabled={form.hasEmptyVolume || !form.image.trim()}
            class="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full text-xs font-bold text-white bg-linear-to-r from-indigo-500 via-violet-500 to-purple-600 hover:from-indigo-400 hover:via-violet-400 hover:to-purple-500 border border-violet-300/30 shadow-[0_6px_20px_rgba(124,58,237,0.45)] cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none"
            onclick={validateAndSubmit}
          >
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14" />
            </svg>
            {t("config_modal.create_container_btn")}
          </button>
        {/if}
      </div>
    </div>
  </div>
{/if}

<ConfigPersistenceDialog
  bind:show={showConfirmNoVolume}
  onConfirm={submitForm}
/>
