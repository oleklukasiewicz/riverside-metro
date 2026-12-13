<script lang="ts">
  import type { TransferBadge } from "./types";

  let {
    transfer,
    showLabel = true,
  }: {
    transfer: TransferBadge;
    showLabel?: boolean;
  } = $props();
</script>

<div class="transfer-line">
  <span
    class="route-icon"
    aria-hidden="true"
    style={`background-color: ${transfer.backgroundColor ?? "var(--color-theme-D4)"}; color: ${transfer.textColor ?? "var(--color-accent-font)"}`}
  >
    {transfer.name}
  </span>
  {#if showLabel}
    <span class="route-label">{transfer.label ?? transfer.name}</span>
  {/if}
</div>

<style lang="scss">
  .transfer-line {
    display: inline-flex;
    flex: 0 0 auto;
    align-items: center;
    gap: 4px;
    white-space: nowrap;

    .route-icon {
      display: inline-flex;
      width: 28px;
      height: 28px;
      min-width: 28px;
      min-height: 28px;
      flex: 0 0 28px;
      aspect-ratio: 1;
      box-sizing: border-box;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      border-radius: 0;
      font-size: 16px;
      line-height: 1;
      text-transform: uppercase;
    }

    .route-label {
      line-height: 1;
    }
  }
</style>
