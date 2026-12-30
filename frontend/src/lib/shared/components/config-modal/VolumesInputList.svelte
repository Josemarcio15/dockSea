<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import type { VolumeMapping } from "./types";
  import { getDefaultContainerPath } from "./types";

  let {
    image = "",
    volumes = $bindable([]),
    existingVolumes = [],
    hasEmptyVolume = false,
    onModified = () => {},
  }: {
    image: string;
    volumes: VolumeMapping[];
    existingVolumes: string[];
    hasEmptyVolume: boolean;
    onModified: () => void;
  } = $props();

  let draftHost = $state("");
  let draftContainer = $state("");

  function addVolume() {
    if (volumes.length === 0 && !draftHost.trim() && !draftContainer.trim()) {
      volumes = [{ host: "", container: "" }];
      onModified();
      return;
    }
    if (draftHost.trim() || draftContainer.trim()) {
      volumes = [...volumes, { host: draftHost.trim(), container: draftContainer.trim() }];
      draftHost = "";
      draftContainer = "";
      onModified();
      return;
    }
    volumes = [...volumes, { host: "", container: "" }];
    onModified();
  }

  function removeVolume(idx: number) {
    volumes = volumes.filter((_, i) => i !== idx);
    onModified();
  }
</script>

<div class="flex flex-col gap-2.5">
  <div class="flex items-center justify-between gap-2">
    <span class="inline-flex items-center gap-2 text-xs font-bold text-white">
      <svg class="w-4 h-4 text-violet-400 shrink-0" viewBox="0 0 24 24" fill="currentColor">
        <path d="M19.5 21a3 3 0 003-3v-7.5a3 3 0 00-3-3h-6.379a.75.75 0 01-.53-.22L11.47 6.16A2.25 2.25 0 009.879 5.5H4.5a3 3 0 00-3 3V18a3 3 0 003 3h15z" />
      </svg>
      {t("images.config_volumes")}
    </span>
    <button
      type="button"
      class="px-3.5 py-1.5 rounded-full text-[11px] font-bold text-white bg-linear-to-r from-indigo-500 via-violet-500 to-purple-600 hover:from-indigo-400 hover:via-violet-400 hover:to-purple-500 border border-violet-300/25 shadow-[0_4px_14px_rgba(124,58,237,0.4)] cursor-pointer transition-all shrink-0"
      onclick={addVolume}
    >
      {t("images.config_add_volume")}
    </button>
  </div>

  {#if volumes.length === 0}
    <div class="flex gap-2.5 items-center">
      <input
        type="text"
        class="flex-1 min-w-0 px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
        placeholder={t("images.config_placeholder_vol_host")}
        bind:value={draftHost}
        list="volumes-datalist"
        oninput={() => {
          if (draftHost || draftContainer) {
            volumes = [{ host: draftHost, container: draftContainer }];
            draftHost = "";
            draftContainer = "";
            onModified();
          }
        }}
      />
      <span class="text-slate-400 text-xs font-semibold shrink-0">:</span>
      <input
        type="text"
        class="flex-1 min-w-0 px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
        placeholder={t("images.config_placeholder_vol_container")}
        bind:value={draftContainer}
        oninput={() => {
          if (draftHost || draftContainer) {
            volumes = [{ host: draftHost, container: draftContainer }];
            draftHost = "";
            draftContainer = "";
            onModified();
          }
        }}
      />
    </div>
  {:else}
    {#each volumes as vol, i}
      <div class="flex gap-2.5 items-center">
        <input
          type="text"
          class="flex-1 min-w-0 px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
          placeholder={t("images.config_placeholder_vol_host")}
          bind:value={vol.host}
          oninput={onModified}
          list="volumes-datalist"
        />
        <span class="text-slate-400 text-xs font-semibold shrink-0">:</span>
        <input
          type="text"
          class="flex-1 min-w-0 px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
          placeholder={vol.host
            ? getDefaultContainerPath(image)
            : t("images.config_placeholder_vol_container")}
          bind:value={vol.container}
          oninput={onModified}
        />
        {#if volumes.length > 1 || vol.host || vol.container}
          <button
            type="button"
            aria-label={t("config_modal.remove_item_btn")}
            class="w-6 h-6 rounded-full bg-violet-600/80 hover:bg-violet-500 text-white text-[11px] font-bold flex items-center justify-center cursor-pointer border border-violet-300/30 transition-colors shrink-0"
            onclick={() => removeVolume(i)}
          >
            ✕
          </button>
        {/if}
      </div>
    {/each}
  {/if}

  <datalist id="volumes-datalist">
    {#each existingVolumes as vol}
      <option value={vol}></option>
    {/each}
  </datalist>
  {#if hasEmptyVolume}
    <div class="text-xs text-red-400 font-semibold mt-0.5">
      {t("images.config_empty_volume_warning")}
    </div>
  {/if}
</div>
