<script lang="ts">
  import { tick } from "svelte";
  import TransferLine from "./TransferLine.svelte";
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
    {#each data.transfers as transfer (transfer.name)}
      <TransferLine {transfer} showLabel={false} />
    {/each}
  {/if}
</div>
