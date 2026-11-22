<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import type { Snippet } from "svelte";
  import { Button } from "$shared/components/buttons";

  export interface ModalButton {
    label: string;
    variant?: "primary" | "secondary" | "danger" | "success" | "warning";
    themeKey?: string;
    onclick: () => void | Promise<void>;
    disabled?: boolean;
    type?: "button" | "submit";
  }

  function portal(node: HTMLElement) {
    document.body.appendChild(node);
    return {
      destroy() {
        if (node.parentNode) {
          node.parentNode.removeChild(node);
        }
      },
    };
  }

  let {
    show = $bindable(false),
    title = "",
    cancelLabel = "",
    buttons = [],
    maxWidthClass = "w-125 max-w-full max-h-[90vh]",
    children,
  }: {
    show: boolean;
    title: string;
    cancelLabel?: string;
    buttons?: ModalButton[];
    maxWidthClass?: string;
    children: Snippet;
  } = $props();
</script>

{#if show}
  <div
    use:portal
    class="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
  >
    <div
      style="background-color: var(--ds-surface-bg, #0b0f19); border-color: var(--ds-surface-border, rgba(255, 255, 255, 0.08)); color: var(--ds-text-primary, #f8fafc);"
      class="border rounded-2xl {maxWidthClass} flex flex-col p-6 shadow-2xl animate-scaleIn"
    >
      <!-- Header -->
      <div
        style="border-color: var(--ds-surface-border, rgba(255, 255, 255, 0.08));"
        class="flex justify-between items-center pb-4 border-b shrink-0"
      >
        <h2 style="color: var(--ds-text-primary, #f8fafc);" class="text-lg font-bold">
          {title}
        </h2>
        <button
          type="button"
          class="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xl cursor-pointer bg-transparent border-none"
          onclick={() => (show = false)}
        >
          ✕
        </button>
      </div>

      <!-- Body -->
      <div
        class="py-4 overflow-y-auto flex-1 flex flex-col min-h-0 space-y-4 pr-1"
      >
        {@render children()}
      </div>

      <!-- Footer -->
      <div
        style="border-color: var(--ds-surface-border, rgba(255, 255, 255, 0.08));"
        class="flex gap-3 justify-end pt-4 border-t shrink-0"
      >
        <!-- Cancel/Close Button -->
        <Button onclick={() => (show = false)}>
          {cancelLabel || t("common.cancel")}
        </Button>

        {#each buttons as btn}
          <Button
            type={btn.type || "button"}
            themeKey={btn.themeKey}
            disabled={btn.disabled}
            onclick={btn.onclick}
          >
            {btn.label}
          </Button>
        {/each}
      </div>
    </div>
  </div>
{/if}
