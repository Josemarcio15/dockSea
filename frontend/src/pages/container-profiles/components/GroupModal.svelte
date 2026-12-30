<script lang="ts">
  import { untrack } from "svelte";
  import { t } from "$shared/stores/locale.svelte";
  import FormModal from "$shared/components/FormModal.svelte";

  let {
    show = $bindable(false),
    group = null,
    configs = [],
    groups = [],
    onSave,
  }: {
    show?: boolean;
    group?: { id: string; name: string } | null;
    configs: any[];
    groups: { id: string; name: string }[];
    onSave: (payload: { id?: string; name: string; memberIds: string[] }) => void;
  } = $props();

  let name = $state("");
  let selectedIds = $state<string[]>([]);

  $effect(() => {
    if (show) {
      const current = group;
      const list = configs;
      untrack(() => {
        name = current?.name || "";
        selectedIds = current
          ? list.filter((c) => c.groupId === current.id).map((c) => c.id)
          : [];
      });
    }
  });

  function toggleMember(id: string) {
    if (selectedIds.includes(id)) {
      selectedIds = selectedIds.filter((item) => item !== id);
    } else {
      selectedIds = [...selectedIds, id];
    }
  }

  function groupNameOf(groupId?: string | null): string {
    if (!groupId || groupId === group?.id) return "";
    return groups.find((g) => g.id === groupId)?.name || "";
  }

  function handleSave() {
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave({
      id: group?.id,
      name: trimmed,
      memberIds: selectedIds,
    });
    show = false;
  }
</script>

<FormModal
  bind:show
  title={group
    ? t("container_profiles.group_edit_title")
    : t("container_profiles.group_create_title")}
  buttons={[
    {
      label: t("common.save"),
      variant: "primary",
      disabled: !name.trim(),
      onclick: handleSave,
    },
  ]}
>
  <div class="flex flex-col gap-4">
    <div class="flex flex-col gap-1.5">
      <label
        for="container-group-name"
        class="text-xs font-bold text-slate-400 uppercase tracking-wider"
      >
        {t("container_profiles.group_name_label")}
      </label>
      <input
        id="container-group-name"
        type="text"
        bind:value={name}
        placeholder={t("container_profiles.group_name_placeholder")}
        class="w-full px-3.5 py-2.5 text-sm border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-900/40 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-violet-500"
      />
    </div>

    <div class="flex flex-col gap-2">
      <span class="text-xs font-bold text-slate-400 uppercase tracking-wider">
        {t("container_profiles.group_members_label")} ({selectedIds.length})
      </span>

      {#if configs.length === 0}
        <p class="text-xs text-slate-400 py-3">
          {t("container_profiles.group_members_empty")}
        </p>
      {:else}
        <div class="flex flex-col gap-1.5 max-h-64 overflow-y-auto pr-1">
          {#each configs as cfg (cfg.id)}
            {@const checked = selectedIds.includes(cfg.id)}
            {@const otherGroup = groupNameOf(cfg.groupId)}
            <button
              type="button"
              onclick={() => toggleMember(cfg.id)}
              class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border text-left cursor-pointer transition-colors {checked
                ? 'border-violet-500/60 bg-violet-500/15 text-white'
                : 'border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 text-slate-700 dark:text-slate-200 hover:border-violet-400/50'}"
            >
              <span
                class="w-5 h-5 rounded-md border flex items-center justify-center shrink-0 text-[11px] font-bold {checked
                  ? 'bg-violet-600 border-violet-400 text-white'
                  : 'border-slate-400/50 bg-transparent'}"
              >
                {#if checked}✓{/if}
              </span>
              <span class="flex flex-col min-w-0 flex-1">
                <span class="text-sm font-bold truncate">{cfg.name}</span>
                <span class="text-[11px] text-slate-400 font-mono truncate">
                  {cfg.containerName || "—"} · {cfg.image || "—"}
                </span>
              </span>
              {#if otherGroup}
                <span
                  class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 border border-amber-400/30 text-amber-300 shrink-0"
                >
                  {otherGroup}
                </span>
              {/if}
            </button>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</FormModal>
