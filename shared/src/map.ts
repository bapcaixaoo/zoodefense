export const GRID_W = 26;
export const GRID_H = 18;
export const TILE_SIZE = 2.0;

export const GRID_CX = (GRID_W - 1) / 2; // 12.5
export const GRID_CZ = (GRID_H - 1) / 2; // 8.5

export const WORLD_W = GRID_W * TILE_SIZE; // 52
export const WORLD_H = GRID_H * TILE_SIZE; // 36

export const RALLY_RADIUS = 4.5;
export const SYNERGY_RADIUS = 3.2;
export const SYNC_ULT_RADIUS = 4.5;

export const RIVER_COLS: readonly number[] = [7, 8];

export interface GridPoint {
  gx: number;
  gz: number;
}

export interface WorldPoint {
  x: number;
  z: number;
}

export const SPAWN_LANE_A: GridPoint = { gx: 1, gz: 2 };
export const SPAWN_LANE_B: GridPoint = { gx: 1, gz: 14 };
export const CONFLUENCE_POS: GridPoint = { gx: 13, gz: 8 };
export const GATE_POS: GridPoint = { gx: 23, gz: 8 };

/**
 * Expanded S-curve orthogonal waypoints in grid units.
 * Lane A length: 3+3+6+2+3+5+3+2+4+2+3 = 36.0 cells
 * Lane B length: 3+3+6+2+3+5+3+2+4+2+3 = 36.0 cells
 */
export const WAYPOINTS_LANE_A: readonly GridPoint[] = [
  { gx: 1, gz: 2 },
  { gx: 4, gz: 2 },
  { gx: 4, gz: 5 },
  { gx: 10, gz: 5 },
  { gx: 10, gz: 3 },
  { gx: 13, gz: 3 },
  { gx: 13, gz: 8 },
  { gx: 16, gz: 8 },
  { gx: 16, gz: 6 },
  { gx: 20, gz: 6 },
  { gx: 20, gz: 8 },
  { gx: 23, gz: 8 },
];

export const WAYPOINTS_LANE_B: readonly GridPoint[] = [
  { gx: 1, gz: 14 },
  { gx: 4, gz: 14 },
  { gx: 4, gz: 11 },
  { gx: 10, gz: 11 },
  { gx: 10, gz: 13 },
  { gx: 13, gz: 13 },
  { gx: 13, gz: 8 },
  { gx: 16, gz: 8 },
  { gx: 16, gz: 6 },
  { gx: 20, gz: 6 },
  { gx: 20, gz: 8 },
  { gx: 23, gz: 8 },
];

export const LANE_LENGTH_A = 36.0;
export const LANE_LENGTH_B = 36.0;

export function polylineLength(pts: readonly GridPoint[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].gx - pts[i - 1].gx, pts[i].gz - pts[i - 1].gz);
  }
  return len;
}

export function gridToWorld(gx: number, gz: number): WorldPoint {
  return {
    x: (gx - GRID_CX) * TILE_SIZE,
    z: (gz - GRID_CZ) * TILE_SIZE,
  };
}

export function worldToGrid(x: number, z: number): GridPoint {
  return {
    gx: x / TILE_SIZE + GRID_CX,
    gz: z / TILE_SIZE + GRID_CZ,
  };
}

export function sampleLaneGrid(
  lane: 0 | 1,
  progress01: number,
): { gx: number; gz: number; yaw: number } {
  const pts = lane === 0 ? WAYPOINTS_LANE_A : WAYPOINTS_LANE_B;
  const clamped = progress01 <= 0 ? 0 : progress01 >= 1 ? 1 : progress01;
  const totalLen = lane === 0 ? LANE_LENGTH_A : LANE_LENGTH_B;
  let distLeft = clamped * totalLen;

  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b.gx - a.gx;
    const dz = b.gz - a.gz;
    const segLen = dx === 0 ? Math.abs(dz) : dz === 0 ? Math.abs(dx) : Math.hypot(dx, dz);
    if (distLeft <= segLen || i === pts.length - 1) {
      const t = segLen > 0 ? (distLeft <= 0 ? 0 : distLeft >= segLen ? 1 : distLeft / segLen) : 0;
      return {
        gx: a.gx + dx * t,
        gz: a.gz + dz * t,
        yaw: Math.atan2(dx, dz),
      };
    }
    distLeft -= segLen;
  }

  const last = pts[pts.length - 1];
  return { gx: last.gx, gz: last.gz, yaw: Math.PI / 2 };
}

