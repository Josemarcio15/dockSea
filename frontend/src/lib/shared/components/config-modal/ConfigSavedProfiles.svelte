<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import { Button, TrashButtonIcon } from "$shared/components/buttons";

  let {
    savedConfigs = [],
    onSelectProfile,
    onCreateNew,
    onDeleteProfile,
  }: {
    savedConfigs: any[];
    onSelectProfile: (cfg: any) => void;
    onCreateNew: () => void;
    onDeleteProfile: (id: string) => void;
  } = $props();
</script>

{#if savedConfigs.length > 0}
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between gap-2">
      <span
        class="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider"
      >
        {t("images.config_saved_profiles")}
      </span>
      <Button size="xs" onclick={onCreateNew}>
        + Novo perfil
      </Button>
    </div>
    <div
      class="flex flex-col gap-2 max-h-[calc(92vh-180px)] overflow-y-auto pr-1"
    >
      {#each savedConfigs as cfg (cfg.id)}
        <div
          class="flex flex-col gap-2 p-3 rounded-xl bg-black/25 border border-white/10 shadow-sm text-xs"
        >
          <div
            class="text-slate-600 dark:text-slate-350 flex flex-col min-w-0 gap-0.5"
          >
            <div>
              <span class="font-bold text-slate-700 dark:text-slate-300"
                >{t("images.config_profile_name")}</span
              >
              <span class="font-semibold text-violet-600 dark:text-violet-400 break-words"
                >{cfg.name}</span
              >
            </div>
          </div>
          <div class="flex items-center justify-end gap-2">
            <Button
              size="xs"
              onclick={() => onSelectProfile(cfg)}
            >
              {t("images.config_load")}
            </Button>
            <TrashButtonIcon
              size="xs"
              onclick={() => onDeleteProfile(cfg.id)}
            />
          </div>
        </div>
      {/each}
    </div>
  </div>
{:else}
  <div
    class="flex flex-col gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3"
  >
    <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400"
      >Perfis salvos</span
    >
    <Button size="xs" onclick={onCreateNew}>
      + Novo perfil
    </Button>
  </div>
{/if}
