<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import { Button } from "$shared/components/buttons";

  let {
    show = $bindable(false),
    onConfirm = () => {},
  }: {
    show: boolean;
    onConfirm: () => void;
  } = $props();
</script>

{#if show}
  <div
    class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-60"
  >
    <div
      style="background-color: var(--ds-surface-bg, #1b2330); border-color: var(--ds-surface-border, #3f3f46); color: var(--ds-text-primary, #f8fafc);"
      class="border rounded-2xl p-6 shadow-2xl max-w-sm w-full mx-4"
    >
      <h3 style="color: var(--ds-text-primary, #f8fafc);" class="text-sm font-bold mb-2">
        {t("images.config_confirm_persistence")}
      </h3>
      <p class="text-xs text-red-600 dark:text-red-400 font-semibold mb-6">
        {t("images.config_persistence_warning")}
      </p>
      <div class="flex gap-3 justify-end">
        <Button
          size="sm"
          onclick={() => (show = false)}
        >
          {t("images.config_no")}
        </Button>
        <Button size="sm" onclick={onConfirm}>
          {t("images.config_yes")}
        </Button>
      </div>
    </div>
  </div>
{/if}
