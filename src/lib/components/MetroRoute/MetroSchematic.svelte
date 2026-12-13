<script lang="ts">
  import type { Feature, Position, Route } from "../../../models/PlayerRoute";
  import {
    getPosition,
    getTagName,
    getTagValue,
    getTagValues,
    getTransfers,
  } from "./routeHelpers";
  import TransferLine from "./TransferLine.svelte";
  import "./MetroSchematic.scss";

  type GridLocation = { column: number; row: number };
  type LabelSide = "l" | "r" | "t" | "b";
  type LabelPosition =
    | "top-left"
    | "top-center"
    | "top-right"
    | "center-left"
    | "center"
    | "center-center"
    | "center-right"
    | "bottom-left"
    | "bottom-center"
    | "bottom-right";
  type LabelAnchor = "start" | "middle" | "end";
  type LabelBounds = { left: number; top: number; right: number; bottom: number };
  type PositionedStation = {
    station: Feature;
    relatedStations: Feature[];
    column: number;
    row: number;
    x: number;
    y: number;
    colors: string[];
    labelPosition: LabelPosition;
    isLabelPositionFixed: boolean;
    isTerminal: boolean;
    isCurrent: boolean;
    isPassed: boolean;
    activeLineColor: string;
    labelBounds: LabelBounds;
    labelX: number;
    labelY: number;
    labelAnchor: LabelAnchor;
  };
  let {
    routes,
    playerPosition = null,
    activeRouteName = null,
    currentFeatureId = null,
    headingToId = null,
    isForward = true,
    passedStationIds = [],
    stationDetails = [],
    districtPrefix = "d",
    transferPrefix = "tr",
  }: {
    routes: Route[];
    playerPosition?: Position | null;
    activeRouteName?: string | null;
    currentFeatureId?: string | null;
    headingToId?: string | null;
    isForward?: boolean;
    passedStationIds?: string[];
    stationDetails?: Feature[];
    districtPrefix?: string;
    transferPrefix?: string;
  } = $props();

  const labelGap = 8;
  const lineBadgeSize = 36;
  const lineBadgeFontSize = 42;
  const lineBadgeCharacterWidth = 0.36;
  const stationLabelCharacterWidth = 0.32;
  const lineBadgeGap = 6;
  const verticalContentPadding = lineBadgeSize + lineBadgeGap + 11 + 4;
  const controlsClearance = 80;
  let containerWidth = $state(0);
  let containerHeight = $state(0);
  let stageElement: HTMLDivElement | null = null;
  let selectedStationKey = $state<string | null>(null);
  let hoveredStationKey = $state<string | null>(null);
  let hoverPreviewPosition = $state<{ left: number; top: number } | null>(null);

  function getLocation(station: Feature): GridLocation | null {
    const tag = station.tags?.find((candidate) => getTagName(candidate) === "loc");
    if (!tag) return null;

    const values = getTagValues(tag);
    const coordinates =
      values.length === 1 ? values[0].split(",") : values;
    if (
      coordinates.length !== 2 ||
      coordinates.some((coordinate) => coordinate.trim() === "")
    ) {
      return null;
    }

    const [row, column] = coordinates.map(Number);
    if (
      !Number.isInteger(column) ||
      !Number.isInteger(row)
    ) {
      return null;
    }

    return { column, row };
  }

  function showStationPreview(
    event: MouseEvent,
    station: PositionedStation,
  ) {
    if (!stageElement || !(event.currentTarget instanceof SVGGraphicsElement)) {
      return;
    }

    const stageBounds = stageElement.getBoundingClientRect();
    const targetBounds = event.currentTarget.getBoundingClientRect();
    const previewWidth = 240;
    const previewHeight = 160;
    let left = targetBounds.right - stageBounds.left + 8;
    if (left + previewWidth > stageBounds.width - 8) {
      left = targetBounds.left - stageBounds.left - previewWidth - 8;
    }
    const top = targetBounds.top - stageBounds.top;

    hoverPreviewPosition = {
      left: Math.max(
        8,
        Math.min(left, stageBounds.width - previewWidth - 8),
      ),
      top: Math.max(
        8,
        Math.min(top, stageBounds.height - previewHeight - 8),
      ),
    };
    hoveredStationKey = `${station.column},${station.row}`;
  }

  function hideStationPreview(station: PositionedStation) {
    if (hoveredStationKey !== `${station.column},${station.row}`) return;
    hoveredStationKey = null;
    hoverPreviewPosition = null;
  }

  const labelPositions: LabelPosition[] = [
    "top-left",
    "top-center",
    "top-right",
    "center-left",
    "center",
    "center-center",
    "center-right",
    "bottom-left",
    "bottom-center",
    "bottom-right",
  ];
  const labelPositionAliases: Partial<Record<string, LabelPosition>> = {
    "left-center": "center-left",
    "right-center": "center-right",
    "center-top": "top-center",
    "center-bottom": "bottom-center",
    "center-center": "center",
  };
  const labelPositionBySide: Record<LabelSide, LabelPosition> = {
    l: "center-left",
    r: "center-right",
    t: "top-center",
    b: "bottom-center",
  };

  function parseLabelPosition(value: string): LabelPosition | undefined {
    return (
      labelPositionAliases[value] ??
      labelPositions.find((position) => position === value)
    );
  }

  function getLabelPosition(
    station: Feature,
    occupiedSides: Set<LabelSide>,
  ): { position: LabelPosition; fixed: boolean } {
    const value = getTagValue(station.tags ?? [], "locl");
    const requestedPosition = value ? parseLabelPosition(value) : undefined;
    if (requestedPosition) {
      return { position: requestedPosition, fixed: true };
    }

    const legacyValue = getTagValue(station.tags ?? [], "label");
    if (
      (legacyValue === "l" ||
        legacyValue === "r" ||
        legacyValue === "t" ||
        legacyValue === "b") &&
      !occupiedSides.has(legacyValue)
    ) {
      return {
        position: labelPositionBySide[legacyValue],
        fixed: false,
      };
    }

    const side = (["l", "r", "t", "b"] as const).find(
      (candidate) => !occupiedSides.has(candidate),
    );
    return {
      position: labelPositionBySide[side ?? "r"],
      fixed: false,
    };
  }

  function getLabelGeometry(
    station: PositionedStation,
    position: LabelPosition,
  ) {
    const [vertical, horizontal] =
      position === "center" || position === "center-center"
        ? ["center", "center"]
        : position.split("-");
    const height = station.isTerminal ? 42 : 32;
    const width =
      station.station.name.length * height * stationLabelCharacterWidth;
    const anchor: LabelAnchor =
      horizontal === "left"
        ? "end"
        : horizontal === "right"
          ? "start"
          : "middle";
    const x =
      horizontal === "left"
        ? station.x - 18
        : horizontal === "right"
          ? station.x + 18
          : station.x;
    const labelCenterOffset = labelGap + 21;
    const y =
      vertical === "top"
        ? station.y - labelCenterOffset
        : vertical === "bottom"
          ? station.y + labelCenterOffset -6
          : station.y -2;
    const left =
      anchor === "start" ? x : anchor === "end" ? x - width : x - width / 2;

    return {
      labelX: x,
      labelY: y,
      labelAnchor: anchor,
      labelBounds: {
        left: left - 4,
        top: y - height / 2 - 4,
        right: left + width + 4,
        bottom: y + height / 2 + 4,
      },
    };
  }

  let layout = $derived.by(() => {
    const locatedRoutes = routes.map((route) => ({
      route,
      color:
        getTagValue(route.tags ?? [], "backgroundColor") ??
        "var(--color-theme-D4)",
      textColor:
        getTagValue(route.tags ?? [], "textColor") ??
        "var(--color-accent-font)",
      stations: route.checkpoints.flatMap((station, index) => {
        const location = getLocation(station);
        return location
          ? [
              {
                station,
                ...location,
                isTerminal:
                  index === 0 || index === route.checkpoints.length - 1,
              },
            ]
          : [];
      }),
    }));
    const locatedStations = locatedRoutes.flatMap((route) => route.stations);

    if (locatedStations.length === 0) {
      return {
        width: 0,
        height: 0,
        viewBoxX: 0,
        viewBoxY: 0,
        routes: [],
        stations: [],
        activeRoutePassedSegments: [],
        playerMarker: null,
      };
    }

    const createGridAxis = (axis: "column" | "row") => {
      const values = [
        ...new Set(locatedStations.map((station) => station[axis])),
      ].sort((a, b) => a - b);
      const indexByValue = new Map<number, number>();
      values.forEach((value, index) => indexByValue.set(value, index));

      return {
        span: values.length - 1,
        indexOf(value: number) {
          const index = indexByValue.get(value);
          if (index === undefined) {
            throw new Error(`Missing grid ${axis}: ${value}`);
          }
          return index;
        },
      };
    };
    const columns = createGridAxis("column");
    const rows = createGridAxis("row");
    const gridColumn = columns.indexOf;
    const gridRow = rows.indexOf;

    const occupiedByLocation = new Map<string, Set<LabelSide>>();
    const addOccupiedSide = (location: GridLocation, side: LabelSide) => {
      const key = `${location.column},${location.row}`;
      const occupied = occupiedByLocation.get(key) ?? new Set<LabelSide>();
      occupied.add(side);
      occupiedByLocation.set(key, occupied);
    };
    const sideBetween = (
      from: GridLocation,
      to: GridLocation,
    ): LabelSide => {
      const deltaColumn = gridColumn(to.column) - gridColumn(from.column);
      const deltaRow = gridRow(to.row) - gridRow(from.row);
      if (Math.abs(deltaColumn) >= Math.abs(deltaRow)) {
        return deltaColumn >= 0 ? "r" : "l";
      }
      return deltaRow >= 0 ? "b" : "t";
    };

    for (const route of locatedRoutes) {
      for (let index = 0; index < route.stations.length - 1; index++) {
        const from = route.stations[index];
        const to = route.stations[index + 1];
        const fromSide = sideBetween(from, to);
        const toSide = sideBetween(to, from);
        addOccupiedSide(from, fromSide);
        addOccupiedSide(to, toSide);
      }

    }

    const stationByLocation = new Map<string, PositionedStation>();
    const passedStationIdSet = new Set(passedStationIds);
    for (const route of locatedRoutes) {
      for (const { station, column, row, isTerminal } of route.stations) {
        const key = `${column},${row}`;
        const existing = stationByLocation.get(key);
        const isActiveRoute = route.route.name === activeRouteName;
        const isCurrentStation =
          isActiveRoute && station.id === currentFeatureId;
        const isPassedStation =
          isActiveRoute && passedStationIdSet.has(station.id);
        const label = getLabelPosition(
          station,
          occupiedByLocation.get(key) ?? new Set(),
        );
        if (existing) {
          if (!existing.relatedStations.some(({ id }) => id === station.id)) {
            existing.relatedStations.push(station);
          }
          if (!existing.colors.includes(route.color)) {
            existing.colors.push(route.color);
          }
          existing.isTerminal ||= isTerminal;
          existing.isCurrent ||= isCurrentStation;
          existing.isPassed ||= isPassedStation && !isCurrentStation;
          if (isCurrentStation) {
            existing.station = station;
            existing.activeLineColor = route.color;
          }
          existing.isPassed &&= !existing.isCurrent;
          if (!existing.isLabelPositionFixed && label.fixed) {
            existing.labelPosition = label.position;
            existing.isLabelPositionFixed = true;
          }
          continue;
        }

        stationByLocation.set(key, {
          station,
          relatedStations: [station],
          column,
          row,
          x: 0,
          y: 0,
          colors: [route.color],
          labelPosition: label.position,
          isLabelPositionFixed: label.fixed,
          isTerminal,
          isCurrent: isCurrentStation,
          isPassed: isPassedStation && !isCurrentStation,
          activeLineColor: route.color,
          labelBounds: { left: 0, top: 0, right: 0, bottom: 0 },
          labelX: 0,
          labelY: 0,
          labelAnchor: "start",
        });
      }
    }

    const stations = [...stationByLocation.values()];
    const columnSpan = columns.span;
    const rowSpan = rows.span;
    const maxLineBadgeWidth = Math.max(
      lineBadgeSize,
      ...locatedRoutes.map(
        ({ route }) =>
          route.name.length * lineBadgeFontSize * lineBadgeCharacterWidth,
      ),
    );
    const badgeSidePadding = 11 + lineBadgeGap + maxLineBadgeWidth + 4;
    const labelBoundsAtOrigin = stations.map((station) => ({
      station,
      bounds: getLabelGeometry(
        { ...station, x: 0, y: 0 },
        station.labelPosition,
      ).labelBounds,
    }));
    const getHorizontalPadding = (cellSize: number) => {
      const left = Math.max(
        0,
        ...labelBoundsAtOrigin.map(
          ({ station, bounds }) =>
            -(bounds.left + gridColumn(station.column) * cellSize),
        ),
      );
      const right = Math.max(
        0,
        ...labelBoundsAtOrigin.map(
          ({ station, bounds }) =>
            bounds.right +
            gridColumn(station.column) * cellSize -
            columnSpan * cellSize,
        ),
      );
      return {
        left: Math.ceil(Math.max(badgeSidePadding, left)),
        right: Math.ceil(Math.max(badgeSidePadding, right)),
      };
    };
    const topPadding = verticalContentPadding;
    const bottomPadding = verticalContentPadding;
    const availableGridHeight =
      containerHeight -
      topPadding -
      bottomPadding -
      controlsClearance -
      2;
    const maxCellSize = Math.min(
      columnSpan > 0 ? containerWidth / columnSpan : Number.POSITIVE_INFINITY,
      rowSpan > 0
        ? availableGridHeight / rowSpan
        : Number.POSITIVE_INFINITY,
    );
    let lowerBound = 0;
    let upperBound = Number.isFinite(maxCellSize)
      ? Math.max(1, maxCellSize)
      : 1;

    for (let iteration = 0; iteration < 24; iteration++) {
      const candidate = (lowerBound + upperBound) / 2;
      const { left, right } = getHorizontalPadding(candidate);
      const fitsWidth =
        left + right + columnSpan * candidate <= containerWidth - 2;
      const fitsHeight = rowSpan * candidate <= availableGridHeight;
      if (fitsWidth && fitsHeight) {
        lowerBound = candidate;
      } else {
        upperBound = candidate;
      }
    }

    const cellSize = Math.max(1, Math.floor(lowerBound));
    const { left: leftPadding, right: rightPadding } =
      getHorizontalPadding(cellSize);
    const cellWidth = cellSize;
    const cellHeight = cellSize;

    for (const station of stations) {
      station.x = leftPadding + gridColumn(station.column) * cellWidth;
      station.y = topPadding + gridRow(station.row) * cellHeight;
    }

    const pointFor = (column: number, row: number) => ({
      x: leftPadding + gridColumn(column) * cellWidth,
      y: topPadding + gridRow(row) * cellHeight,
    });

    const overlaps = (a: LabelBounds, b: LabelBounds) =>
      a.left < b.right &&
      a.right > b.left &&
      a.top < b.bottom &&
      a.bottom > b.top;
    const getBadgeBounds = (badge: { x: number; y: number }, name: string) => {
      const width = Math.max(
        lineBadgeSize,
        name.length * lineBadgeFontSize * lineBadgeCharacterWidth,
      );
      const height = lineBadgeSize;
      const centerX = badge.x + lineBadgeSize / 2;
      const centerY = badge.y + lineBadgeSize / 2;
      return {
        left: centerX - width / 2 - 4,
        top: centerY - height / 2 - 4,
        right: centerX + width / 2 + 4,
        bottom: centerY + height / 2 + 4,
      };
    };
    const fixedLabelBounds = stations
      .filter(({ isLabelPositionFixed }) => isLabelPositionFixed)
      .map((station) => getLabelGeometry(station, station.labelPosition).labelBounds);
    const stationMarkerBounds = stations.map((station) => ({
      left: station.x - 11,
      top: station.y - 11,
      right: station.x + 11,
      bottom: station.y + 11,
    }));
    const routesWithPoints = locatedRoutes.map((locatedRoute) => ({
      ...locatedRoute,
      points: locatedRoute.stations.map(({ column, row }) =>
        pointFor(column, row),
      ),
    }));
    const routeSegments = routesWithPoints.flatMap(({ points }) =>
      points.slice(1).map((end, index) => ({
        start: points[index],
        end,
      })),
    );
    const segmentIntersectsBounds = (
      start: { x: number; y: number },
      end: { x: number; y: number },
      bounds: LabelBounds,
    ) => {
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      let minT = 0;
      let maxT = 1;
      const clips: [number, number][] = [
        [-dx, start.x - bounds.left],
        [dx, bounds.right - start.x],
        [-dy, start.y - bounds.top],
        [dy, bounds.bottom - start.y],
      ];

      for (const [direction, distance] of clips) {
        if (direction === 0) {
          if (distance < 0) return false;
          continue;
        }

        const ratio = distance / direction;
        if (direction < 0) {
          minT = Math.max(minT, ratio);
        } else {
          maxT = Math.min(maxT, ratio);
        }
        if (minT > maxT) return false;
      }

      return true;
    };
    const positionedBadgeBounds: LabelBounds[] = [];
    const positionedRoutes = routesWithPoints.map(
      ({ route, color, textColor, stations, points }) => {
        const lastIndex = points.length - 1;
        const badgeWidth = Math.max(
          lineBadgeSize,
          route.name.length * lineBadgeFontSize * lineBadgeCharacterWidth,
        );
        const badgeSideOffset =
          11 + lineBadgeGap + badgeWidth / 2;
        const endpoints =
          lastIndex > 0
            ? [
                { index: 0, neighborIndex: 1 },
                { index: lastIndex, neighborIndex: lastIndex - 1 },
              ]
            : [{ index: 0, neighborIndex: -1 }];
        const badgeCandidates = endpoints.flatMap(
          ({ index: endpointIndex, neighborIndex }) => {
            const point = points[endpointIndex];
            if (!point) return [];

            const endpoint = stations[endpointIndex];
            const neighbor = stations[neighborIndex];
            const direction =
              endpoint && neighbor ? sideBetween(endpoint, neighbor) : null;
            const preferredSide = direction === "r" ? "l" : "r";
            const sides: LabelSide[] = [
              preferredSide,
              "t",
              "b",
              preferredSide === "l" ? "r" : "l",
            ];

            return sides.map((side) => ({
              x: Math.round(
                side === "l"
                  ? point.x - badgeSideOffset - lineBadgeSize / 2
                  : side === "r"
                    ? point.x + badgeSideOffset - lineBadgeSize / 2
                    : point.x - lineBadgeSize / 2,
              ),
              y:
                side === "t"
                  ? point.y - lineBadgeSize - lineBadgeGap - 11
                  : side === "b"
                    ? point.y + lineBadgeGap + 11
                    : point.y - lineBadgeSize / 2,
            }));
          },
        );
        const badge = badgeCandidates.reduce(
          (best, candidate) => {
            const bounds = getBadgeBounds(candidate, route.name);
            const pathBounds = {
              left: bounds.left - 3,
              top: bounds.top - 3,
              right: bounds.right + 3,
              bottom: bounds.bottom + 3,
            };
            const labelOverlapCount = [
              ...fixedLabelBounds,
              ...stationMarkerBounds,
            ].filter((labelBounds) => overlaps(bounds, labelBounds)).length;
            const badgeOverlapCount = positionedBadgeBounds.filter(
              (badgeBounds) => overlaps(bounds, badgeBounds),
            ).length;
            const routeOverlapCount = routeSegments.filter(({ start, end }) =>
              segmentIntersectsBounds(start, end, pathBounds),
            ).length;
            const score = {
              total:
                labelOverlapCount + badgeOverlapCount + routeOverlapCount,
              route: routeOverlapCount,
              label: labelOverlapCount,
              badge: badgeOverlapCount,
            };
            const isBetter =
              score.total < best.score.total ||
              (score.total === best.score.total &&
                (score.route < best.score.route ||
                  (score.route === best.score.route &&
                    (score.label < best.score.label ||
                      (score.label === best.score.label &&
                        score.badge < best.score.badge)))));
            return isBetter
              ? { position: candidate, score }
              : best;
          },
          {
            position: badgeCandidates[0] ?? null,
            score: {
              total: Number.POSITIVE_INFINITY,
              route: Number.POSITIVE_INFINITY,
              label: Number.POSITIVE_INFINITY,
              badge: Number.POSITIVE_INFINITY,
            },
          },
        ).position;
        if (badge) {
          positionedBadgeBounds.push(getBadgeBounds(badge, route.name));
        }

        return {
          name: route.name,
          color,
          textColor,
          points,
          badge,
        };
      },
    );

    const occupiedLabelBounds = [
      ...positionedBadgeBounds,
      ...stationMarkerBounds,
    ];

    for (const station of stations.filter(
      ({ isLabelPositionFixed }) => isLabelPositionFixed,
    )) {
      const geometry = getLabelGeometry(station, station.labelPosition);
      Object.assign(station, geometry);
      occupiedLabelBounds.push(station.labelBounds);
    }

    const automaticPositions: LabelPosition[] = [
      "center-right",
      "center-left",
      "top-center",
      "bottom-center",
      "top-right",
      "top-left",
      "bottom-right",
      "bottom-left",
    ];
    for (const station of stations
      .filter(({ isLabelPositionFixed }) => !isLabelPositionFixed)
      .slice()
      .sort(
      (a, b) => b.station.name.length - a.station.name.length,
      )) {
      const candidates = [
        station.labelPosition,
        ...automaticPositions,
      ].filter((side, index, sides) => sides.indexOf(side) === index);
      let chosenPosition = candidates[0];
      let fewestOverlaps = Number.POSITIVE_INFINITY;

      for (const position of candidates) {
        const bounds = getLabelGeometry(station, position).labelBounds;
        const overlapCount = occupiedLabelBounds.filter((occupied) =>
          overlaps(bounds, occupied),
        ).length;
        if (overlapCount === 0) {
          chosenPosition = position;
          break;
        }
        if (overlapCount < fewestOverlaps) {
          fewestOverlaps = overlapCount;
          chosenPosition = position;
        }
      }

      station.labelPosition = chosenPosition;
      const geometry = getLabelGeometry(station, chosenPosition);
      Object.assign(station, geometry);
      occupiedLabelBounds.push(station.labelBounds);
    }

    const activeRoute = routesWithPoints.find(
      ({ route }) => route.name === activeRouteName,
    );
    const activeRoutePassedSegments = activeRoute
      ? activeRoute.stations.flatMap(({ station }, index) => {
          const nextStation = activeRoute.stations[index + 1]?.station;
          const start = activeRoute.points[index];
          const end = activeRoute.points[index + 1];
          if (
            !nextStation ||
            !start ||
            !end ||
            !passedStationIdSet.has(station.id) ||
            !passedStationIdSet.has(nextStation.id)
          ) {
            return [];
          }
          return [{ start, end }];
        })
      : [];
    const playerPosition3d = getPosition(playerPosition);
    const isAtActiveStation =
      activeRoute?.stations.some(
        ({ station }) => station.id === currentFeatureId,
      ) ?? false;
    let playerMarker: { x: number; y: number; angle: number } | null = null;
    let closestSegmentIndex = -1;
    if (activeRoute && playerPosition3d && !isAtActiveStation) {
      if (activeRoute.points.length === 1) {
        const [point] = activeRoute.points;
        if (point) {
          playerMarker = {
            x: point.x,
            y: point.y,
            angle: isForward ? 0 : 180,
          };
        }
      } else {
        let closestDistanceSquared = Number.POSITIVE_INFINITY;
        for (let index = 0; index < activeRoute.stations.length - 1; index++) {
          const startStation = activeRoute.stations[index]?.station;
          const endStation = activeRoute.stations[index + 1]?.station;
          const startPoint = activeRoute.points[index];
          const endPoint = activeRoute.points[index + 1];
          if (!startStation || !endStation || !startPoint || !endPoint) continue;

          const startPosition = getPosition(startStation);
          const endPosition = getPosition(endStation);
          if (!startPosition || !endPosition) continue;

          const deltaX = endPosition.x - startPosition.x;
          const deltaY = endPosition.y - startPosition.y;
          const deltaZ = endPosition.z - startPosition.z;
          const segmentLengthSquared =
            deltaX * deltaX + deltaY * deltaY + deltaZ * deltaZ;
          const progress =
            segmentLengthSquared === 0
              ? 0
              : Math.min(
                  1,
                  Math.max(
                    0,
                    ((playerPosition3d.x - startPosition.x) * deltaX +
                      (playerPosition3d.y - startPosition.y) * deltaY +
                      (playerPosition3d.z - startPosition.z) * deltaZ) /
                      segmentLengthSquared,
                  ),
                );
          const distanceX =
            playerPosition3d.x - (startPosition.x + progress * deltaX);
          const distanceY =
            playerPosition3d.y - (startPosition.y + progress * deltaY);
          const distanceZ =
            playerPosition3d.z - (startPosition.z + progress * deltaZ);
          const distanceSquared =
            distanceX * distanceX +
            distanceY * distanceY +
            distanceZ * distanceZ;

          if (distanceSquared < closestDistanceSquared) {
            closestDistanceSquared = distanceSquared;
            closestSegmentIndex = index;
            playerMarker = {
              x: startPoint.x + progress * (endPoint.x - startPoint.x),
              y: startPoint.y + progress * (endPoint.y - startPoint.y),
              angle: 0,
            };
          }
        }
      }

      if (playerMarker && activeRoute.points.length > 1) {
        const headingIndex = activeRoute.stations.findIndex(
          ({ station }) => station.id === headingToId,
        );
        const headingPoint = activeRoute.points[headingIndex];
        let directionX = headingPoint
          ? headingPoint.x - playerMarker.x
          : 0;
        let directionY = headingPoint
          ? headingPoint.y - playerMarker.y
          : 0;

        if (directionX === 0 && directionY === 0) {
          const startPoint = activeRoute.points[closestSegmentIndex];
          const endPoint = activeRoute.points[closestSegmentIndex + 1];
          if (startPoint && endPoint) {
            const direction = isForward ? 1 : -1;
            directionX = (endPoint.x - startPoint.x) * direction;
            directionY = (endPoint.y - startPoint.y) * direction;
          }
        }

        if (directionX !== 0 || directionY !== 0) {
          playerMarker.angle =
            (Math.atan2(directionY, directionX) * 180) / Math.PI;
        }
      }
    }

    if (playerMarker) {
      playerMarker.x = Math.round(playerMarker.x);
      playerMarker.y = Math.round(playerMarker.y);
    }

    const viewBoxBounds = [...occupiedLabelBounds];
    if (playerMarker) {
      viewBoxBounds.push({
        left: playerMarker.x - 24,
        top: playerMarker.y - 15,
        right: playerMarker.x + 24,
        bottom: playerMarker.y + 15,
      });
    }
    const viewBoxX = Math.floor(
      Math.min(...viewBoxBounds.map(({ left }) => left)),
    );
    const viewBoxY = Math.floor(
      Math.min(...viewBoxBounds.map(({ top }) => top)),
    );
    const viewBoxRight = Math.ceil(
      Math.max(...viewBoxBounds.map(({ right }) => right)),
    );
    const viewBoxBottom = Math.ceil(
      Math.max(...viewBoxBounds.map(({ bottom }) => bottom)),
    );

    return {
      width: viewBoxRight - viewBoxX,
      height: viewBoxBottom - viewBoxY,
      viewBoxX,
      viewBoxY,
      routes: positionedRoutes,
      stations,
      activeRoutePassedSegments,
      playerMarker,
    };
  });

  let selectedStation = $derived(
    layout.stations.find(
      ({ column, row }) => `${column},${row}` === selectedStationKey,
    ) ?? null,
  );
  let hoveredStation = $derived(
    layout.stations.find(
      ({ column, row }) => `${column},${row}` === hoveredStationKey,
    ) ?? null,
  );
  const getStationSources = (station: PositionedStation | null): Feature[] => {
    if (!station) return [];

    const sources = [...station.relatedStations];
    const relatedStationIds = new Set(
      station.relatedStations.map(({ id }) => id),
    );
    for (const detail of stationDetails) {
      const location = getLocation(detail);
      if (
        relatedStationIds.has(detail.id) ||
        (location?.column === station.column &&
          location.row === station.row)
      ) {
        sources.push(detail);
      }
    }

    for (const route of routes) {
      for (const candidate of route.checkpoints) {
        if (candidate.name === station.station.name) {
          sources.push(candidate);
        }
      }
    }

    return sources;
  };
  let selectedStationSources = $derived(getStationSources(selectedStation));
  let hoveredStationSources = $derived(getStationSources(hoveredStation));
  let selectedStationTransfers = $derived.by(() => {
    if (!selectedStation) return [];

    return getTransfers(
      selectedStationSources,
      transferPrefix,
      routes,
    );
  });
  let hoveredStationTransfers = $derived(
    getTransfers(hoveredStationSources, transferPrefix, routes),
  );
  let selectedStationDistricts = $derived(
    selectedStation
      ? [
          ...new Set(
            selectedStationSources.flatMap((station) => {
              const districtTag = station.tags?.find(
                (tag) => getTagName(tag) === districtPrefix,
              );
              return districtTag ? getTagValues(districtTag) : [];
            }),
          ),
        ]
      : [],
  );
  let selectedStationPosition = $derived(
    selectedStationSources
      .map((station) => getPosition(station))
      .find((position) => position !== null) ?? null,
  );
  let hoveredStationPosition = $derived(
    hoveredStationSources
      .map((station) => getPosition(station))
      .find((position) => position !== null) ?? null,
  );
