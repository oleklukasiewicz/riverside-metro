import type {
  Feature,
  Position,
  Route,
  RouteHeader,
  Tag,
} from "../../../models/PlayerRoute";
import type { DistrictGroup, TransferBadge } from "./types";

export const getTagName = (tag: Tag | string): string => {
  const name = typeof tag === "string" ? tag : (tag.name ?? "");
  const separator = name.indexOf(":");
  return separator < 0 ? name : name.slice(0, separator);
};

export const getTagValues = (tag: Tag | string): string[] => {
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
};
export const hasTag = (tags: Tag[] | undefined, name: string): boolean =>
  !!tags?.some((tag) => getTagName(tag) === name);  

export  const toBadge = (route: RouteHeader): TransferBadge => ({
    name: route.name,
    label: getTagValue(route.tags ?? [], "fullName") ?? route.name,
    backgroundColor: getTagValue(route.tags ?? [], "backgroundColor"),
    textColor: getTagValue(route.tags ?? [], "textColor"),
  }); 
export const getTagValue = (
  tags: Tag[],
  name: string,
): string | undefined => {
  const tag = tags.find((candidate) => getTagName(candidate) === name);
  return tag ? getTagValues(tag)[0] : undefined;
};

export const getTransfers = (
  stations: Feature[],
  transferPrefix: string,
  routes: Route[] = [],
): TransferBadge[] => {
  const routeByName = new Map<string, Route>();
  for (const route of routes) {
    routeByName.set(route.name.toLowerCase(), route);
    const fullName = getTagValue(route.tags ?? [], "fullName");
    if (fullName) routeByName.set(fullName.toLowerCase(), route);
  }

  const transfers = new Map<string, TransferBadge>();
  const addTransfer = (transfer: TransferBadge) => {
    if (!transfer.name) return;

    const route = routeByName.get(transfer.name.trim().toLowerCase());
    const name = route?.name ?? transfer.name;
    const existing = transfers.get(name);
    transfers.set(name, {
      name,
      label:
        transfer.label ??
        (route ? getTagValue(route.tags ?? [], "fullName") : undefined) ??
        name,
      backgroundColor:
        existing?.backgroundColor ??
        transfer.backgroundColor ??
        (route ? getTagValue(route.tags ?? [], "backgroundColor") : undefined),
      textColor:
        existing?.textColor ??
        transfer.textColor ??
        (route ? getTagValue(route.tags ?? [], "textColor") : undefined),
    });
  };

  for (const station of stations) {
    for (const transfer of station.transfers ?? []) {
      addTransfer({
        name: transfer.name,
        backgroundColor: getTagValue(transfer.tags, "backgroundColor"),
        textColor: getTagValue(transfer.tags, "textColor"),
      });
    }

    for (const tag of station.tags ?? []) {
      const tagName = getTagName(tag);
      if (tagName === transferPrefix || tagName === "transfers") {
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
  }

  return [...transfers.values()].sort((a, b) => {
    const labelA = a.label ?? a.name;
    const labelB = b.label ?? b.name;
    const isCardinalA = labelA.toLowerCase() === "cardinal railway";
    const isCardinalB = labelB.toLowerCase() === "cardinal railway";
    if (isCardinalA !== isCardinalB) return isCardinalA ? 1 : -1;

    const routeA = routeByName.get(a.name.toLowerCase());
    const routeB = routeByName.get(b.name.toLowerCase());
    const railwayOrder = Number(routeA?.isRailway ?? true) -
      Number(routeB?.isRailway ?? true);
    if (railwayOrder !== 0) return railwayOrder;

    return labelA.localeCompare(
      labelB,
      undefined,
      { sensitivity: "base", numeric: true },
    );
  });
};

export const getPosition = (
  item: Feature | Position | null,
): Position | null => {
  if (!item) return null;
  if ("x" in item) return item;
  if (item.centerPosition) return item.centerPosition;
  if (
    typeof item.centerX === "number" &&
    typeof item.centerY === "number" &&
    typeof item.centerZ === "number"
  ) {
    return { x: item.centerX, y: item.centerY, z: item.centerZ };
  }
  if (item.startPosition && item.endPosition) {
    return {
      x: (item.startPosition.x + item.endPosition.x) / 2,
      y: (item.startPosition.y + item.endPosition.y) / 2,
      z: (item.startPosition.z + item.endPosition.z) / 2,
    };
  }
  return null;
};

export const getDistance = (
  from: Feature | Position | null,
  to: Feature | Position | null,
): number => {
  const start = getPosition(from);
  const end = getPosition(to);
  return start && end
    ? Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z)
    : 0;
};

export const getDistrictGroups = (
  stations: Feature[],
  districtPrefix: string,
): DistrictGroup[] => {
  const groups: DistrictGroup[] = [];
  if (stations.length === 0) return groups;

  const getDistrict = (station: Feature) =>
    getTagValue(station.tags ?? [], districtPrefix) ?? "";
  let name = getDistrict(stations[0]);
  let startIndex = 0;
  let count = 1;

  for (let index = 1; index < stations.length; index++) {
    const nextName = getDistrict(stations[index]);
    if (nextName === name) {
      count++;
      continue;
    }

    if (name) groups.push({ name, startIndex, count });
    name = nextName;
    startIndex = index;
    count = 1;
  }

  if (name) groups.push({ name, startIndex, count });
  return groups;
};

export const getManualTime = (
  station: Feature,
  timePrefix: string,
): string | null => {
  const value = getTagValue(station.tags ?? [], timePrefix);
  if (!value) return null;
  return /^\d+$/.test(value) ? `${value}'` : value;
};
