<script lang="ts">
  import type { TransferBadge } from "./types";

  let {
    transfer,
    showLabel = true,
    isBigVariant = false,
  }: {
    transfer: TransferBadge;
    showLabel?: boolean;
    isBigVariant?: boolean;
  } = $props();
</script>

<div class="transfer-line" class:big={isBigVariant}>
  <span
    class="route-icon"
    aria-hidden="true"
    style={`background-color: ${transfer.backgroundColor ?? "var(--color-theme-D4)"}; color: ${transfer.textColor ?? "var(--color-accent-font)"}`}
  >
    <div class="route-text">
      {transfer.name}
    </div>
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
    &.big {
      .route-icon {
        width: 38px;
        height: 38px;
        min-width: 38px;
        min-height: 38px;
        flex: 0 0 38px;
        font-size: 48px;
        line-height: 38px;
        .route-text {
          transform: translate(1px, -2px);
        }
      }
    }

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
      font-size: 32px;
      line-height: 32px;
      text-transform: uppercase;
      font-family: DMDSmall;
      .route-text {
        transform: translate(1px, -1px);
      }
    }

    .route-label {
      line-height: 1;
    }
  }
</style>
