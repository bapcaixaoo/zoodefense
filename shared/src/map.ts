export const GRID_W = 22;
export const GRID_H = 16;
export const TILE_SIZE = 2.0;

export const WORLD_W = GRID_W * TILE_SIZE; // 44
export const WORLD_H = GRID_H * TILE_SIZE; // 32

export const RALLY_RADIUS = 4.5;
export const SYNERGY_RADIUS = 3.2;
export const SYNC_ULT_RADIUS = 4.5;

export const RIVER_COLS: readonly number[] = [6, 7];

export interface GridPoint {
  gx: number;
  gz: number;
}

export interface WorldPoint {
  x: number;
  z: number;
}

export const SPAWN_LANE_A: GridPoint = { gx: 1, gz: 3 };
export const SPAWN_LANE_B: GridPoint = { gx: 1, gz: 13 };
export const CONFLUENCE_POS: GridPoint = { gx: 12, gz: 8 };
export const GATE_POS: GridPoint = { gx: 20, gz: 8 };

/**
 * Orthogonal waypoints in grid units.
 * Lane A length: 3 + 2 + 8 + 3 + 2 + 1 + 3 + 1 + 3 = 26.0 cells
 * Lane B length: 3 + 2 + 8 + 3 + 2 + 1 + 3 + 1 + 3 = 26.0 cells
 */
export const WAYPOINTS_LANE_A: readonly GridPoint[] = [
  { gx: 1, gz: 3 },
  { gx: 4, gz: 3 },
  { gx: 4, gz: 5 },
  { gx: 12, gz: 5 },
  { gx: 12, gz: 8 },
  { gx: 14, gz: 8 },
  { gx: 14, gz: 7 },
  { gx: 17, gz: 7 },
  { gx: 17, gz: 8 },
  { gx: 20, gz: 8 },
];

export const WAYPOINTS_LANE_B: readonly GridPoint[] = [
  { gx: 1, gz: 13 },
  { gx: 4, gz: 13 },
  { gx: 4, gz: 11 },
  { gx: 12, gz: 11 },
  { gx: 12, gz: 8 },
  { gx: 14, gz: 8 },
  { gx: 14, gz: 7 },
  { gx: 17, gz: 7 },
  { gx: 17, gz: 8 },
  { gx: 20, gz: 8 },
];

export const LANE_LENGTH_A = 26.0;
export const LANE_LENGTH_B = 26.0;

export function polylineLength(pts: readonly GridPoint[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    len += Math.hypot(pts[i].gx - pts[i - 1].gx, pts[i].gz - pts[i - 1].gz);
  }
  return len;
}

export function gridToWorld(gx: number, gz: number): WorldPoint {
  return {
    x: (gx - 10.5) * TILE_SIZE,
    z: (gz - 7.5) * TILE_SIZE,
  };
}

export function worldToGrid(x: number, z: number): GridPoint {
  return {
    gx: x / TILE_SIZE + 10.5,
    gz: z / TILE_SIZE + 7.5,
  };
}