export interface BuildSlot {
  idx: number;
  id: string;
  gx: number;
  gz: number;
  zone: 'north' | 'south' | 'center';
}

/**
 * 38 fixed build slots across the 26x18 map:
 * - A1..A12 (north, P1 suggested)
 * - B1..B12 (south, P2 suggested)
 * - C1..C14 (center confluence, 7 Synergy pairs spaced 2.0–2.24 cells apart <= 3.2)
 */
export const BUILD_SLOTS: readonly BuildSlot[] = [
  // North (Lane A)
  { idx: 0, id: 'A1', gx: 2, gz: 1, zone: 'north' },
  { idx: 1, id: 'A2', gx: 4, gz: 1, zone: 'north' },
  { idx: 2, id: 'A3', gx: 2, gz: 3, zone: 'north' },
  { idx: 3, id: 'A4', gx: 3, gz: 4, zone: 'north' },
  { idx: 4, id: 'A5', gx: 5, gz: 3, zone: 'north' },
  { idx: 5, id: 'A6', gx: 6, gz: 4, zone: 'north' },
  { idx: 6, id: 'A7', gx: 4, gz: 7, zone: 'north' },
  { idx: 7, id: 'A8', gx: 6, gz: 7, zone: 'north' },
  { idx: 8, id: 'A9', gx: 9, gz: 3, zone: 'north' },
  { idx: 9, id: 'A10', gx: 9, gz: 6, zone: 'north' },
  { idx: 10, id: 'A11', gx: 11, gz: 2, zone: 'north' },
  { idx: 11, id: 'A12', gx: 12, gz: 4, zone: 'north' },

  // South (Lane B)
  { idx: 12, id: 'B1', gx: 2, gz: 15, zone: 'south' },
  { idx: 13, id: 'B2', gx: 4, gz: 15, zone: 'south' },
  { idx: 14, id: 'B3', gx: 2, gz: 13, zone: 'south' },
  { idx: 15, id: 'B4', gx: 3, gz: 12, zone: 'south' },
  { idx: 16, id: 'B5', gx: 5, gz: 13, zone: 'south' },
  { idx: 17, id: 'B6', gx: 6, gz: 12, zone: 'south' },
  { idx: 18, id: 'B7', gx: 4, gz: 9, zone: 'south' },
  { idx: 19, id: 'B8', gx: 6, gz: 9, zone: 'south' },
  { idx: 20, id: 'B9', gx: 9, gz: 13, zone: 'south' },
  { idx: 21, id: 'B10', gx: 9, gz: 10, zone: 'south' },
  { idx: 22, id: 'B11', gx: 11, gz: 14, zone: 'south' },
  { idx: 23, id: 'B12', gx: 12, gz: 12, zone: 'south' },

  // Center Confluence (7 Synergy pairs 2.0–2.24 cells apart)
  { idx: 24, id: 'C1', gx: 11, gz: 7, zone: 'center' },
  { idx: 25, id: 'C2', gx: 11, gz: 9, zone: 'center' },
  { idx: 26, id: 'C3', gx: 14, gz: 5, zone: 'center' },
  { idx: 27, id: 'C4', gx: 15, gz: 7, zone: 'center' },
  { idx: 28, id: 'C5', gx: 14, gz: 10, zone: 'center' },
  { idx: 29, id: 'C6', gx: 16, gz: 10, zone: 'center' },
  { idx: 30, id: 'C7', gx: 18, gz: 7, zone: 'center' },
  { idx: 31, id: 'C8', gx: 18, gz: 9, zone: 'center' },
  { idx: 32, id: 'C9', gx: 17, gz: 5, zone: 'center' },
  { idx: 33, id: 'C10', gx: 19, gz: 5, zone: 'center' },
  { idx: 34, id: 'C11', gx: 20, gz: 10, zone: 'center' },
  { idx: 35, id: 'C12', gx: 22, gz: 9, zone: 'center' },
  { idx: 36, id: 'C13', gx: 21, gz: 7, zone: 'center' },
  { idx: 37, id: 'C14', gx: 23, gz: 7, zone: 'center' },
];

export interface RoadCell {
  gx: number;
  gz: number;
  n: boolean;
  s: boolean;
  e: boolean;
  w: boolean;
  isBridge: boolean;
  isSpawn: boolean;
  isGate: boolean;
}

const _roadCellCache: RoadCell[] = [];
const _roadCellSet = new Set<string>();

