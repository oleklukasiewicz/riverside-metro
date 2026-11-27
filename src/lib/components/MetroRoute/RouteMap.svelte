<script lang="ts">
  import type { RouteMapData } from "./types";

  let { data }: { data: RouteMapData } = $props();
</script>

<div class="route">
  <div
    class="metro-display"
    style="--line-color: {data.lineColor}; --total-stations: {data.stations.length};"
  >
    <div class="line-map">
      {#each data.stations as station, index}
        <div
          class="station-item"
          class:is-passed={station.isPassed}
          class:is-current={station.isCurrent}
          class:is-terminal={station.isTerminal}
        >
          <div class="station-name">{station.name}</div>
          <div class="node-cutout"></div>
          <div class="node"><div class="inner-dot"></div></div>
          <div class="station-time">
            {#if data.showTime && station.time && (!station.isPassed || station.isCurrent)}
              {station.time}
            {/if}
          </div>
        </div>
      {/each}

      {#if data.showDistricts}
        <div class="districts-bar">
          {#each data.districts as group}
            <div
              class="district-block"
              class:is-first={group.startIndex === 0}
              class:is-last={group.startIndex + group.count ===
                data.stations.length}
              style="--start-idx: {group.startIndex}; --span-count: {group.count};"
            >
              <span class="district-title">{group.name}</span>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</div>
