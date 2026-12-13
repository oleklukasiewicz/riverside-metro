<script lang="ts">
  import type { Feature } from "../../../models/PlayerRoute";
  import { getPosition, hasTag, toBadge } from "./routeHelpers";
  import TransferLine from "./TransferLine.svelte";

  let {
    station,
    left,
    top,
  }: {
    station: Feature;
    left: number;
    top: number;
  } = $props();
  
  let baseRoute = $derived(
    station.sourceRoute ? toBadge(station.sourceRoute) : null,
  );
  let position = $derived(getPosition(station));

  let metroLines = $derived(
    [station.sourceRoute, ...(station.transfers ?? [])]
      .filter((route) => hasTag(route.tags ?? [], "metroLine"))
      .map((route) => toBadge(route)),
  );
  let otherTransfers = $derived(
    [...(station.transfers ?? []), station.sourceRoute]
      .filter((route) => !hasTag(route.tags ?? [], "metroLine"))
      .map((route) => toBadge(route)),
  );
</script>

<div class="station-preview" style={`left: ${left}px; top: ${top}px`}>
  <div class="metro-preview-header">
    <div
      class="metro-preview-header-stripe"
      style={`background-color: ${baseRoute?.backgroundColor ?? "var(--color-theme-D4)"}`}
    ></div>
    <div class="metro-preview-header-data">
      <div class="metro-preview-header-lines">
        {#each metroLines as transfer (transfer?.name)}
          <TransferLine {transfer} showLabel={false} />
        {/each}
      </div>
      <span>{station.name}</span>
    </div>
  </div>

  {#if otherTransfers.length > 0}
    <div class="preview-transfers">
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
      <div class="transfer-list">
        {#each otherTransfers as transfer (transfer?.name)}
          <TransferLine {transfer} showLabel={false} />
        {/each}
      </div>
    </div>
  {/if}
  <div class="preview-position">
    {#if position}
      <span>X {Math.round(position.x)}</span>
      <span>Z {Math.round(position.z)}</span>
    {:else}
      <span>Position not available</span>
    {/if}
  </div>
</div>

<style lang="scss">
  .station-preview {
    position: absolute;
    z-index: 25;
    width: 240px;
    max-width: calc(100% - 16px);
    max-height: 160px;
    box-sizing: border-box;
    overflow: hidden;
    border: 2px solid var(--color-theme-D6);
    background-color: var(--color-theme-D2);
    box-shadow: 0 4px 12px rgb(0 0 0 / 30%);
    color: var(--color-theme-font);
    font-family: minecraft-simple;
    font-size: 16px;
    line-height: 1.2;
    pointer-events: none;
    display: flex;
    flex-direction: column;

    .metro-preview-header {
      .metro-preview-header-stripe {
        width: 100%;
        height: 4px;
        margin-bottom: 4px;
      }
      .metro-preview-header-data {
        margin: 4px;
        font-size: 20px;
        .metro-preview-header-lines {
          gap: 4px;
          display: inline-flex;
        }
      }
    }

    .preview-transfers
    {
      margin: 0px 2px 2px;
      padding: 2px 0px 0px;
      width: calc(100% - 4px);
      border-top: 2px solid var(--color-theme-D6);
      display:inline-flex;
      span{
        margin: -2px 0px -6px;
        line-height: 14px;
        transform: translateY(-1px);
      }
      .transfer-list {
        display: flex;
        gap: 4px;
        flex-wrap: wrap;
      }
    }
    .preview-position {
      margin: 0px 4px 4px;
      border-top: 2px solid var(--color-theme-D6);
      display: flex;
      gap: 8px;
      span {
        margin: 0px 4px;
        font-family: DMDSmall;
        font-size: 32px;
        line-height: 24px;
      }
    }
  }
</style>
