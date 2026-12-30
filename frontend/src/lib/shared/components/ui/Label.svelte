<script lang="ts">
  import type { Route } from "$shared/navigation/navigation.types";
  import { t } from "$shared/stores/locale.svelte";

  interface Props {
    route: Route;
    labelKey: string; // Obrigatório — ligado ao t(labelKey)
    as?: "span" | "p" | "label" | "h1" | "h2" | "h3" | "h4";
    for?: string;
    class?: string;
    style?: string;
  }

  let {
    route,
    labelKey,
    as = "span",
    for: htmlFor,
    class: customClass = "",
    style: customStyle = "",
  }: Props = $props();
</script>

<svelte:element
  this={as}
  for={as === "label" ? htmlFor : undefined}
  class={customClass}
  style={customStyle}
  data-theme-route={route}
  data-locale-key={labelKey}
>
  {t(labelKey)}
</svelte:element>