export function sampleLaneGrid(
  lane: 0 | 1,
  progress01: number,
): { gx: number; gz: number; yaw: number } {
  const pts = lane === 0 ? WAYPOINTS_LANE_A : WAYPOINTS_LANE_B;
  const clamped = Math.max(0, Math.min(1, progress01));
  const totalLen = lane === 0 ? LANE_LENGTH_A : LANE_LENGTH_B;
  let distLeft = clamped * totalLen;

  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b.gx - a.gx;
    const dz = b.gz - a.gz;
    const segLen = Math.hypot(dx, dz);
    if (distLeft <= segLen || i === pts.length - 1) {
      const t = segLen > 0 ? Math.max(0, Math.min(1, distLeft / segLen)) : 0;
      const gx = a.gx + dx * t;
      const gz = a.gz + dz * t;
      const yaw = Math.atan2(dx, dz);
      return { gx, gz, yaw };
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
 * 24 fixed build slots:
 * - A1..A8 (north, P1 suggested)
 * - B1..B8 (south, P2 suggested)
 * - C1..C8 (center confluence, paired 2.0 cells apart for Co-op Synergy <= 3.2)
 */
export const BUILD_SLOTS: readonly BuildSlot[] = [
  // North (Lane A)
  { idx: 0, id: 'A1', gx: 2, gz: 2, zone: 'north' },
  { idx: 1, id: 'A2', gx: 4, gz: 2, zone: 'north' },
  { idx: 2, id: 'A3', gx: 2, gz: 4, zone: 'north' },
  { idx: 3, id: 'A4', gx: 4, gz: 6, zone: 'north' },
  { idx: 4, id: 'A5', gx: 8, gz: 4, zone: 'north' },
  { idx: 5, id: 'A6', gx: 10, gz: 4, zone: 'north' },
  { idx: 6, id: 'A7', gx: 8, gz: 6, zone: 'north' },
  { idx: 7, id: 'A8', gx: 10, gz: 6, zone: 'north' },

  // South (Lane B)
  { idx: 8, id: 'B1', gx: 2, gz: 14, zone: 'south' },
  { idx: 9, id: 'B2', gx: 4, gz: 14, zone: 'south' },
  { idx: 10, id: 'B3', gx: 2, gz: 12, zone: 'south' },
  { idx: 11, id: 'B4', gx: 4, gz: 10, zone: 'south' },
  { idx: 12, id: 'B5', gx: 8, gz: 12, zone: 'south' },
  { idx: 13, id: 'B6', gx: 10, gz: 12, zone: 'south' },
  { idx: 14, id: 'B7', gx: 8, gz: 10, zone: 'south' },
  { idx: 15, id: 'B8', gx: 10, gz: 10, zone: 'south' },

  // Center Confluence (4 pairs spaced exactly 2.0 cells apart)
  { idx: 16, id: 'C1', gx: 10, gz: 7, zone: 'center' },
  { idx: 17, id: 'C2', gx: 10, gz: 9, zone: 'center' },
  { idx: 18, id: 'C3', gx: 13, gz: 6, zone: 'center' },
  { idx: 19, id: 'C4', gx: 15, gz: 6, zone: 'center' },
  { idx: 20, id: 'C5', gx: 13, gz: 9, zone: 'center' },
  { idx: 21, id: 'C6', gx: 15, gz: 9, zone: 'center' },
  { idx: 22, id: 'C7', gx: 18, gz: 7, zone: 'center' },
  { idx: 23, id: 'C8', gx: 18, gz: 9, zone: 'center' },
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

export function getAllRoadCells(): RoadCell[] {
  const key = (gx: number, gz: number) => `${gx},${gz}`;
  const set = new Set<string>();

  const addLine = (a: GridPoint, b: GridPoint) => {
    const dx = Math.sign(b.gx - a.gx);
    const dz = Math.sign(b.gz - a.gz);
    let x = a.gx;
    let z = a.gz;
    set.add(key(x, z));
    while (x !== b.gx || z !== b.gz) {
      x += dx;
      z += dz;
      set.add(key(x, z));
    }
  };

  for (const pts of [WAYPOINTS_LANE_A, WAYPOINTS_LANE_B]) {
    for (let i = 1; i < pts.length; i++) addLine(pts[i - 1], pts[i]);
  }

  const cells: RoadCell[] = [];
  for (const k of set) {
    const [gx, gz] = k.split(',').map(Number);
    const n = set.has(key(gx, gz - 1));
    const s = set.has(key(gx, gz + 1));
    const e = set.has(key(gx + 1, gz));
    const w = set.has(key(gx - 1, gz));
    const isBridge = RIVER_COLS.includes(gx);
    const isSpawn =
      (gx === SPAWN_LANE_A.gx && gz === SPAWN_LANE_A.gz) ||
      (gx === SPAWN_LANE_B.gx && gz === SPAWN_LANE_B.gz);
    const isGate = gx === GATE_POS.gx && gz === GATE_POS.gz;
    cells.push({ gx, gz, n, s, e, w, isBridge, isSpawn, isGate });
  }
  return cells;
}

export function isRiverCell(gx: number, gz: number): boolean {
  return RIVER_COLS.includes(gx) && gz >= 0 && gz < GRID_H;
}

export function isRoadCell(gx: number, gz: number): boolean {
  return getAllRoadCells().some((c) => c.gx === gx && c.gz === gz);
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
