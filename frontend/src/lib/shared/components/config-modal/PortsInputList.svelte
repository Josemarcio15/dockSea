<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import type { PortMapping } from "./types";

  let {
    ports = $bindable([]),
    onModified = () => {},
  }: {
    ports: PortMapping[];
    onModified: () => void;
  } = $props();

  let draftExternal = $state("");
  let draftInternal = $state("");

  function addPort() {
    if (ports.length === 0 && !draftExternal.trim() && !draftInternal.trim()) {
      ports = [{ external: "", internal: "" }];
      onModified();
      return;
    }
    if (draftExternal.trim() || draftInternal.trim()) {
      ports = [...ports, { external: draftExternal.trim(), internal: draftInternal.trim() }];
      draftExternal = "";
      draftInternal = "";
      onModified();
      return;
    }
    ports = [...ports, { external: "", internal: "" }];
    onModified();
  }

  function removePort(idx: number) {
    ports = ports.filter((_, i) => i !== idx);
    onModified();
  }
</script>

<div class="flex flex-col gap-2.5">
  <div class="flex items-center justify-between gap-2">
    <span class="inline-flex items-center gap-2 text-xs font-bold text-white">
      <svg class="w-4 h-4 text-violet-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
      </svg>
      {t("images.config_ports")}
    </span>
    <button
      type="button"
      class="px-3.5 py-1.5 rounded-full text-[11px] font-bold text-white bg-linear-to-r from-indigo-500 via-violet-500 to-purple-600 hover:from-indigo-400 hover:via-violet-400 hover:to-purple-500 border border-violet-300/25 shadow-[0_4px_14px_rgba(124,58,237,0.4)] cursor-pointer transition-all shrink-0"
      onclick={addPort}
    >
      {t("images.config_add_port")}
    </button>
  </div>

  {#if ports.length === 0}
    <div class="flex gap-2.5 items-center">
      <input
        type="text"
        class="flex-1 min-w-0 px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
        placeholder={t("images.config_placeholder_port_ext")}
        bind:value={draftExternal}
        oninput={() => {
          if (draftExternal || draftInternal) {
            ports = [{ external: draftExternal, internal: draftInternal }];
            draftExternal = "";
            draftInternal = "";
            onModified();
          }
        }}
      />
      <span class="text-slate-400 text-xs font-semibold shrink-0">→</span>
      <input
        type="text"
        class="flex-1 min-w-0 px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
        placeholder={t("images.config_placeholder_port_int")}
        bind:value={draftInternal}
        oninput={() => {
          if (draftExternal || draftInternal) {
            ports = [{ external: draftExternal, internal: draftInternal }];
            draftExternal = "";
            draftInternal = "";
            onModified();
          }
        }}
      />
    </div>
  {:else}
    {#each ports as port, i}
      <div class="flex gap-2.5 items-center">
        <input
          type="text"
          class="flex-1 min-w-0 px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
          placeholder={t("images.config_placeholder_port_ext")}
          bind:value={port.external}
          oninput={onModified}
        />
        <span class="text-slate-400 text-xs font-semibold shrink-0">→</span>
        <input
          type="text"
          class="flex-1 min-w-0 px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
          placeholder={t("images.config_placeholder_port_int")}
          bind:value={port.internal}
          oninput={onModified}
        />
        {#if ports.length > 1 || port.external || port.internal}
          <button
            type="button"
            aria-label={t("config_modal.remove_item_btn")}
            class="w-6 h-6 rounded-full bg-violet-600/80 hover:bg-violet-500 text-white text-[11px] font-bold flex items-center justify-center cursor-pointer border border-violet-300/30 transition-colors shrink-0"
            onclick={() => removePort(i)}
          >
            ✕
          </button>
        {/if}
      </div>
    {/each}
  {/if}
</div>
