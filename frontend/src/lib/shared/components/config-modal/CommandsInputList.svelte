<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";

  let {
    commands = $bindable([]),
    onModified = () => {},
  }: {
    commands: string[];
    onModified: () => void;
  } = $props();

  let draftCommand = $state("");
  let copiedIdx = $state<number | null>(null);

  function addCommand() {
    if (commands.length === 0 && !draftCommand.trim()) {
      commands = [""];
      onModified();
      return;
    }
    if (draftCommand.trim()) {
      const cleaned = commands.length === 1 && commands[0] === "" ? [] : commands;
      commands = [...cleaned, draftCommand.trim()];
      draftCommand = "";
      onModified();
      return;
    }
    commands = [...commands, ""];
    onModified();
  }

  function removeCommand(idx: number) {
    commands = commands.filter((_, i) => i !== idx);
    onModified();
  }

  async function copyCommand(cmd: string, idx: number) {
    try {
      await navigator.clipboard.writeText(cmd);
      copiedIdx = idx;
      setTimeout(() => {
        if (copiedIdx === idx) copiedIdx = null;
      }, 1200);
    } catch {
      // ignore clipboard errors
    }
  }
</script>

<div class="flex flex-col gap-2.5">
  <div class="flex items-center justify-between gap-2">
    <span class="inline-flex items-center gap-2 text-xs font-bold text-white">
      <svg class="w-4 h-4 text-violet-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <path stroke-linecap="round" stroke-linejoin="round" d="M7 9l3 3-3 3M13 15h4" />
      </svg>
      {t("images.config_command")}
    </span>
    <button
      type="button"
      class="px-3.5 py-1.5 rounded-full text-[11px] font-bold text-white bg-linear-to-r from-indigo-500 via-violet-500 to-purple-600 hover:from-indigo-400 hover:via-violet-400 hover:to-purple-500 border border-violet-300/25 shadow-[0_4px_14px_rgba(124,58,237,0.4)] cursor-pointer transition-all shrink-0"
      onclick={addCommand}
    >
      {t("images.config_add_command")}
    </button>
  </div>

  {#if commands.length === 0}
    <input
      type="text"
      class="w-full px-3.5 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
      placeholder={t("images.config_placeholder_command")}
      bind:value={draftCommand}
      oninput={() => {
        if (draftCommand) {
          commands = [draftCommand];
          draftCommand = "";
          onModified();
        }
      }}
    />
  {:else}
    {#each commands as cmd, i}
      <div class="flex gap-2.5 items-center">
        <div class="relative flex-1 min-w-0">
          <input
            type="text"
            class="w-full pl-3.5 pr-9 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
            placeholder={t("images.config_placeholder_command")}
            bind:value={commands[i]}
            oninput={onModified}
          />
          {#if cmd}
            <button
              type="button"
              title={copiedIdx === i ? "✓" : t("config_modal.json_copy_btn")}
              class="absolute inset-y-0 right-0 px-3 text-slate-400 hover:text-violet-300 cursor-pointer bg-transparent border-none flex items-center"
              onclick={() => copyCommand(commands[i], i)}
            >
              {#if copiedIdx === i}
                <svg class="w-3.5 h-3.5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              {:else}
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                </svg>
              {/if}
            </button>
          {/if}
        </div>
        {#if commands.length > 1 || cmd}
          <button
            type="button"
            aria-label={t("config_modal.remove_item_btn")}
            class="w-6 h-6 rounded-full bg-violet-600/80 hover:bg-violet-500 text-white text-[11px] font-bold flex items-center justify-center cursor-pointer border border-violet-300/30 transition-colors shrink-0"
            onclick={() => removeCommand(i)}
          >
            ✕
          </button>
        {/if}
      </div>
    {/each}
  {/if}

  <div class="inline-flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5 leading-relaxed">
    <svg class="w-3.5 h-3.5 text-indigo-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <circle cx="12" cy="12" r="9" />
      <path stroke-linecap="round" stroke-linejoin="round" d="M12 16v-4M12 8h.01" />
    </svg>
    <span>{t("images.config_command_hint")}</span>
  </div>
</div>
