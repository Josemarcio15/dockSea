<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Route } from "$shared/navigation/navigation.types";
  import Frame from "./Frame.svelte";

  interface Props {
    route: Route;
    themeKey: string;
    bg: string; // Obrigatório
    border?: string;
    text?: string;
    class?: string;
    style?: string;
    children?: Snippet;
  }

  let {
    route,
    themeKey,
    bg,
    border,
    text,
    class: customClass = "",
    style: customStyle = "",
    children,
  }: Props = $props();
</script>

<Frame
  {route}
  {themeKey}
  {bg}
  {border}
  {text}
  class="rounded-2xl border p-4 shadow-sm {customClass}"
  style={customStyle}
>
  {#if children}
    {@render children()}
  {/if}
</Frame>
