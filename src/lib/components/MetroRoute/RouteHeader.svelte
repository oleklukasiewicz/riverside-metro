<script lang="ts">
  import { tick } from "svelte";
  import type { RouteHeaderData } from "./types";

  let { data }: { data: RouteHeaderData } = $props();
  let isOverflowing = $state(false);

  function tickerObserver(node: HTMLElement, _fullRouteText: string) {
    let resizeObserver: ResizeObserver;

    async function update() {
      await tick();
      const span = node.querySelector<HTMLElement>(".ticker-content span");
      if (span) {
        isOverflowing = span.getBoundingClientRect().width > node.clientWidth;
      }
    }

    update();
    resizeObserver = new ResizeObserver(update);
    resizeObserver.observe(node);
    document.fonts?.ready.then(update);

    return {
      update,
      destroy() {
        resizeObserver.disconnect();
      },
    };
  }
</script>

<div class="header">
  {#if data.mode === 1 && data.platformSide}
    <div
      class="platform-indicator plat-{data.platformSide}"
      style="background-color: {data.lineColor}; color: {data.lineTextColor};"
    >
      <div class="arrow-stream">
        {#each [1, 2, 3, 4] as arrow}
          <img src="/icon/arrow.svg" alt="Platform Arrow" class="pixel-arrow" />
        {/each}
      </div>
    </div>
  {:else}
    <div
      class="route-name"
      style="background-color: {data.lineColor}; color: {data.lineTextColor};"
    >
      <span>{data.routeName}</span>
    </div>
  {/if}

  <div class="route-info">
    {#if data.mode === 0}
      <div class="route-stats mode">
        <span class="title">-&gt; {data.terminalStation}</span>
        <div class="route-checkpoints content">
          <span class="route-label">Route:</span>
          <div
            class="ticker-wrap"
            use:tickerObserver={data.fullRouteText}
            class:should-scroll={isOverflowing}
          >
            <div class="ticker-content">
              <span>{data.fullRouteText}</span>
              {#if isOverflowing}
                <span>{data.fullRouteText}</span>
              {/if}
            </div>
          </div>
        </div>
      </div>
    {:else}
      <div class="{data.mode === 1 ? 'current' : 'next'}-station mode">
        <span class="title"
          >{data.mode === 1 ? "THIS IS:" : "NEXT STATION:"}</span
        >
        <span class="content">{data.stationName}</span>
      </div>
    {/if}
  </div>
</div>

<div class="transfers">
  {#if data.transfers.length > 0}
    <span>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 19 19"
        width="38"
        height="38"
        shape-rendering="crispEdges"
      >
        <path
          fill="currentColor"
          d="M1 6h7v7H1zM2 7h5v5H2z"
          fill-rule="evenodd"
        />
        <path fill="currentColor" d="M3 8h3v3H3z" />
        <path fill="currentColor" d="M8 9h8v1H8z" />
        <path
          fill="currentColor"
          d="M12 6h1v1h-1z M12 12h1v1h-1z M13 7h1v1h-1z M13 11h1v1h-1z M14 8h1v1h-1z M14 10h1v1h-1z M15 9h1v1h-1z"
        />
      </svg>
    </span>
    {#each data.transfers as transfer}
      {#if transfer.name}
        <div
          class="transfer-badge"
          style="background-color: {transfer.backgroundColor ||
            'var(--color-theme-D4)'}; color: {transfer.textColor ||
            'var(--color-accent-font)'};"
        >
          <span>{transfer.name}</span>
        </div>
      {/if}
    {/each}
  {/if}
</div>
