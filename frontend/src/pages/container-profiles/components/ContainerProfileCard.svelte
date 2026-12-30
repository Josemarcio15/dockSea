<script lang="ts">
  import { t } from "$shared/stores/locale.svelte";
  import { Button, EditButtonIcon, TrashButtonIcon } from "$shared/components/buttons";

  let {
    profile,
    imageReady = null,
    remoteStatus = null,
    onLaunch,
    onEdit,
    onDelete,
  }: {
    profile: any;
    imageReady?: boolean | null;
    remoteStatus?: "found" | "not_found" | "unknown" | null;
    onLaunch: () => void;
    onEdit: () => void;
    onDelete: () => void;
  } = $props();
</script>

<div
  class="relative rounded-[22px] ds-card border border-[var(--ds-card-border)] backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.45)] hover:border-violet-500/40 transition-all duration-300 flex flex-col justify-between p-5 gap-4 text-slate-100 overflow-hidden w-full"
>
  <div class="space-y-3">
    <h3 class="font-extrabold text-white text-lg tracking-tight break-words">
      {profile.name}
    </h3>

    <div class="flex flex-col gap-0.5">
      <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
        {t("images.config_container_name")}
      </span>
      <span class="text-sm font-semibold text-slate-100 break-all">
        {profile.containerName || "—"}
      </span>
    </div>

    <div class="flex flex-col gap-1">
      <span class="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
        {t("container_profiles.image_label")}
      </span>
      <span class="text-xs font-mono text-violet-300 break-all">
        {profile.image || "—"}
      </span>
      {#if imageReady !== null && profile.image}
        <span
          class="inline-flex items-center gap-1.5 self-start px-2 py-0.5 rounded-full text-[10px] font-semibold border {imageReady
            ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
            : remoteStatus === 'not_found'
              ? 'bg-red-500/15 border-red-400/40 text-red-300'
              : 'bg-amber-500/15 border-amber-400/30 text-amber-300'}"
        >
          {imageReady
            ? t("container_profiles.image_ready")
            : remoteStatus === "not_found"
              ? t("container_profiles.image_not_found_badge")
              : t("container_profiles.image_missing")}
        </span>
      {/if}
    </div>
  </div>

  <div class="flex items-center justify-end gap-2 pt-3 border-t border-white/[0.08]">
    <Button route="container-profiles" labelKey="container_profiles.create_btn" size="sm" class="mr-auto" onclick={onLaunch} />
    <EditButtonIcon size="sm" title={t("common.edit")} onclick={onEdit} />
    <TrashButtonIcon size="sm" onclick={onDelete} />
  </div>
</div>
