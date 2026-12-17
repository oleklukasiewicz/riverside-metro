<script lang="ts">
  import type { Feature } from "../../../models/PlayerRoute";
  import Button from "../Button/Button.svelte";
  import {
    getPosition,
    getTagName,
    getTagValues,
    getTransfers,
    hasTag,
    toBadge,
  } from "./routeHelpers";
  import TransferLine from "./TransferLine.svelte";

  let { station }: { station: Feature } = $props();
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

  let districts = $derived([
    ...new Set(
      (station.tags ?? [])
        .filter((tag) => getTagName(tag) === "d")
        .flatMap(getTagValues),
    ),
  ]);

  function requestClose(event: MouseEvent) {
    event.currentTarget?.dispatchEvent(
      new CustomEvent("stationdetailsclose", { bubbles: true }),
    );
  }
</script>

<aside class="station-details" aria-label="Station details">
  <div class="station-details-header">
    <div
      class="station-details-header-action-stripe"
      style={`background-color: color-mix(in srgb, ${baseRoute?.backgroundColor ?? "var(--color-theme-D4)"} 20%, transparent)`}
    >
      <Button
        type="quaternary"
        onclick={requestClose}
        style="aspect-ratio: 1/1; padding: 0px; margin: 0px; width: 32px; height: 32px;"
      >
        &times;
      </Button>
    </div>
    <div
      class="station-details-header-stripe"
      style={`background-color: ${baseRoute?.backgroundColor ?? "var(--color-theme-D4)"}`}
    ></div>
    <div class="station-details-header-data">
      <div class="station-details-header-data-lines">
        {#each metroLines as transfer (transfer?.name)}
          <TransferLine {transfer} showLabel={false} isBigVariant={true} />
        {/each}
      </div>
      <span>{station.name}</span>
    </div>
  </div>
  <div class="station-details-data">
    <div>
      <div class="station-details-metro-lines">
        <span>metro lines</span>
        <div>
          {#each metroLines as transfer (transfer?.name)}
            <TransferLine {transfer} />
          {/each}
        </div>
      </div>
      {#if otherTransfers.length > 0}
        <div class="station-details-other-transfers">
          <span>transfers</span>
          <div>
            {#each otherTransfers as transfer (transfer?.name)}
              <TransferLine {transfer} />
            {/each}
          </div>
        </div>
      {/if}
    </div>
    <div>
      <div class="station-details-position">
        <span>location</span>
        <div>
          {#if position}
            <span>X {Math.round(position.x)}</span>
            <span>Z {Math.round(position.z)}</span>
          {:else}
            <span>Position not available</span>
          {/if}
        </div>
      </div>
      {#if districts.length > 0}
        <div class="station-details-districts">
          <span>districts</span>
          <div>
            {#each districts as district (district)}
              <span>{district}</span>
            {/each}
          </div>
        </div>
      {/if}
    </div>
  </div>
</aside>

<style lang="scss">
  .station-details {
    flex: 0 0 clamp(300px, 40%, 500px);
    box-sizing: border-box;
    overflow-y: auto;
    border-left: 2px solid var(--color-theme-D6);
    background-color: var(--color-theme-D2);
    font-family: minecraft-simple;
    font-size: 20px;

    .station-details-header {
      border-bottom: 2px solid var(--color-theme-D6);
      background-color: var(--color-theme);
      .station-details-header-action-stripe {
        display: flex;
        justify-content: flex-end;
        align-items: center;
        width: 100%;
        padding: 8px 8px;
        box-sizing: border-box;
      }
      .station-details-header-stripe {
        height: 4px;
        margin-bottom: 4px;
        width: 100%;
      }
      .station-details-header-data {
        margin: 16px 8px;
        font-size: 30px;
        text-align: center;
        .station-details-header-data-lines {
          gap: 8px;
          display: inline-flex;
        }
      }
    }
    .station-details-data {
      > div {
        display: flex;
        flex-direction: row;
        > div {
          flex: 1 1 50%;
        }
      }
    }
    .station-details-metro-lines,
    .station-details-other-transfers,
    .station-details-districts,
    .station-details-position {
      padding: 8px 8px 8px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 20px;
      background-color: var(--color-theme-D2);
      > div {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      > span {
        color: var(--color-theme-D6);
        font-size: 32px;
        font-family: DMDSmall;
      }
    }
  }

  @media (max-width: 600px) {
    .station-details {
      position: absolute;
      z-index: 1;
      top: 0;
      right: 0;
      bottom: 0;
      width: min(88%, 420px);
      border-left: 2px solid var(--color-theme-D6);
      box-shadow: -8px 0 20px rgb(0 0 0 / 25%);
    }
  }
</style>
