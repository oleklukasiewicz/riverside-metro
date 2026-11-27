<script lang="ts">
  import type { Feature, Route } from "../../../models/PlayerRoute";
  import { getTagName, getTagValue, getTagValues } from "./routeHelpers";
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
    column: number;
    row: number;
    x: number;
    y: number;
    colors: string[];
    labelPosition: LabelPosition;
    isLabelPositionFixed: boolean;
    isTerminal: boolean;
    labelBounds: LabelBounds;
    labelX: number;
    labelY: number;
    labelAnchor: LabelAnchor;
  };
  let { routes }: { routes: Route[] } = $props();

  const cellWidth = 88;
  const cellHeight = 80;
  const labelGap = 8;
  const lineBadgeSize = 36;
  const lineBadgeFontSize = 42;
  const lineBadgeGap = 17;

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
        position: ({
          l: "center-left",
          r: "center-right",
          t: "top-center",
          b: "bottom-center",
        } satisfies Record<LabelSide, LabelPosition>)[legacyValue],
        fixed: false,
      };
    }

    const side = (["l", "r", "t", "b"] as const).find(
      (candidate) => !occupiedSides.has(candidate),
    );
    return {
      position:
        side === "l"
          ? "center-left"
          : side === "t"
            ? "top-center"
            : side === "b"
              ? "bottom-center"
              : "center-right",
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
    const width = station.station.name.length * height * 0.56;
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
      color: getTagValue(route.tags ?? [], "backgroundColor") ?? "#666666",
      textColor: getTagValue(route.tags ?? [], "textColor") ?? "#ffffff",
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
      return { width: 0, height: 0, routes: [], stations: [] };
    }

    const minColumn = Math.min(...locatedStations.map(({ column }) => column));
    const maxColumn = Math.max(...locatedStations.map(({ column }) => column));
    const minRow = Math.min(...locatedStations.map(({ row }) => row));
    const maxRow = Math.max(...locatedStations.map(({ row }) => row));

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
      const deltaColumn = to.column - from.column;
      const deltaRow = to.row - from.row;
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
    for (const route of locatedRoutes) {
      for (const { station, column, row, isTerminal } of route.stations) {
        const key = `${column},${row}`;
        const existing = stationByLocation.get(key);
        const label = getLabelPosition(
          station,
          occupiedByLocation.get(key) ?? new Set(),
        );
        if (existing) {
          if (!existing.colors.includes(route.color)) {
            existing.colors.push(route.color);
          }
          existing.isTerminal ||= isTerminal;
          if (!existing.isLabelPositionFixed && label.fixed) {
            existing.labelPosition = label.position;
            existing.isLabelPositionFixed = true;
          }
          continue;
        }

        stationByLocation.set(key, {
          station,
          column,
          row,
          x: 0,
          y: 0,
          colors: [route.color],
          labelPosition: label.position,
          isLabelPositionFixed: label.fixed,
          isTerminal,
          labelBounds: { left: 0, top: 0, right: 0, bottom: 0 },
          labelX: 0,
          labelY: 0,
          labelAnchor: "start",
        });
      }
    }

    const stations = [...stationByLocation.values()];
    const maxLabelWidth = Math.max(
      0,
      ...stations.map(
        ({ station, isTerminal }) =>
          station.name.length * (isTerminal ? 42 : 32) * 0.56,
      ),
    );
    const badgeAndNodePadding = lineBadgeSize + lineBadgeGap + 4;
    const leftPadding = badgeAndNodePadding + maxLabelWidth;
    const rightPadding = badgeAndNodePadding + maxLabelWidth;
    const topPadding = 80;
    const bottomPadding = lineBadgeSize + lineBadgeGap + 4;

    for (const station of stations) {
      station.x = leftPadding + (station.column - minColumn) * cellWidth;
      station.y = topPadding + (station.row - minRow) * cellHeight;
    }

    const pointFor = (column: number, row: number) => ({
      x: leftPadding + (column - minColumn) * cellWidth,
      y: topPadding + (row - minRow) * cellHeight,
    });

    const overlaps = (a: LabelBounds, b: LabelBounds) =>
      a.left < b.right &&
      a.right > b.left &&
      a.top < b.bottom &&
      a.bottom > b.top;
    const getBadgeBounds = (badge: { x: number; y: number }, name: string) => {
      const width = Math.max(
        lineBadgeSize,
        name.length * lineBadgeFontSize * 0.56,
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
              x:
                side === "l"
                  ? point.x - lineBadgeSize - lineBadgeGap
                  : side === "r"
                    ? point.x + lineBadgeGap
                    : point.x - lineBadgeSize / 2,
              y:
                side === "t"
                  ? point.y - lineBadgeSize - lineBadgeGap
                  : side === "b"
                    ? point.y + lineBadgeGap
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
            const labelOverlapCount = fixedLabelBounds.filter((labelBounds) =>
              overlaps(bounds, labelBounds),
            ).length;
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

    const occupiedLabelBounds: LabelBounds[] = positionedRoutes.flatMap(
      (route) =>
        route.badge
          ? [getBadgeBounds(route.badge, route.name)]
          : [],
    );
    occupiedLabelBounds.push(
      ...stations.map((station) => ({
        left: station.x - 11,
        top: station.y - 11,
        right: station.x + 11,
        bottom: station.y + 11,
      })),
    );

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

    return {
      width:
        leftPadding +
        (maxColumn - minColumn) * cellWidth +
        rightPadding,
      height:
        topPadding + (maxRow - minRow) * cellHeight + bottomPadding,
      routes: positionedRoutes,
      stations,
    };
  });
</script>

<div class="metro-schematic">
  {#if layout.stations.length > 0}
    <svg
      class="schematic"
      width={layout.width}
      height={layout.height}
      viewBox="0 0 {layout.width} {layout.height}"
      role="img"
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
          stroke={station.colors[0]}
          stroke-width="2"
        />
        {#each station.colors as color, index (`${station.column},${station.row},${color}`)}
          <rect
            x={station.x - 4 + (index * 8) / station.colors.length}
            y={station.y - 4}
            width={8 / station.colors.length}
            height="8"
            fill={color}
          />
        {/each}
      {/each}

      {#each layout.stations as station (`label-${station.column},${station.row}`)}
        <text
          class="station-label"
          class:is-terminal={station.isTerminal}
          x={station.labelX}
          y={station.labelY}
          text-anchor={station.labelAnchor}
          dominant-baseline="central"
        >
          {station.station.name}
        </text>
      {/each}
    </svg>
  {:else}
    <div class="empty-state" role="status">
      No stations with a valid loc:column,row tag were received.
    </div>
  {/if}
</div>
