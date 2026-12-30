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
  as="nav"
  {route}
  {themeKey}
  {bg}
  {border}
  {text}
  class="flex flex-col gap-1 {customClass}"
  style={customStyle}
>
  {#if children}
    {@render children()}
  {/if}
</Frame>
