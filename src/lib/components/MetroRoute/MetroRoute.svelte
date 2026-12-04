<script lang="ts">
  import "./MetroRoute.scss";
  import type { Feature, Position, Route } from "../../../models/PlayerRoute";
  import RouteHeader from "./RouteHeader.svelte";
  import RouteMap from "./RouteMap.svelte";
  import MetroSchematic from "./MetroSchematic.svelte";
  import {
    getDistance,
    getDistrictGroups,
    getManualTime,
    getTagName,
    getTagValue,
    getTagValues,
  } from "./routeHelpers";
  import type {
    MetroRouteData,
    MetroRouteOptions,
    RouteHeaderData,
    RouteMapData,
    TransferBadge,
  } from "./types";

  const defaultOptions: MetroRouteOptions = {
    announcementDuration: 5000,
    showDistricts: true,
    showTime: true,
    districtPrefix: "d",
    transferPrefix: "tr",
    timePrefix: "t",
    dwellTimeSeconds: 2,
  };

  let {
    data,
    options = {},
    networkRoutes = [],
    isSchematicView = $bindable(false),
  }: {
    data: MetroRouteData;
    options?: Partial<MetroRouteOptions>;
    networkRoutes?: Route[];
    isSchematicView?: boolean;
  } = $props();
  let config = $derived({ ...defaultOptions, ...options });
  let isAnnouncementActive = $state(false);
  let schematicRoutes = $derived(
    networkRoutes.length > 0
      ? networkRoutes
      : [
          {
            id: data.routeName,
            name: data.routeName,
            checkpoints: data.stations,
            isRailway: false,
            tags: [
              { name: `backgroundColor:${data.lineColor}` },
              { name: `textColor:${data.lineTextColor}` },
            ],
          },
        ],
  );

  $effect(() => {
    if (!data.currentFeatureId && !data.headingToId) {
      isAnnouncementActive = false;
      return;
    }

    isAnnouncementActive = true;
    const timer = setTimeout(
      () => (isAnnouncementActive = false),
      config.announcementDuration,
    );
    return () => clearTimeout(timer);
  });

  let indexById = $derived(
    new Map(data.stations.map((station, index) => [station.id, index])),
  );
  const getIndex = (id: string | null) =>
    id ? (indexById.get(id) ?? -1) : -1;

  let currentIndex = $derived(getIndex(data.currentFeatureId));
  let nextIndex = $derived(getIndex(data.headingToId));
  let lastLeftIndex = $derived(getIndex(data.lastLeftFeatureId));
  let currentStation = $derived(data.stations[currentIndex]);
  let nextStation = $derived(
    data.headingToStation?.id === data.headingToId
      ? data.headingToStation
      : data.stations[nextIndex],
  );
  let mode = $derived.by(
    (): RouteHeaderData["mode"] =>
      !isAnnouncementActive
        ? 0
        : data.currentFeatureId !== null
          ? 1
          : data.headingToId !== null
            ? 2
            : 0,
  );

  let isForward = $derived(
    lastLeftIndex !== -1 && nextIndex !== -1
      ? nextIndex >= lastLeftIndex
      : currentIndex !== -1 && nextIndex !== -1
        ? nextIndex >= currentIndex
        : nextIndex > 0 || nextIndex === -1,
  );
  let displayStations = $derived(
    isForward ? data.stations : data.stations.slice().reverse(),
  );
  let referenceIndex = $derived(
    currentIndex !== -1
      ? currentIndex
      : lastLeftIndex !== -1
        ? lastLeftIndex
        : isForward
          ? nextIndex - 1
          : nextIndex + 1,
  );
  const isPassed = (id: string) => {
    const index = getIndex(id);
    return index !== -1 && (isForward ? index <= referenceIndex : index >= referenceIndex);
  };
  let passedStationIds = $derived(
    data.stations.filter((station) => isPassed(station.id)).map(({ id }) => id),
  );

  let upcomingStations = $derived(
    displayStations.filter(
      (station) =>
        station.id === data.currentFeatureId || !isPassed(station.id),
    ),
  );
  let fullRouteText = $derived(
    upcomingStations.map((station) => station.name).join(" - "),
  );
  let terminalStation = $derived(upcomingStations.at(-1)?.name ?? "");

  let activeStation = $derived(mode === 2 ? nextStation : currentStation);
  let activeTransfers = $derived.by(() => {
    if (mode === 0) return [];

    const stations =
      mode === 2
        ? [data.stations[nextIndex], data.headingToStation]
        : [currentStation];
    const transfers = new Map<string, TransferBadge>();

    const addTransfer = (transfer: TransferBadge) => {
      if (!transfer.name) return;
      const existing = transfers.get(transfer.name);
      transfers.set(transfer.name, {
        name: transfer.name,
        backgroundColor:
          existing?.backgroundColor ?? transfer.backgroundColor,
        textColor: existing?.textColor ?? transfer.textColor,
      });
    };

    for (const station of stations) {
      if (!station) continue;

      for (const transfer of station.transfers ?? []) {
        addTransfer({
          name: transfer.name,
          backgroundColor: getTagValue(transfer.tags, "backgroundColor"),
          textColor: getTagValue(transfer.tags, "textColor"),
        });
      }

      for (const tag of station.tags ?? []) {
        if (getTagName(tag) !== config.transferPrefix) continue;
        for (const name of getTagValues(tag)) {
          addTransfer({
            name,
            backgroundColor:
              typeof tag === "string" ? undefined : tag.backgroundColor,
            textColor: typeof tag === "string" ? undefined : tag.textColor,
          });
        }
      }
    }

    return [...transfers.values()];
  });
  let platformSide = $derived.by((): RouteHeaderData["platformSide"] => {
    if (mode === 0 || !activeStation?.tags) return null;
    const platform = getTagValue(activeStation.tags, "plat");
    return platform === "r" ? "r" : "l";
  });

  let calculatedTimes = $derived.by(() => {
    const times = new Map<string, string>();
    if (!config.showTime) return times;

    let accumulatedSeconds = 0;
    let previousPoint: Feature | Position | null = data.playerPosition;
    const effectiveSpeed = Math.max(data.speed, 1);

    for (const station of displayStations) {
      const manualTime = getManualTime(station, config.timePrefix);
      if (manualTime) {
        times.set(station.id, manualTime);
        continue;
      }

      if (isPassed(station.id) && station.id !== data.currentFeatureId) continue;

      if (station.id === data.currentFeatureId) {
        times.set(station.id, "0''");
        previousPoint = station;
        accumulatedSeconds = 0;
        continue;
      }

      const distance = getDistance(previousPoint, station);
      accumulatedSeconds +=
        distance / effectiveSpeed +
        (previousPoint !== data.playerPosition ? config.dwellTimeSeconds : 0);
      times.set(station.id, `${Math.floor(accumulatedSeconds)}''`);
      previousPoint = station;
    }

    return times;
  });

  let headerData = $derived({
    mode,
    routeName: data.routeName,
    lineColor: data.lineColor,
    lineTextColor: data.lineTextColor,
    platformSide,
    terminalStation,
    fullRouteText,
    stationName: activeStation?.name ?? "",
    transfers: activeTransfers,
  } satisfies RouteHeaderData);

  let mapData = $derived({
    lineColor: data.lineColor,
    showDistricts: config.showDistricts,
    showTime: config.showTime,
    districts: getDistrictGroups(displayStations, config.districtPrefix),
    stations: displayStations.map((station, index) => ({
      id: station.id,
      name: station.name,
      isPassed: isPassed(station.id),
      isCurrent: station.id === data.currentFeatureId,
      isTerminal: index === 0 || index === displayStations.length - 1,
      time: calculatedTimes.get(station.id),
    })),
  } satisfies RouteMapData);
</script>

<div
  class="metro-route"
  class:has-active-route={Boolean(data.routeName && data.stations.length > 0)}
>
  {#if data.routeName && data.stations.length > 0}
    <RouteHeader data={headerData} />
  {/if}
  {#if isSchematicView}
    <MetroSchematic
      routes={schematicRoutes}
      playerPosition={data.playerPosition}
      activeRouteName={data.routeName}
      currentFeatureId={data.currentFeatureId}
      headingToId={data.headingToId}
      isForward={isForward}
      passedStationIds={passedStationIds}
    />
  {:else}
    <RouteMap data={mapData} />
  {/if}
  {#if data.routeName && data.stations.length > 0}
    <div class="footer"></div>
  {/if}
</div>