function ensureRoadCache(): void {
  if (_roadCellCache.length > 0) return;
  const key = (gx: number, gz: number) => `${gx},${gz}`;

  const addLine = (a: GridPoint, b: GridPoint) => {
    const dx = Math.sign(b.gx - a.gx);
    const dz = Math.sign(b.gz - a.gz);
    let x = a.gx;
    let z = a.gz;
    _roadCellSet.add(key(x, z));
    while (x !== b.gx || z !== b.gz) {
      x += dx;
      z += dz;
      _roadCellSet.add(key(x, z));
    }
  };

  for (const pts of [WAYPOINTS_LANE_A, WAYPOINTS_LANE_B]) {
    for (let i = 1; i < pts.length; i++) addLine(pts[i - 1], pts[i]);
  }

  for (const k of _roadCellSet) {
    const [gx, gz] = k.split(',').map(Number);
    const n = _roadCellSet.has(key(gx, gz - 1));
    const s = _roadCellSet.has(key(gx, gz + 1));
    const e = _roadCellSet.has(key(gx + 1, gz));
    const w = _roadCellSet.has(key(gx - 1, gz));
    const isBridge = RIVER_COLS.includes(gx);
    const isSpawn =
      (gx === SPAWN_LANE_A.gx && gz === SPAWN_LANE_A.gz) ||
      (gx === SPAWN_LANE_B.gx && gz === SPAWN_LANE_B.gz);
    const isGate = gx === GATE_POS.gx && gz === GATE_POS.gz;
    _roadCellCache.push({ gx, gz, n, s, e, w, isBridge, isSpawn, isGate });
  }
}

export function getAllRoadCells(): RoadCell[] {
  ensureRoadCache();
  return _roadCellCache;
}

export function isRiverCell(gx: number, gz: number): boolean {
  return RIVER_COLS.includes(gx) && gz >= 0 && gz < GRID_H;
}

export function isRoadCell(gx: number, gz: number): boolean {
  ensureRoadCache();
  return _roadCellSet.has(`${gx},${gz}`);
}

function projectToSegment(
  px: number,
  pz: number,
  a: GridPoint,
  b: GridPoint,
): { gx: number; gz: number; dist: number } {
  const dx = b.gx - a.gx;
  const dz = b.gz - a.gz;
  const lenSq = dx * dx + dz * dz;
  let t = 0;
  if (lenSq > 0) {
    t = Math.max(0, Math.min(1, ((px - a.gx) * dx + (pz - a.gz) * dz) / lenSq));
  }
  const gx = a.gx + dx * t;
  const gz = a.gz + dz * t;
  return { gx, gz, dist: Math.hypot(px - gx, pz - gz) };
}

export function getNearestRoadPoint(
  gx: number,
  gz: number,
  maxRadius = RALLY_RADIUS,
): { gx: number; gz: number; dist: number } | null {
  let best: { gx: number; gz: number; dist: number } | null = null;
  for (const pts of [WAYPOINTS_LANE_A, WAYPOINTS_LANE_B]) {
    for (let i = 1; i < pts.length; i++) {
      const p = projectToSegment(gx, gz, pts[i - 1], pts[i]);
      if (!best || p.dist < best.dist) {
        best = p;
      }
    }
  }
  if (!best || best.dist > maxRadius) return null;
  return best;
}

export function isValidRallyPoint(
  slotIdx: number,
  gx: number,
  gz: number,
): { gx: number; gz: number } | null {
  const slot = BUILD_SLOTS[slotIdx];
  if (!slot) return null;
  if (Math.hypot(gx - slot.gx, gz - slot.gz) > RALLY_RADIUS) return null;
  const snapped = getNearestRoadPoint(gx, gz, 0.9);
  if (!snapped) return null;
  if (Math.hypot(snapped.gx - slot.gx, snapped.gz - slot.gz) > RALLY_RADIUS) return null;
  return { gx: snapped.gx, gz: snapped.gz };
}

export function getSlotDefaultRally(slotIdx: number): GridPoint {
  const slot = BUILD_SLOTS[slotIdx];
  if (!slot) return { gx: CONFLUENCE_POS.gx, gz: CONFLUENCE_POS.gz };
  const p = getNearestRoadPoint(slot.gx, slot.gz, 10);
  if (p) return { gx: p.gx, gz: p.gz };
  return { gx: CONFLUENCE_POS.gx, gz: CONFLUENCE_POS.gz };
}

export function gridDist(a: GridPoint, b: GridPoint): number {
  return Math.hypot(a.gx - b.gx, a.gz - b.gz);
}

export function gridDistSq(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx;
  const dz = az - bz;
  return dx * dx + dz * dz;
}
