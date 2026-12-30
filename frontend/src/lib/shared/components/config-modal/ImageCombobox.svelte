<script lang="ts">
  let {
    value = $bindable(""),
    options = [],
    placeholder = "alpine:3.20",
    onModified = () => {},
  }: {
    value: string;
    options?: string[];
    placeholder?: string;
    onModified?: () => void;
  } = $props();

  // Paleta estática (classes completas para o Tailwind enxergar)
  const palette = [
    { icon: "bg-violet-500/20 text-violet-300 border-violet-400/30", tag: "bg-violet-500/15 text-violet-300" },
    { icon: "bg-sky-500/20 text-sky-300 border-sky-400/30", tag: "bg-sky-500/15 text-sky-300" },
    { icon: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30", tag: "bg-emerald-500/15 text-emerald-300" },
    { icon: "bg-amber-500/20 text-amber-300 border-amber-400/30", tag: "bg-amber-500/15 text-amber-300" },
    { icon: "bg-rose-500/20 text-rose-300 border-rose-400/30", tag: "bg-rose-500/15 text-rose-300" },
    { icon: "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-400/30", tag: "bg-fuchsia-500/15 text-fuchsia-300" },
    { icon: "bg-cyan-500/20 text-cyan-300 border-cyan-400/30", tag: "bg-cyan-500/15 text-cyan-300" },
    { icon: "bg-orange-500/20 text-orange-300 border-orange-400/30", tag: "bg-orange-500/15 text-orange-300" },
  ];

  function split(full: string): { repo: string; tag: string } {
    const slash = full.lastIndexOf("/");
    const colon = full.lastIndexOf(":");
    if (colon > slash) return { repo: full.slice(0, colon), tag: full.slice(colon + 1) };
    return { repo: full, tag: "" };
  }

  function colorFor(repo: string) {
    let h = 0;
    for (const ch of repo) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return palette[h % palette.length];
  }

  function initial(repo: string): string {
    const name = repo.split("/").pop() || repo;
    return (name[0] || "?").toUpperCase();
  }

  let open = $state(false);
  let highlighted = $state(0);
  let root: HTMLDivElement | null = $state(null);

  const query = $derived(value.trim().toLowerCase());
  const filtered = $derived(
    options.filter((o) => !query || o.toLowerCase().includes(query)),
  );
  const isExact = $derived(options.some((o) => o === value.trim()));
  const canUseTyped = $derived(!!value.trim() && !isExact);

  function select(v: string) {
    value = v;
    open = false;
    onModified();
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      open = true;
      highlighted = Math.min(highlighted + 1, filtered.length - 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      highlighted = Math.max(highlighted - 1, 0);
    } else if (e.key === "Enter" && open && filtered[highlighted]) {
      e.preventDefault();
      select(filtered[highlighted]);
    } else if (e.key === "Escape") {
      open = false;
    }
  }

  $effect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (root && !root.contains(e.target as Node)) open = false;
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  });
</script>

<div class="relative" bind:this={root}>
  <div class="relative">
    <input
      id="config-image"
      type="text"
      autocomplete="off"
      class="w-full pl-3.5 pr-9 py-2.5 text-xs border border-indigo-400/15 rounded-xl bg-[#0b0a18]/90 text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:ring-1 focus:ring-violet-500/30 focus:outline-none transition-colors"
      {placeholder}
      bind:value
      onfocus={() => (open = true)}
      oninput={() => {
        open = true;
        highlighted = 0;
        onModified();
      }}
      onkeydown={onKeydown}
    />
    <button
      type="button"
      tabindex="-1"
      aria-label="Abrir lista de imagens"
      class="absolute inset-y-0 right-0 px-3 text-slate-400 hover:text-violet-300 cursor-pointer bg-transparent border-none"
      onclick={() => (open = !open)}
    >
      <svg
        class="w-3.5 h-3.5 transition-transform {open ? 'rotate-180' : ''}"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      >
        <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
      </svg>
    </button>
  </div>

  {#if open}
    <div
      class="absolute z-50 mt-1.5 w-full max-h-64 overflow-y-auto rounded-xl border border-violet-500/30 bg-[#0b101d] shadow-2xl shadow-black/60 p-1.5 flex flex-col gap-1"
    >
      {#each filtered as opt, i (opt)}
        {@const p = split(opt)}
        {@const c = colorFor(p.repo)}
        <button
          type="button"
          class="flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-left cursor-pointer border-none transition-colors {i ===
          highlighted
            ? 'bg-violet-500/20'
            : 'bg-transparent hover:bg-white/5'} {opt === value.trim() ? 'ring-1 ring-violet-400/50' : ''}"
          onmouseenter={() => (highlighted = i)}
          onmousedown={(e) => {
            e.preventDefault();
            select(opt);
          }}
        >
          <span
            class="w-7 h-7 rounded-lg border flex items-center justify-center text-xs font-bold shrink-0 {c.icon}"
          >
            {initial(p.repo)}
          </span>
          <span class="flex-1 min-w-0 text-xs font-mono font-semibold text-slate-100 truncate">
            {p.repo}
          </span>
          {#if p.tag}
            <span class="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold shrink-0 {c.tag}">
              {p.tag}
            </span>
          {/if}
        </button>
      {/each}

      {#if canUseTyped}
        <button
          type="button"
          class="flex items-center gap-2.5 w-full px-2.5 py-2 rounded-lg text-left cursor-pointer border border-dashed border-emerald-400/30 bg-emerald-500/10 hover:bg-emerald-500/20 transition-colors"
          onmousedown={(e) => {
            e.preventDefault();
            select(value.trim());
          }}
        >
          <span
            class="w-7 h-7 rounded-lg flex items-center justify-center text-sm shrink-0 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
          >
            ↓
          </span>
          <span class="flex-1 min-w-0 text-xs text-emerald-200 truncate">
            Usar <span class="font-mono font-semibold">{value.trim()}</span> (baixa ao criar)
          </span>
        </button>
      {/if}

      {#if filtered.length === 0 && !canUseTyped}
        <div class="px-3 py-3 text-xs text-slate-400 text-center">
          Nenhuma imagem encontrada. Digite o nome para usar uma nova.
        </div>
      {/if}
    </div>
  {/if}
</div>
