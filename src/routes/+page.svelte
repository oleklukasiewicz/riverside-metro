<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import * as signalR from "@microsoft/signalr";
  import MetroRoute from "$lib/components/MetroRoute/MetroRoute.svelte";
  import type {
    PlayerRoute,
    Feature,
    Tag,
    Position,
    PlayerPosition,
    Route,
  } from "../models/PlayerRoute";
  import TextBox from "$lib/components/TextBox/TextBox.svelte";
  import Button from "$lib/components/Button/Button.svelte";
  import type { MetroRouteData } from "$lib/components/MetroRoute/types";

  type HelloResponse =
    | boolean
    | {
        isTracked?: boolean;
        tracked?: boolean;
      }
    | null;
  type AudioQueueItem = { filename: string } | { delayMs: number };

  let connection: signalR.HubConnection | null = null;
  let status = $state("Disconnected");
  let targetUsername = $state("");
  let trackedUsername = $state("");
  let networkRoutes = $state<Route[]>([]);
  let isSchematicView = $state(true);
  let trackingMessage = $state("");
  let isCheckingTracking = $state(false);

  let metroContainer = $state<HTMLElement | null>(null);
  let pipWindow = $state<Window | null>(null);
  let isPipActive = $state(false);
  let audioQueue: AudioQueueItem[] = [];
  let isPlayingAudio = false;
  let announcedStationId: string | null = null;
  let announcedNextStationId: string | null = null;
  const audioBasePath = "/audio/";

  let gpsAapi = "/api/routeHub";

  let routeData = $state<MetroRouteData>({
    routeName: "",
    stations: [],
    currentFeatureId: null as string | null,
    headingToId: null as string | null,
    headingToStation: null as Feature | null,
    lastLeftFeatureId: null as string | null,
    playerPosition: null as Position | null,
    speed: 8,
    lineColor: "#666666",
    lineTextColor: "#ffffff",
  });

  function getTagName(tag: Tag | string): string {
    const name = typeof tag === "string" ? tag : (tag.name ?? "");
    const separator = name.indexOf(":");
    return separator < 0 ? name : name.slice(0, separator);
  }

  function getTagValues(tag: Tag | string): string[] {
    if (typeof tag !== "string" && Array.isArray(tag.values)) {
      return tag.values;
    }

    const value = typeof tag === "string" ? tag : (tag.name ?? "");
    const separator = value.indexOf(":");
    return separator < 0
      ? []
      : value
          .slice(separator + 1)
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
  }

  function getTagValue(tags: Tag[], name: string): string | undefined {
    const tag = tags.find((candidate) => getTagName(candidate) === name);
    return tag ? getTagValues(tag)[0] : undefined;
  }

  function extractLineColor(tags: Tag[]): string {
    return getTagValue(tags, "backgroundColor") || "#666666";
  }

  function extractLineTextColor(tags: Tag[]): string {
    return getTagValue(tags, "textColor") || "#ffffff";
  }

  function getTaggedAudioFiles(
    station: Feature | null,
    prefix: string,
  ): string[] {
    return (station?.tags ?? [])
      .filter((tag) => getTagName(tag) === prefix)
      .flatMap(getTagValues);
  }

  function playAudioFile(filename: string): Promise<void> {
    return new Promise((resolve) => {
      const audio = new Audio(
        `${audioBasePath}${filename.replace(/\\/g, "/")}`,
      );
      audio.onended = audio.onerror = () => resolve();
      audio.play().catch(() => resolve());
    });
  }

  async function processAudioQueue() {
    if (isPlayingAudio) return;

    isPlayingAudio = true;
    try {
      while (audioQueue.length > 0) {
        const item = audioQueue.shift();
        if (!item) continue;

        await ("delayMs" in item
          ? new Promise((resolve) => setTimeout(resolve, item.delayMs))
          : playAudioFile(item.filename));
      }
    } finally {
      isPlayingAudio = false;
    }
  }

  function isTerminusStation(station: Feature | null): boolean {
    if (!station || routeData.stations.length < 2) return false;

    const firstStation = routeData.stations[0];
    const lastStation = routeData.stations.at(-1);
    return station.id === firstStation?.id || station.id === lastStation?.id;
  }

  function enqueueAudio(...items: AudioQueueItem[]) {
    audioQueue.push(...items);
    void processAudioQueue();
  }

  function playStationAudio(station: Feature | null) {
    const files = getTaggedAudioFiles(station, "s");
    const isTerminus = isTerminusStation(station);
    if (files.length === 0 && !isTerminus) return;

    enqueueAudio(
      ...files.map((filename) => ({ filename })),
      ...(isTerminus
        ? [{ delayMs: 200 }, { filename: "terminus.wav" }]
        : []),
    );
  }

  function playNextStationAudio(station: Feature | null) {
    if (!station) return;

    const files = getTaggedAudioFiles(station, "cs");
    enqueueAudio(
      { filename: "next_station.wav" },
      ...files.map((filename) => ({ filename })),
    );
  }

  function updateRouteState(envelope: any): PlayerRoute | null {
    const data: PlayerRoute = envelope?.playerRoute ?? envelope;
    if (!data?.route) return null;

    routeData.stations = data.route.checkpoints || [];
    routeData.routeName = data.route.name || "M1";
    routeData.lineColor = extractLineColor(data.route.tags || []);
    routeData.lineTextColor = extractLineTextColor(data.route.tags || []);
    routeData.currentFeatureId = getValidFeatureId(data.currentFeature?.id);
    routeData.headingToStation =
      envelope?.nextStation ?? data.headingTo ?? null;
    routeData.headingToId = getValidFeatureId(
      routeData.headingToStation?.id ??
        data.headingTo?.id ??
        envelope?.nextStation?.id,
    );
    routeData.lastLeftFeatureId = getValidFeatureId(data.lastLeftFeatureId);
    updatePlayerPosition(data.position);

    return data;
  }

  function getValidFeatureId(id: string | null | undefined): string | null {
    return id && id !== "00000000-0000-0000-0000-000000000000" ? id : null;
  }

  function getActualPosition(
    position: PlayerPosition | Position | null | undefined,
  ): Position | null {
    if (!position) return null;
    return "x" in position ? position : (position.actualPosition ?? null);
  }

  function updatePlayerPosition(
    position: PlayerPosition | Position | null | undefined,
  ) {
    const actualPosition = getActualPosition(position);
    routeData.playerPosition = actualPosition;

    if (
      typeof actualPosition?.speed === "number" &&
      Number.isFinite(actualPosition.speed)
    ) {
      routeData.speed = actualPosition.speed;
    }
  }

  function resetRouteState() {
    routeData.routeName = "";
    routeData.stations = [];
    routeData.currentFeatureId = null;
    routeData.headingToId = null;
    routeData.headingToStation = null;
    routeData.lastLeftFeatureId = null;
    announcedStationId = null;
    announcedNextStationId = null;
  }

  function getPayload<T>(rawPayload: any): T {
    const normalized = normalizePayload(rawPayload);
    return normalized?.playerRoute ?? normalized;
  }

  function normalizePayload(value: any): any {
    if (Array.isArray(value)) return value.map(normalizePayload);
    if (value === null || typeof value !== "object") return value;

    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key ? key[0].toLowerCase() + key.slice(1) : key,
        normalizePayload(child),
      ]),
    );
  }

  function handleStationUpdate(
    rawPayload: any,
    type: "current" | "next",
  ) {
    const envelope = normalizePayload(rawPayload);
    const route = updateRouteState(envelope);
    if (!route) return;

    const station =
      type === "current"
        ? route.currentFeature
        : (envelope?.nextStation ?? route.headingTo);
    const stationId = getValidFeatureId(station?.id);
    const announcedId =
      type === "current" ? announcedStationId : announcedNextStationId;

    if (!stationId || stationId === announcedId) return;

    if (type === "current") {
      announcedStationId = stationId;
      playStationAudio(station);
    } else {
      announcedNextStationId = stationId;
      playNextStationAudio(station);
    }
  }

  function registerConnectionHandlers() {
    if (!connection) return;

    connection.on("OnStation", (payload) =>
      handleStationUpdate(payload, "current"),
    );
    connection.on("OnNextStation", (payload) =>
      handleStationUpdate(payload, "next"),
    );

    connection.on("OnRouteLeave", (rawPayload) => {
      const route = getPayload<PlayerRoute>(rawPayload);
      if (routeData.routeName === route?.route?.name) resetRouteState();
    });

    connection.on("OnPositionUpdate", (rawPayload) => {
      const normalized = normalizePayload(rawPayload);
      const data: PlayerPosition | Position =
        normalized?.playerPosition ?? normalized;
      updatePlayerPosition(data);
    });
  }

  function createConnection(transport: signalR.HttpTransportType) {
    connection = new signalR.HubConnectionBuilder()
      .withUrl(gpsAapi, { transport })
      .withAutomaticReconnect()
      .build();
    registerConnectionHandlers();
    return connection;
  }

  async function ensureConnection() {
    if (connection?.state === signalR.HubConnectionState.Connected) {
      return connection;
    }

    try {
      const activeConnection =
        connection ??
        createConnection(signalR.HttpTransportType.ServerSentEvents);
      if (activeConnection.state === signalR.HubConnectionState.Disconnected) {
        await activeConnection.start();
      }
      status = "Connected";
      return activeConnection;
    } catch (error) {
      console.warn("SSE start failed, trying LongPolling fallback", error);
      try {
        const fallbackConnection = createConnection(
          signalR.HttpTransportType.LongPolling,
        );
        await fallbackConnection.start();
        status = "Connected";
        return fallbackConnection;
      } catch (fallbackError) {
        status = "Error connecting";
        console.error(fallbackError);
        return null;
      }
    }
  }

  async function startTracking() {
    const username = targetUsername.trim();
    if (!username) return;

    const activeConnection = await ensureConnection();
    if (!activeConnection) return;

    try {
      if (trackedUsername && trackedUsername !== username) {
        await activeConnection.invoke("UntrackUser", trackedUsername);
        trackedUsername = "";
        resetRouteState();
      }

      await activeConnection.invoke("TrackUser", username);
      isCheckingTracking = true;
      trackingMessage = "";

      const helloResponse = await activeConnection.invoke<HelloResponse>(
        "Hello",
        username,
      );
      const isTracked =
        typeof helloResponse === "boolean"
          ? helloResponse
          : helloResponse?.isTracked ?? helloResponse?.tracked ?? null;

      if (isTracked === false) {
        trackedUsername = "";
        resetRouteState();
        trackingMessage = `Player "${username}" is not being tracked. Please use /map show in-game, enter a metro line and move to display the route.`;
        return;
      }

      if (isTracked === true) {
        trackedUsername = username;
        trackingMessage = "";
        return;
      }

      throw new Error("Invalid response from the Hello method.");
    } catch (error) {
      trackedUsername = "";
      trackingMessage = `Unable to check player "${username}".`;
      console.error("Tracking check failed", error);
    } finally {
      isCheckingTracking = false;
    }
  }

  function toggleSchematicView() {
    isSchematicView = !isSchematicView;
  }

  async function togglePictureInPicture() {
    if (!metroContainer) return;

    if (pipWindow) {
      pipWindow.close();
      return;
    }

    if (!("documentPictureInPicture" in window)) {
      alert("Picture in picture is not supported in this browser.");
      return;
    }

    try {
      // @ts-ignore
      pipWindow = await window.documentPictureInPicture.requestWindow({
        width: 500,
        height: 320,
      });

      if (!pipWindow) return;

      [...document.styleSheets].forEach((styleSheet) => {
        try {
          const cssRules = [...styleSheet.cssRules]
            .map((rule) => rule.cssText)
            .join("");
          const style = document.createElement("style");
          style.textContent = cssRules;
          pipWindow?.document.head.appendChild(style);
        } catch {
          const link = document.createElement("link");
          link.rel = "stylesheet";
          link.type = styleSheet.type;
          link.href = styleSheet.href || "";
          pipWindow?.document.head.appendChild(link);
        }
      });

      pipWindow.document.body.appendChild(metroContainer);
      pipWindow.document.body.style.margin = "0";
      pipWindow.document.body.style.display = "flex";
      pipWindow.document.body.style.height = "100vh";
      isPipActive = true;

      pipWindow.addEventListener("pagehide", () => {
        const mainContainer = document.getElementById("metro-route-wrapper");
        if (mainContainer && metroContainer) {
          mainContainer.appendChild(metroContainer);
        }
        pipWindow = null;
        isPipActive = false;
      });
    } catch (err) {
      console.error("Picture-in-picture error:", err);
    }
  }

  onMount(async () => {
    if (
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
    ) {
      gpsAapi = "https://localhost:7194/routeHub";
    }

    const activeConnection = await ensureConnection();
    if (!activeConnection) return;

    try {
      const routes = await activeConnection.invoke<Route[]>("GetNetworkRoutes");
      if (!Array.isArray(routes)) {
        throw new Error("GetNetworkRoutes returned an invalid response.");
      }
      networkRoutes = routes;
    } catch (error) {
      trackingMessage = "Unable to load the full metro schematic.";
      console.error("Initial schematic load failed", error);
    }
  });

  onDestroy(() => {
    pipWindow?.close();
    connection?.stop();
  });
