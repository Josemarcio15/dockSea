<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";

  let {
    profileName = $bindable(""),
    saveDisabled = false,
    loadedProfileId = null,
    isNameChanged = false,
    nameAlreadyExists = false,
    suggestedName = "",
    onTriggerSave = () => {},
  }: {
    profileName: string;
    saveDisabled: boolean;
    loadedProfileId: string | null;
    isNameChanged: boolean;
    nameAlreadyExists: boolean;
    suggestedName?: string;
    onTriggerSave: () => void;
  } = $props();
</script>

<div
  class="flex flex-col gap-2.5 p-3.5 rounded-2xl border border-indigo-400/15 bg-[#15132b]/80"
>
  <label
    for="config-profile-name"
    class="inline-flex items-center gap-2 text-xs font-bold text-white"
  >
    <svg class="w-4 h-4 text-violet-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.118a7.5 7.5 0 0115 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.5-1.632z" />
    </svg>
    {t("images.config_save_profile")}
  </label>
  <div class="flex gap-3 items-center">
    <input
      id="config-profile-name"
      type="text"
      class="flex-1 px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
      placeholder={t("images.config_placeholder_profile")}
      bind:value={profileName}
    />
    <button
      type="button"
      data-theme-key="config_modal.save_profile_btn"
      disabled={saveDisabled}
      onclick={onTriggerSave}
      class="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold text-white bg-linear-to-r from-indigo-500 via-violet-500 to-purple-600 hover:from-indigo-400 hover:via-violet-400 hover:to-purple-500 border border-violet-300/30 shadow-[0_6px_18px_rgba(124,58,237,0.4)] cursor-pointer transition-all shrink-0 disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none"
    >
      <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M17 21H7a2 2 0 01-2-2V5a2 2 0 012-2h7l5 5v11a2 2 0 01-2 2z" />
        <path stroke-linecap="round" stroke-linejoin="round" d="M17 21v-8H7v8M7 3v5h8" />
      </svg>
      {loadedProfileId
        ? t("images.config_btn_update")
        : t("config_modal.save_profile_btn")}
    </button>
  </div>
  {#if nameAlreadyExists}
    <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-red-400 font-semibold mt-0.5">
      <span>Já existe um perfil com este nome.</span>
      {#if suggestedName}
        <button
          type="button"
          class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-300 cursor-pointer transition-colors"
          onclick={() => (profileName = suggestedName)}
        >
          Usar "{suggestedName}"
        </button>
      {/if}
    </div>
  {/if}
</div>
