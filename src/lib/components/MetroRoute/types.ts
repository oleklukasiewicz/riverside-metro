import type { Feature, Position } from "../../../models/PlayerRoute";

export interface MetroRouteData {
  routeName: string;
  stations: Feature[];
  currentFeatureId: string | null;
  headingToId: string | null;
  headingToStation: Feature | null;
  lastLeftFeatureId: string | null;
  playerPosition: Position | null;
  speed: number;
  lineColor: string;
  lineTextColor: string;
}

export interface MetroRouteOptions {
  announcementDuration: number;
  showDistricts: boolean;
  showTime: boolean;
  districtPrefix: string;
  transferPrefix: string;
  timePrefix: string;
  dwellTimeSeconds: number;
}

export interface DistrictGroup {
  name: string;
  startIndex: number;
  count: number;
}

export interface TransferBadge {
  name: string;
  label?: string;
  backgroundColor?: string;
  textColor?: string;
}

export interface RouteHeaderData {
  mode: 0 | 1 | 2;
  routeName: string;
  lineColor: string;
  lineTextColor: string;
  platformSide: "l" | "r" | null;
  terminalStation: string;
  fullRouteText: string;
  stationName: string;
  transfers: TransferBadge[];
}

export interface RouteStationView {
  id: string;
  name: string;
  isPassed: boolean;
  isCurrent: boolean;
  isTerminal: boolean;
  time?: string;
}

export interface RouteMapData {
  lineColor: string;
  stations: RouteStationView[];
  showDistricts: boolean;
  showTime: boolean;
  districts: DistrictGroup[];
}