</script>

<main class="page">
  <div class="controls">
    <div class="track-controls">
      <div class="username-input">
        <TextBox
          bind:value={targetUsername}
          placeholder="Username"
          oninput={() => (targetUsername = targetUsername.trim())}
        />
      </div>
      <Button
        size="small"
        onclick={startTracking}
        disabled={!targetUsername.trim() || isCheckingTracking}
      >
        {isCheckingTracking ? "Checking..." : "Track"}
      </Button>
    </div>
    <div class="view-controls">
      <span class="separator vertical"></span>
      <Button size="small" onclick={toggleSchematicView}>
        {isSchematicView ? "Line view" : "Full metro view"}
      </Button>
      <Button size="small" type="tertiary" onclick={togglePictureInPicture}>
        {isPipActive ? "Close PiP" : "Picture-in-picture"}
      </Button>
    </div>
    <div class="status-controls">
      {#if trackedUsername}
        <span class="tracking-state" title={`Tracking ${trackedUsername}`}>
          <span>Tracking:</span>
          <strong>{trackedUsername}</strong>
        </span>
      {/if}
      <span class="connection-status" role="status">
        <span
          class="connection-dot"
          class:is-connected={status === "Connected"}
        ></span>
        {status}
      </span>
    </div>
  </div>
  {#if trackingMessage}
    <p class="tracking-message" role="status">
      {trackingMessage}
    </p>
  {/if}

  <div id="metro-route-wrapper">
    <div bind:this={metroContainer} id="metro-route-container">
      {#if
        !isSchematicView &&
        (!trackedUsername || routeData.stations.length === 0)
      }
        <div class="route-instruction" role="status">
          Track a player and have them board a metro line to display the live route.
        </div>
      {/if}
      <MetroRoute
        data={routeData}
        {networkRoutes}
        bind:isSchematicView
      />
    </div>
  </div>
</main>

<style>
  .page {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .controls {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .track-controls,
  .view-controls,
  .status-controls {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .status-controls {
    margin-left: auto;
  }

  .username-input {
    width: 150px;
    margin-right: 4px;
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

  .connection-status,
  .tracking-state {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    min-height: 28px;
    padding: 0 7px;
    border: 2px solid var(--color-theme-D6, #777777);
    background: var(--color-theme-D1, #e2e2e2);
    font-size: 0.8rem;
  }

  .connection-dot {
    width: 8px;
    height: 8px;
    flex: 0 0 8px;
    border-radius: 50%;
    background: #b42318;
  }

  .connection-dot.is-connected {
    background: #16803c;
  }

  .tracking-message {
    margin: 0;
    font-size: 0.8rem;
    color: #b42318;
  }

  #metro-route-wrapper,
  #metro-route-container {
    position: relative;
  }

  .route-instruction {
    position: absolute;
    inset: 0 0 auto;
    z-index: 10;
    padding: 4px 8px;
    box-sizing: border-box;
    text-align: center;
    color: var(--color-theme-font, #222222);
    background: color-mix(
      in srgb,
      var(--color-theme-D1, #e2e2e2) 88%,
      transparent
    );
    font-size: 0.9rem;
    line-height: 1.2;
    pointer-events: none;
  }
</style>
