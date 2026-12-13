<script lang="ts">
  import Button from "$lib/components/Button/Button.svelte";
  import TextBox from "$lib/components/TextBox/TextBox.svelte";

  let {
    targetUsername = $bindable(""),
    trackedUsername,
    status,
    isCheckingTracking,
    isSchematicView = $bindable(false),
    isPipActive,
    isAnnouncementsMuted,
    onTrack,
    onTogglePictureInPicture,
    onToggleAnnouncementsMuted,
  }: {
    targetUsername?: string;
    trackedUsername: string;
    status: string;
    isCheckingTracking: boolean;
    isSchematicView?: boolean;
    isPipActive: boolean;
    isAnnouncementsMuted: boolean;
    onTrack: (username: string) => void;
    onTogglePictureInPicture: () => void;
    onToggleAnnouncementsMuted: () => void;
  } = $props();

  let isControlsOpen = $state(false);

  function toggleControls() {
    isControlsOpen = !isControlsOpen;
  }
</script>

<div
  class="floating-controls"
  class:tracking-active={Boolean(trackedUsername) &&
    targetUsername === trackedUsername}
>
  {#if isControlsOpen}
    <div id="metro-settings" class="settings-menu">
      <section class="settings-section" aria-labelledby="view-settings">
        <h2 id="view-settings" class="settings-heading">View</h2>
        <Button
          size="small"
          type="primary"
          onclick={() => (isSchematicView = !isSchematicView)}
        >
          {isSchematicView ? "Line view" : "Full metro view"}
        </Button>
        <Button
          size="small"
          type="secondary"
          onclick={onTogglePictureInPicture}
        >
          {isPipActive ? "Close PiP" : "Picture-in-picture"}
        </Button>
      </section>
      <section class="settings-section" aria-labelledby="audio-settings">
        <h2 id="audio-settings" class="settings-heading">Audio</h2>
        <Button
          size="small"
          type="secondary"
          ariaPressed={isAnnouncementsMuted}
          onclick={onToggleAnnouncementsMuted}
        >
          {isAnnouncementsMuted
            ? "Unmute announcements"
            : "Mute announcements"}
        </Button>
      </section>
      <section class="settings-section" aria-labelledby="status-settings">
        <h2 id="status-settings" class="settings-heading">Status</h2>
        <div class="status-controls">
          {#if trackedUsername}
            <div
              class="status-row"
              role="status"
              title={`Tracking ${trackedUsername}`}
            >
              <span class="connection-dot is-connected"></span>
              <span class="status-label">Tracking</span>
              <span class="status-value">{trackedUsername}</span>
            </div>
          {/if}
          <div class="status-row" role="status">
            <span
              class="connection-dot"
              class:is-connected={status === "Connected"}
            ></span>
            <span class="status-label">Connection</span>
            <span class="status-value">{status}</span>
          </div>
        </div>
      </section>
    </div>
  {/if}
  <div class="primary-controls">
    <div class="username-input">
      <TextBox
        bind:value={targetUsername}
        placeholder="Username"
        oninput={() => (targetUsername = targetUsername.trim())}
      />
    </div>
    <Button
      size="small"
      onclick={() => onTrack(targetUsername)}
      disabled={!targetUsername.trim() || isCheckingTracking}
    >
      {isCheckingTracking ? "Checking..." : "Track"}
    </Button>
    <Button
      size="small"
      type="secondary"
      ariaExpanded={isControlsOpen}
      ariaControls="metro-settings"
      onclick={toggleControls}
    >
      Settings
    </Button>
  </div>
</div>

<style lang="scss">
  .floating-controls {
    position: fixed;
    right: 16px;
    bottom: 16px;
    z-index: 20;
  }

  .primary-controls,
  .settings-menu {
    border: 2px solid var(--color-theme-D6);
    background: var(--color-theme-D1);
  }

  .primary-controls {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px;
  }

  .floating-controls.tracking-active .primary-controls,
  .floating-controls.tracking-active .settings-menu {
    background: color-mix(
      in srgb,
      var(--color-accent) 33%,
      var(--color-theme-D1)
    );
  }

  .settings-menu {
    position: absolute;
    right: 0;
    bottom: calc(100% + 8px);
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
    min-width: 190px;
    padding: 8px;
  }

  .settings-menu :global(.button) {
    justify-content: center;
  }

  .settings-section {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .settings-section + .settings-section {
    padding-top: 10px;
    border-top: 1px solid var(--color-theme-D6);
  }

  .settings-heading {
    margin: 0;
    color: var(--color-theme-font);
    font-family: DMDSmall;
    font-size: 24px;
    font-weight: normal;
    line-height: 12px;
    text-transform: uppercase;
  }

  .username-input {
    width: 170px;
  }

  .username-input :global(.text-box),
  .username-input :global(.text-box input) {
    width: 100%;
    min-width: 0;
  }

  .username-input :global(.text-box input) {
    height: 28px;
    padding: 4px 8px;
    font-size: 0.9rem;
  }

  .status-controls {
    display: flex;
    flex-direction: column;
  }

  .status-row {
    display: grid;
    grid-template-columns: 8px auto minmax(0, 1fr);
    align-items: center;
    gap: 8px;
    min-height: 24px;
    font-family: DMDSmall;
    font-size: 24px;
    line-height: 10px;
    font-weight: normal;
  }

  .status-label {
    opacity: 0.75;
  }

  .status-value {
    overflow: hidden;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .connection-dot {
    width: 8px;
    height: 8px;
    flex: 0 0 8px;
    transform: translateY(1px);
    background: var(--color-error);
  }

  .connection-dot.is-connected {
    background: var(--color-accent);
  }

  @media (max-width: 520px) {
    .floating-controls {
      right: 8px;
      bottom: 8px;
      left: 8px;
    }

    .primary-controls {
      width: 100%;
      box-sizing: border-box;
    }

    .username-input {
      flex: 1;
      min-width: 0;
    }

    .settings-menu {
      right: 0;
      left: 0;
      min-width: 0;
    }
  }
</style>
