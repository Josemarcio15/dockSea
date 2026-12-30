<script lang="ts">
  import CodeEditor from "$shared/components/CodeEditor.svelte";

  let {
    jsonEditor = $bindable(""),
    jsonMessage = "",
    jsonIsValid = false,
    saveDisabled = false,
    onLoadExample,
    onCopyJson,
    onSaveProfile,
    onJsonChange,
  }: {
    jsonEditor: string;
    jsonMessage: string;
    jsonIsValid: boolean;
    saveDisabled: boolean;
    onLoadExample: () => void;
    onCopyJson: () => void;
    onSaveProfile: () => void;
    onJsonChange: (val: string) => void;
  } = $props();
</script>

<div
  class="space-y-3 rounded-2xl border border-indigo-400/15 bg-[#15132b]/80 p-4"
>
  <div class="flex items-center justify-between gap-2">
    <div>
      <span
        class="text-xs font-bold text-white"
        >Config do perfil (TOML)</span
      >
      <p class="text-[11px] text-slate-400 m-0 mt-0.5">
        Edite ou cole as variáveis de configuração do perfil em formato TOML.
      </p>
    </div>
    <div class="flex gap-2 shrink-0">
      <button
        type="button"
        class="px-3 py-1.5 rounded-full text-[11px] font-semibold text-slate-200 bg-[#0b0a18] hover:bg-white/10 border border-white/10 cursor-pointer transition-colors"
        onclick={onLoadExample}
      >
        Exemplo
      </button>
      <button
        type="button"
        class="px-3 py-1.5 rounded-full text-[11px] font-semibold text-slate-200 bg-[#0b0a18] hover:bg-white/10 border border-white/10 cursor-pointer transition-colors"
        onclick={onCopyJson}
      >
        Copiar
      </button>
      <button
        type="button"
        disabled={!jsonIsValid || saveDisabled}
        class="px-3.5 py-1.5 rounded-full text-[11px] font-bold text-white bg-linear-to-r from-indigo-500 via-violet-500 to-purple-600 hover:from-indigo-400 hover:via-violet-400 hover:to-purple-500 border border-violet-300/25 shadow-[0_4px_14px_rgba(124,58,237,0.4)] cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none"
        onclick={onSaveProfile}
      >
        Salvar
      </button>
    </div>
  </div>
  <CodeEditor
    value={jsonEditor}
    mode="toml"
    onchange={onJsonChange}
  />
  {#if jsonMessage}
    <p
      class="text-[11px] font-semibold {jsonMessage.includes('inválida')
        ? 'text-red-400'
        : 'text-emerald-400'}"
    >
      {jsonMessage}
    </p>
  {/if}
</div>
