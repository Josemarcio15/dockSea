<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import type { PortMapping, EnvVar } from "./types";
  import PortsInputList from "./PortsInputList.svelte";
  import EnvsInputList from "./EnvsInputList.svelte";
  import VolumesInputList from "./VolumesInputList.svelte";
  import CommandsInputList from "./CommandsInputList.svelte";
  import ProfileSaveBar from "./ProfileSaveBar.svelte";
  import ImageCombobox from "./ImageCombobox.svelte";

  let {
    image = $bindable(""),
    imageOptions = [],
    containerName = $bindable(""),
    projectName = $bindable(""),
    ports = $bindable([]),
    envs = $bindable([]),
    volumes = $bindable([]),
    network = $bindable(""),
    restartPolicy = $bindable(""),
    commands = $bindable([]),
    description = $bindable(""),
    profileName = $bindable(""),
    existingVolumes = [],
    existingNetworks = [],
    hasEmptyVolume = false,
    saveDisabled = false,
    nameAlreadyExists = false,
    suggestedProfileName = "",
    loadedProfileId = null,
    isNameChanged = false,
    onModified = () => {},
    onTriggerSave = () => {},
  }: {
    image: string;
    imageOptions?: string[];
    containerName: string;
    projectName: string;
    ports: PortMapping[];
    envs: EnvVar[];
    volumes: any[];
    network: string;
    restartPolicy: string;
    commands: string[];
    description: string;
    profileName: string;
    existingVolumes: string[];
    existingNetworks: string[];
    hasEmptyVolume: boolean;
    saveDisabled: boolean;
    nameAlreadyExists: boolean;
    suggestedProfileName?: string;
    loadedProfileId: string | null;
    isNameChanged: boolean;
    onModified: () => void;
    onTriggerSave: () => void;
  } = $props();
  let networkOpen = $state(false);
  let networkRoot: HTMLDivElement | null = $state(null);

  const networkChoices = $derived(
    Array.from(new Set(["bridge", "host", "none", ...existingNetworks])),
  );

  $effect(() => {
    if (!networkOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (networkRoot && !networkRoot.contains(e.target as Node)) {
        networkOpen = false;
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  });
</script>

<!-- Save Profile Card -->
<ProfileSaveBar
  bind:profileName
  {saveDisabled}
  {loadedProfileId}
  {isNameChanged}
  {nameAlreadyExists}
  suggestedName={suggestedProfileName}
  {onTriggerSave}
/>

<!-- Image name -->
<div class="flex flex-col gap-2 rounded-2xl border border-indigo-400/15 bg-[#15132b]/80 p-3.5">
  <label
    for="config-image"
    class="inline-flex items-center gap-2 text-xs font-bold text-white"
  >
    <svg class="w-4 h-4 text-violet-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path stroke-linecap="round" stroke-linejoin="round" d="M21 15l-5-5L5 21" />
    </svg>
    {t("container_profiles.image_label")}
  </label>
  <ImageCombobox bind:value={image} options={imageOptions} {onModified} />
</div>

<!-- Container Name + Project Name -->
<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
  <div class="flex flex-col gap-2 rounded-2xl border border-indigo-400/15 bg-[#15132b]/80 p-3.5">
    <label
      for="config-container-name"
      class="inline-flex items-center gap-2 text-xs font-bold text-white"
    >
      <svg class="w-4 h-4 text-violet-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path stroke-linecap="round" stroke-linejoin="round" d="M3 9h18M8 6.5h.01M11 6.5h.01" />
      </svg>
      {t("images.config_container_name")}
    </label>
    <input
      id="config-container-name"
      type="text"
      class="w-full px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
      bind:value={containerName}
      oninput={onModified}
      placeholder={t("images.config_placeholder_container")}
    />
  </div>

  <div class="flex flex-col gap-2 rounded-2xl border border-indigo-400/15 bg-[#15132b]/80 p-3.5">
    <label
      for="config-project-name"
      class="inline-flex items-center gap-2 text-xs font-bold text-white"
    >
      <svg class="w-4 h-4 text-violet-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z" />
      </svg>
      {t("images.config_project_name")}
    </label>
    <input
      id="config-project-name"
      type="text"
      class="w-full px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
      bind:value={projectName}
      oninput={onModified}
      placeholder={t("images.config_placeholder_project")}
    />
  </div>
</div>

<!-- Ports + Network -->
<div class="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
  <div class="rounded-2xl border border-indigo-400/15 bg-[#15132b]/80 p-3.5">
    <PortsInputList bind:ports {onModified} />
  </div>
  <div class="flex flex-col gap-2.5 rounded-2xl border border-indigo-400/15 bg-[#15132b]/80 p-3.5" bind:this={networkRoot}>
    <label
      for="config-network"
      class="inline-flex items-center gap-2 text-xs font-bold text-white py-0.5"
    >
      <svg class="w-4 h-4 text-violet-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 3l7 4v5c0 5-3.5 8.5-7 9.5-3.5-1-7-4.5-7-9.5V7l7-4z" />
        <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4" />
      </svg>
      {t("images.config_network")}
    </label>
    <div class="relative">
      <input
        id="config-network"
        type="text"
        autocomplete="off"
        class="w-full pl-3.5 pr-9 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
        placeholder={t("images.config_placeholder_network")}
        bind:value={network}
        oninput={onModified}
      />
      <button
        type="button"
        tabindex="-1"
        aria-label="Selecionar rede"
        class="absolute inset-y-0 right-0 px-3 text-slate-400 hover:text-violet-300 cursor-pointer bg-transparent border-none"
        onclick={() => (networkOpen = !networkOpen)}
      >
        <svg
          class="w-3.5 h-3.5 transition-transform {networkOpen ? 'rotate-180' : ''}"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      {#if networkOpen}
        <div
          class="absolute z-40 mt-1.5 w-full max-h-48 overflow-y-auto rounded-xl border border-violet-500/30 bg-[#0b0a18] shadow-2xl shadow-black/70 p-1 flex flex-col gap-0.5"
        >
          {#each networkChoices as net (net)}
            <button
              type="button"
              class="w-full px-3 py-2 rounded-lg text-left text-xs text-slate-200 hover:bg-violet-500/20 cursor-pointer border-none bg-transparent transition-colors {network === net ? 'bg-violet-500/15 text-violet-200 font-semibold' : ''}"
              onmousedown={(e) => {
                e.preventDefault();
                network = net;
                networkOpen = false;
                onModified();
              }}
            >
              {net}
            </button>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</div>

<!-- Restart policy -->
<div class="flex flex-col gap-2.5 rounded-2xl border border-indigo-400/15 bg-[#15132b]/80 p-3.5">
  <label
    for="config-restart"
    class="inline-flex items-center gap-2 text-xs font-bold text-white py-0.5"
  >
    <svg class="w-4 h-4 text-violet-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path stroke-linecap="round" stroke-linejoin="round" d="M12 3l7 4v5c0 5-3.5 8.5-7 9.5-3.5-1-7-4.5-7-9.5V7l7-4z" />
      <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4" />
    </svg>
    {t("containers.card_restart")}
  </label>
  <div class="relative">
    <select
      id="config-restart"
      style="background-image: none;"
      class="w-full appearance-none pl-3.5 pr-9 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
      bind:value={restartPolicy}
      onchange={onModified}
    >
      <option value="" class="bg-[#0b0a18] text-slate-400">—</option>
      <option value="no" class="bg-[#0b0a18] text-slate-100">{t("containers.card_restart_no")}</option>
      <option value="always" class="bg-[#0b0a18] text-slate-100">{t("containers.card_restart_always")}</option>
      <option value="unless-stopped" class="bg-[#0b0a18] text-slate-100">{t("containers.card_restart_unless_stopped")}</option>
      <option value="on-failure" class="bg-[#0b0a18] text-slate-100">{t("containers.card_restart_on_failure")}</option>
    </select>
    <span class="pointer-events-none absolute inset-y-0 right-0 px-3 flex items-center text-slate-400">
      <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
      </svg>
    </span>
  </div>
</div>

<!-- Env (full width) -->
<div class="rounded-2xl border border-indigo-400/15 bg-[#15132b]/80 p-3.5">
  <EnvsInputList bind:envs {onModified} />
</div>

<!-- Volumes + Command -->
<div class="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
  <div class="rounded-2xl border border-indigo-400/15 bg-[#15132b]/80 p-3.5">
    <VolumesInputList
      {image}
      bind:volumes
      {existingVolumes}
      {hasEmptyVolume}
      {onModified}
    />
  </div>
  <div class="rounded-2xl border border-indigo-400/15 bg-[#15132b]/80 p-3.5">
    <CommandsInputList bind:commands {onModified} />
  </div>
</div>

<!-- Description / Logs -->
<div class="flex flex-col gap-2 rounded-2xl border border-indigo-400/15 bg-[#15132b]/80 p-3.5">
  <label
    for="config-description"
    class="inline-flex items-center gap-2 text-xs font-bold text-white"
  >
    <svg class="w-4 h-4 text-violet-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path stroke-linecap="round" stroke-linejoin="round" d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z" />
      <path stroke-linecap="round" stroke-linejoin="round" d="M14 2v6h6M8 13h8M8 17h5" />
    </svg>
    {t("images.config_desc")}
  </label>
  <textarea
    id="config-description"
    class="w-full px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors resize-y min-h-16"
    placeholder={t("images.config_placeholder_desc")}
    bind:value={description}
    oninput={onModified}
  ></textarea>
</div>
