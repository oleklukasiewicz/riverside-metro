// Wszystkie definicje w jednym pliku

export interface Position {
  username?: string;
  x: number;
  y: number;
  z: number;
  speed?: number;
  isInMinecart?: boolean;
  time?: Date | string | null;
}
export interface Tag {
  name?: string;
  values?: string[] | null;
  backgroundColor?: string;
  textColor?: string;
}

export interface RouteHeader {
  id: string;
  name: string;
  isRailway: boolean;
  tags: Tag[];
}

export interface Feature {
  id: string;
  name: string;
  tags: Tag[];
  transfers?: RouteHeader[] | null;

  startPosition?: Position | null;
  endPosition?: Position | null;

  sourceRoute: RouteHeader;

  minX?: number;
  maxX?: number;
  minY?: number;
  maxY?: number;
  minZ?: number;
  maxZ?: number;

  centerX?: number;
  centerY?: number;
  centerZ?: number;
  centerPosition?: Position;
}

export interface PlayerPosition {
  username: string;
  actualPosition?: Position | null;
  previousPosition?: Position | null;
}

export interface Route {
  id: string;
  name: string;
  checkpoints: Feature[];
  isRailway: boolean;
  tags: Tag[];
}

export interface PlayerRoute {
  username: string;
  route: Route;
  position: PlayerPosition | Position;
  currentFeature: Feature | null;
  headingTo: Feature | null;
  offRouteSince: Date | string | null;
  isJustAdded: boolean;
  lastLeftFeatureId: string | null;
}
