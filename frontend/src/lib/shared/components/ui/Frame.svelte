<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Route } from "$shared/navigation/navigation.types";
  import { themeStore } from "$shared/theme/theme.svelte";

  interface Props {
    route: Route;
    themeKey: string;
    bg: string; // Cor obrigatória — sem fallback silencioso
    border?: string;
    text?: string;
    as?: "div" | "section" | "aside" | "main" | "header" | "footer" | "nav";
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
    as = "div",
    class: customClass = "",
    style: customStyle = "",
    children,
  }: Props = $props();

  let resolved = $derived(themeStore.resolveThemeKey(themeKey, route));
  let surfaceStyle = $derived(themeStore.getSurfaceStyle(resolved.route, resolved.itemKey));

  let activeBg = $derived(surfaceStyle?.bg || bg);
  let activeBorder = $derived(surfaceStyle?.border || border);
  let activeText = $derived(surfaceStyle?.text || text);

  $effect(() => {
    themeStore.registerSurface(resolved.route, resolved.itemKey, {
      bg,
      border,
      text,
    });
  });

  let inlineStyle = $derived.by(() => {
    const parts = [`background-color: ${activeBg}`];
    if (activeBorder) parts.push(`border-color: ${activeBorder}`);
    if (activeText) parts.push(`color: ${activeText}`);
    if (customStyle) parts.push(customStyle);
    return parts.join("; ");
  });
</script>

<svelte:element
  this={as}
  class={customClass}
  style={inlineStyle}
  data-theme-key={themeKey}
  data-theme-route={resolved.route}
>
  {#if children}
    {@render children()}
  {/if}
</svelte:element>
