<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import type { EnvVar } from "./types";

  let {
    envs = $bindable([]),
    onModified = () => {},
  }: {
    envs: EnvVar[];
    onModified: () => void;
  } = $props();

  let draftName = $state("");
  let draftValue = $state("");

  function addEnv() {
    if (envs.length === 0 && !draftName.trim() && !draftValue.trim()) {
      envs = [{ name: "", value: "" }];
      onModified();
      return;
    }
    if (draftName.trim() || draftValue.trim()) {
      envs = [...envs, { name: draftName.trim(), value: draftValue }];
      draftName = "";
      draftValue = "";
      onModified();
      return;
    }
    envs = [...envs, { name: "", value: "" }];
    onModified();
  }

  function removeEnv(idx: number) {
    envs = envs.filter((_, i) => i !== idx);
    onModified();
  }
</script>

<div class="flex flex-col gap-2.5">
  <div class="flex items-center justify-between gap-2">
    <span class="inline-flex items-center gap-2 text-xs font-bold text-white">
      <svg class="w-4 h-4 text-violet-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 3a9 9 0 100 18c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16a5 5 0 005-5c0-4.42-4.03-8-9-8z" />
        <circle cx="7.5" cy="10.5" r="1" fill="currentColor" />
        <circle cx="10.5" cy="7.5" r="1" fill="currentColor" />
        <circle cx="14.5" cy="7.5" r="1" fill="currentColor" />
      </svg>
      {t("images.config_envs")}
    </span>
    <button
      type="button"
      class="px-3.5 py-1.5 rounded-full text-[11px] font-bold text-white bg-linear-to-r from-indigo-500 via-violet-500 to-purple-600 hover:from-indigo-400 hover:via-violet-400 hover:to-purple-500 border border-violet-300/25 shadow-[0_4px_14px_rgba(124,58,237,0.4)] cursor-pointer transition-all shrink-0"
      onclick={addEnv}
    >
      {t("images.config_add_env")}
    </button>
  </div>

  {#if envs.length === 0}
    <div class="flex gap-2.5 items-center">
      <input
        type="text"
        class="flex-1 min-w-0 px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
        placeholder={t("images.config_placeholder_env_name")}
        bind:value={draftName}
        oninput={() => {
          if (draftName || draftValue) {
            envs = [{ name: draftName, value: draftValue }];
            draftName = "";
            draftValue = "";
            onModified();
          }
        }}
      />
      <span class="text-slate-400 text-xs font-semibold shrink-0">=</span>
      <input
        type="text"
        class="flex-1 min-w-0 px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
        placeholder={t("images.config_placeholder_env_value")}
        bind:value={draftValue}
        oninput={() => {
          if (draftName || draftValue) {
            envs = [{ name: draftName, value: draftValue }];
            draftName = "";
            draftValue = "";
            onModified();
          }
        }}
      />
    </div>
  {:else}
    {#each envs as env, i}
      <div class="flex gap-2.5 items-center">
        <input
          type="text"
          class="flex-1 min-w-0 px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
          placeholder={t("images.config_placeholder_env_name")}
          bind:value={env.name}
          oninput={onModified}
        />
        <span class="text-slate-400 text-xs font-semibold shrink-0">=</span>
        <input
          type="text"
          class="flex-1 min-w-0 px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
          placeholder={t("images.config_placeholder_env_value")}
          bind:value={env.value}
          oninput={onModified}
        />
        {#if envs.length > 1 || env.name || env.value}
          <button
            type="button"
            aria-label={t("config_modal.remove_item_btn")}
            class="w-6 h-6 rounded-full bg-violet-600/80 hover:bg-violet-500 text-white text-[11px] font-bold flex items-center justify-center cursor-pointer border border-violet-300/30 transition-colors shrink-0"
            onclick={() => removeEnv(i)}
          >
            ✕
          </button>
        {/if}
      </div>
    {/each}
  {/if}
</div>