</script>

<div
  class="metro-schematic"
  style={`--schematic-controls-clearance: ${controlsClearance}px`}
>
  <div
    class="schematic-stage"
    bind:this={stageElement}
    bind:clientWidth={containerWidth}
    bind:clientHeight={containerHeight}
  >
    {#if layout.stations.length > 0}
      <svg
        class="schematic"
        width={layout.width}
        height={layout.height}
        viewBox="{layout.viewBoxX} {layout.viewBoxY} {layout.width} {layout.height}"
        role="group"
        aria-label="Metro route schematic"
        shape-rendering="crispEdges"
      >
      {#each layout.routes as route, index (`${route.name}-${index}`)}
        {#if route.points.length > 1}
          <polyline
            points={route.points.map(({ x, y }) => `${x},${y}`).join(" ")}
            fill="none"
            stroke={route.color}
            stroke-width="6"
            stroke-linecap="square"
            stroke-linejoin="miter"
          />
        {/if}
      {/each}

      {#each layout.activeRoutePassedSegments as segment, index (`passed-${index}`)}
        <line
          x1={segment.start.x}
          y1={segment.start.y}
          x2={segment.end.x}
          y2={segment.end.y}
          stroke="var(--color-hover-L1)"
          stroke-width="6"
          stroke-linecap="square"
        />
      {/each}

      {#each layout.routes as route, index (`badge-${route.name}-${index}`)}
        {#if route.badge}
          <rect
            x={route.badge.x}
            y={route.badge.y}
            width={lineBadgeSize}
            height={lineBadgeSize}
            fill={route.color}
          />
          <text
            class="line-badge"
            x={route.badge.x + lineBadgeSize / 2 +1}
            y={route.badge.y + lineBadgeSize / 2 -2}
            text-anchor="middle"
            dominant-baseline="central"
            fill={route.textColor}
          >
            {route.name}
          </text>
        {/if}
      {/each}

      {#each layout.stations as station (`${station.column},${station.row}`)}
        <rect
          x={station.x - 11}
          y={station.y - 11}
          width="22"
          height="22"
          fill="var(--schematic-background)"
        />
        <rect
          x={station.x - 7}
          y={station.y - 7}
          width="14"
          height="14"
          fill="var(--schematic-background)"
          stroke={station.isCurrent
            ? "var(--color-accent-font)"
            : station.isPassed
              ? "var(--color-hover-L1)"
              : station.colors[0]}
          stroke-width="2"
        />
        {#each station.colors as color, index (`${station.column},${station.row},${color}`)}
          <rect
            x={station.x - 4 + Math.floor((index * 8) / station.colors.length)}
            y={station.y - 4}
            width={
              Math.floor(((index + 1) * 8) / station.colors.length) -
              Math.floor((index * 8) / station.colors.length)
            }
            height="8"
            fill={station.isPassed ? "var(--color-hover-L1)" : color}
          />
        {/each}
      {/each}

      {#if layout.playerMarker}
        <g
          class="player-marker"
          transform={`translate(${layout.playerMarker.x},${layout.playerMarker.y})`}
        >
          <title>Player position on {activeRouteName}</title>
          <rect
            x="-11"
            y="-11"
            width="22"
            height="22"
            fill="var(--schematic-background)"
          />
          <rect
            x="-7"
            y="-7"
            width="14"
            height="14"
            fill="var(--schematic-background)"
            stroke="var(--color-accent-font)"
            stroke-width="2"
          />
          <rect
            x="-4"
            y="-4"
            width="8"
            height="8"
            fill="var(--color-accent-font)"
          />
          <g transform={`rotate(${layout.playerMarker.angle})`}>
            <path
              d="M20 0 11 -7 11 7Z"
              fill="var(--color-accent-font)"
            />
          </g>
        </g>
      {/if}

      {#each layout.stations as station (`label-${station.column},${station.row}`)}
        <text
          class="station-label"
          class:is-terminal={station.isTerminal}
          class:is-current={station.isCurrent}
          class:is-passed={station.isPassed}
          style={`--active-line-color: ${station.activeLineColor}`}
          x={station.labelX}
          y={station.labelY}
          text-anchor={station.labelAnchor}
          dominant-baseline="central"
        >
          {station.station.name}
        </text>
      {/each}
      {#each layout.stations as station (`hit-${station.column},${station.row}`)}
        <rect
          class="station-hit-target"
          class:is-selected={selectedStationKey ===
            `${station.column},${station.row}`}
          x={station.x - 11}
          y={station.y - 11}
          width="22"
          height="22"
          rx="0"
          role="button"
          tabindex="0"
          aria-label={`Show details for ${station.station.name}`}
          aria-pressed={selectedStationKey ===
            `${station.column},${station.row}`}
          fill="transparent"
          onclick={() =>
            (selectedStationKey = `${station.column},${station.row}`)}
          onkeydown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              selectedStationKey = `${station.column},${station.row}`;
            }
          }}
          onmouseenter={(event) => showStationPreview(event, station)}
          onmouseleave={() => hideStationPreview(station)}
        />
      {/each}
      </svg>
    {:else}
      <div class="empty-state" role="status">
        No stations with a valid loc:column,row tag were received.
      </div>
    {/if}
    {#if hoveredStation && hoverPreviewPosition}
      <div
        class="station-preview"
        style={`left: ${hoverPreviewPosition.left}px; top: ${hoverPreviewPosition.top}px`}
      >
        <strong>{hoveredStation.station.name}</strong>
        {#if hoveredStationTransfers.length > 0}
          <div class="preview-transfers">
            {#each hoveredStationTransfers as transfer (transfer.name)}
              <TransferLine {transfer} showLabel={false} />
            {/each}
          </div>
        {:else}
          <div class="preview-transfers">No transfers</div>
        {/if}
        <div class="preview-position">
          {#if hoveredStationPosition}
            <span>X {Math.round(hoveredStationPosition.x)}</span>
            <span>Z {Math.round(hoveredStationPosition.z)}</span>
          {:else}
            <span>Position not available</span>
          {/if}
        </div>
      </div>
    {/if}
  </div>

  {#if selectedStation}
    <aside class="station-details" aria-label="Station details">
      <div class="station-details-header">
        <h2>{selectedStation.station.name}</h2>
        <button
          class="close-details"
          type="button"
          aria-label="Close station details"
          onclick={() => (selectedStationKey = null)}
        >
          &times;
        </button>
      </div>

      <section>
        <h3>Transfers</h3>
        {#if selectedStationTransfers.length > 0}
          <div class="transfers">
            {#each selectedStationTransfers as transfer (transfer.name)}
              <TransferLine {transfer} />
            {/each}
          </div>
        {:else}
          <p>None</p>
        {/if}
      </section>

      <section>
        <h3>District</h3>
        <p>
          {selectedStationDistricts.length > 0
            ? selectedStationDistricts.join(", ")
            : "Not available"}
        </p>
      </section>

      <section>
        <h3>Position</h3>
        {#if selectedStationPosition}
          <dl class="position-values">
            <div><dt>X</dt><dd>{Math.round(selectedStationPosition.x)}</dd></div>
            <div><dt>Z</dt><dd>{Math.round(selectedStationPosition.z)}</dd></div>
          </dl>
        {:else}
          <p>Not available</p>
        {/if}
      </section>
    </aside>
  {/if}
</div>
