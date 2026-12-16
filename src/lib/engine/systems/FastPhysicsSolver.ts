import { EngineBase } from "../EngineBase";
import { BaseEffect } from "../objects/BaseEffect";
import { BaseGround } from "../objects/BaseGround";
import { Booster } from "../objects/Booster";
import { Curve } from "../objects/Curve";
import { Entity } from "../objects/Entity";
import { Line } from "../objects/Line";

const CORRECTION_NUMBER = EngineBase.DEFAULT_CORRECTION_NUMBER;
const FRICTION_STRENGTH = EngineBase.DEFAULT_FRICTION_STRENGTH;
const TWO_PI = Math.PI * 2;
const HASH_X = 92837111;
const HASH_Y = 689287499;
const MAX_DIRECT_GRID_CELLS = 65536;

function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

function normalizeAngleFast(angle: number): number {
  const m = angle % TWO_PI;
  return m < 0 ? m + TWO_PI : m;
}

/**
 * High-performance Structure-of-Arrays (SoA) PBD physics solver.
 *
 * Key architectural optimizations:
 * 1. Flat TypedArray SoA layout for all entity state (cache-coherent, zero GC).
 * 2. Hybrid Broadphase:
 *    - Primary: Row-major padded direct 2D counting-sort grid with a 2-slice
 *      contiguous half-stencil scan (same-cell+right and 3-cell bottom row are
 *      scanned as two contiguous memory slices — zero hashing, zero collisions,
 *      zero bounds checks).
 *    - Fallback (huge sparse worlds): Sparse-active-bucket counting-sort hash
 *      grid with O(active_cells) traversal and reset.
 *    - Two-tier outlier handling for extreme radius variance.
 * 3. Cached flat static geometry (Lines, Curves with precomputed arc angles,
 *    Boosters) with dirty-checking and integer-stamped spatial grid.
 * 4. Small monomorphic helper kernels tuned for V8 TurboFan optimization.
 */
export class FastPhysicsSolver {
  // Entity SoA buffers
  private capacity = 0;
  private px = new Float64Array(0);
  private py = new Float64Array(0);
  private ppx = new Float64Array(0);
  private ppy = new Float64Array(0);
  private vx = new Float64Array(0);
  private vy = new Float64Array(0);
  private rad = new Float64Array(0);
  private mass = new Float64Array(0);
  private invMass = new Float64Array(0);
  private stiff = new Float64Array(0);

  // Direct 2D grid buffers (primary fast path)
  private directCap = 0;
  private directCount = new Int32Array(0);
  private directStart = new Int32Array(0);
  private directCursor = new Int32Array(0);
  private entityCellIdx = new Int32Array(0);

  // Sparse-active-bucket hash grid buffers (fallback for huge sparse worlds)
  private tableSize = 0;
  private cellCount = new Int32Array(0);
  private cellStart = new Int32Array(0);
  private cellEnd = new Int32Array(0);
  private cellCursor = new Int32Array(0);
  private activeBuckets = new Int32Array(0);
  private entityCellX = new Int32Array(0);
  private entityCellY = new Int32Array(0);
  private entityHash = new Int32Array(0);
  private sortedIndices = new Int32Array(0);
  private largeIndices = new Int32Array(0);

  // Entity ID -> dense index cache (invalidated when entity array changes)
  private cachedEntitiesRef: Entity[] | null = null;
  private cachedEntitiesLen = -1;
  private entityIdToIndex = new Map<string, number>();

  // Pre-flattened Line ground buffers
  private lineCount = 0;
  private lineCap = 0;
  private lineAx = new Float64Array(0);
  private lineAy = new Float64Array(0);
  private lineBx = new Float64Array(0);
  private lineBy = new Float64Array(0);
  private lineDx = new Float64Array(0);
  private lineDy = new Float64Array(0);
  private lineInvLenSq = new Float64Array(0);
  private lineHalfW = new Float64Array(0);
  private lineMinX = new Float64Array(0);
  private lineMinY = new Float64Array(0);
  private lineMaxX = new Float64Array(0);
  private lineMaxY = new Float64Array(0);

  // Pre-flattened Curve ground buffers
  private curveCount = 0;
  private curveCap = 0;
  private curveCx = new Float64Array(0);
  private curveCy = new Float64Array(0);
  private curveR = new Float64Array(0);
  private curveSx = new Float64Array(0);
  private curveSy = new Float64Array(0);
  private curveEx = new Float64Array(0);
  private curveEy = new Float64Array(0);
  private curveStartAng = new Float64Array(0);
  private curveEndAng = new Float64Array(0);
  private curveIsCw = new Uint8Array(0);
  private curveHalfW = new Float64Array(0);
  private curveMinX = new Float64Array(0);
  private curveMinY = new Float64Array(0);
  private curveMaxX = new Float64Array(0);
  private curveMaxY = new Float64Array(0);

  // Ground spatial hash (used when total grounds > 12)
  private groundGridBuilt = false;
  private groundGridInvCell = 1 / 128;
  private groundTableSize = 0;
  private groundCellCount = new Int32Array(0);
  private groundCellStart = new Int32Array(0);
  private groundCellCursor = new Int32Array(0);
  private groundCellEntries = new Int32Array(0);
  private groundStamp = new Int32Array(0);
  private groundQueryStamp = 0;

  // Pre-flattened Booster effect buffers
  private boosterCount = 0;
  private boosterCap = 0;
  private boosterCx = new Float64Array(0);
  private boosterCy = new Float64Array(0);
  private boosterHalfW = new Float64Array(0);
  private boosterHalfH = new Float64Array(0);
  private boosterVx = new Float64Array(0);
  private boosterVy = new Float64Array(0);

  // Fallback lists for future/custom BaseGround & BaseEffect subclasses
  private customGrounds: BaseGround[] = [];
  private customEffects: BaseEffect[] = [];

  // Scratch buffers for group damping (zero alloc)
  private groupIdxBuf = new Int32Array(0);
  private groupRxBuf = new Float64Array(0);
  private groupRyBuf = new Float64Array(0);

  private ensureEntityCapacity(n: number): void {
    if (n <= this.capacity) return;
    const cap = nextPow2(Math.max(64, n));
    this.capacity = cap;
    this.px = new Float64Array(cap);
    this.py = new Float64Array(cap);
    this.ppx = new Float64Array(cap);
    this.ppy = new Float64Array(cap);
    this.vx = new Float64Array(cap);
    this.vy = new Float64Array(cap);
    this.rad = new Float64Array(cap);
    this.mass = new Float64Array(cap);
    this.invMass = new Float64Array(cap);
    this.stiff = new Float64Array(cap);
    this.entityCellIdx = new Int32Array(cap);
    this.entityCellX = new Int32Array(cap);
    this.entityCellY = new Int32Array(cap);
    this.entityHash = new Int32Array(cap);
    this.sortedIndices = new Int32Array(cap);
    this.largeIndices = new Int32Array(cap);
    this.activeBuckets = new Int32Array(cap);
  }

  private ensureDirectCapacity(totalCells: number): void {
    if (totalCells <= this.directCap) return;
    const cap = nextPow2(Math.max(256, totalCells));
    this.directCap = cap;
    this.directCount = new Int32Array(cap);
    this.directStart = new Int32Array(cap + 1);
    this.directCursor = new Int32Array(cap);
  }

  private ensureTableCapacity(n: number): void {
    const needed = nextPow2(Math.max(256, n * 2));
    if (needed <= this.tableSize) return;
    this.tableSize = needed;
    this.cellCount = new Int32Array(needed);
    this.cellStart = new Int32Array(needed);
    this.cellEnd = new Int32Array(needed);
    this.cellCursor = new Int32Array(needed);
  }

  private ensureLineCapacity(n: number): void {
    if (n <= this.lineCap) return;
    const cap = nextPow2(Math.max(16, n));
    this.lineCap = cap;
    this.lineAx = new Float64Array(cap);
    this.lineAy = new Float64Array(cap);
    this.lineBx = new Float64Array(cap);
    this.lineBy = new Float64Array(cap);
    this.lineDx = new Float64Array(cap);
    this.lineDy = new Float64Array(cap);
    this.lineInvLenSq = new Float64Array(cap);
    this.lineHalfW = new Float64Array(cap);
    this.lineMinX = new Float64Array(cap);
    this.lineMinY = new Float64Array(cap);
    this.lineMaxX = new Float64Array(cap);
    this.lineMaxY = new Float64Array(cap);
  }

  private ensureCurveCapacity(n: number): void {
    if (n <= this.curveCap) return;
    const cap = nextPow2(Math.max(16, n));
    this.curveCap = cap;
    this.curveCx = new Float64Array(cap);
    this.curveCy = new Float64Array(cap);
    this.curveR = new Float64Array(cap);
    this.curveSx = new Float64Array(cap);
    this.curveSy = new Float64Array(cap);
    this.curveEx = new Float64Array(cap);
    this.curveEy = new Float64Array(cap);
    this.curveStartAng = new Float64Array(cap);
    this.curveEndAng = new Float64Array(cap);
    this.curveIsCw = new Uint8Array(cap);
    this.curveHalfW = new Float64Array(cap);
    this.curveMinX = new Float64Array(cap);
    this.curveMinY = new Float64Array(cap);
    this.curveMaxX = new Float64Array(cap);
    this.curveMaxY = new Float64Array(cap);
  }

  private ensureBoosterCapacity(n: number): void {
    if (n <= this.boosterCap) return;
    const cap = nextPow2(Math.max(16, n));
    this.boosterCap = cap;
    this.boosterCx = new Float64Array(cap);
    this.boosterCy = new Float64Array(cap);
    this.boosterHalfW = new Float64Array(cap);
    this.boosterHalfH = new Float64Array(cap);
    this.boosterVx = new Float64Array(cap);
    this.boosterVy = new Float64Array(cap);
  }

  private ensureGroupScratch(n: number): void {
    if (n <= this.groupIdxBuf.length) return;
    const cap = nextPow2(Math.max(32, n));
    this.groupIdxBuf = new Int32Array(cap);
    this.groupRxBuf = new Float64Array(cap);
    this.groupRyBuf = new Float64Array(cap);
  }

  private syncGrounds(grounds: BaseGround[]): void {
    const gLen = grounds.length;
    this.customGrounds.length = 0;
    if (gLen === 0) {
      this.lineCount = 0;
      this.curveCount = 0;
      this.groundGridBuilt = false;
      return;
    }

    let lCount = 0;
    let cCount = 0;
    for (let i = 0; i < gLen; i++) {
      const g = grounds[i];
      if (g instanceof Line) lCount++;
      else if (g instanceof Curve) cCount++;
      else this.customGrounds.push(g);
    }

    this.ensureLineCapacity(lCount);
    this.ensureCurveCapacity(cCount);

    let li = 0;
    let ci = 0;
    let changed = lCount !== this.lineCount || cCount !== this.curveCount || !this.groundGridBuilt;

    for (let i = 0; i < gLen; i++) {
      const g = grounds[i];
      if (g instanceof Line) {
        const ax = g.start.x;
        const ay = g.start.y;
        const bx = g.end.x;
        const by = g.end.y;
        const hw = g.width * 0.5;
        if (
          changed ||
          this.lineAx[li] !== ax ||
          this.lineAy[li] !== ay ||
          this.lineBx[li] !== bx ||
          this.lineBy[li] !== by ||
          this.lineHalfW[li] !== hw
        ) {
          changed = true;
          const dx = bx - ax;
          const dy = by - ay;
          const lenSq = dx * dx + dy * dy;
          this.lineAx[li] = ax;
          this.lineAy[li] = ay;
          this.lineBx[li] = bx;
          this.lineBy[li] = by;
          this.lineDx[li] = dx;
          this.lineDy[li] = dy;
          this.lineInvLenSq[li] = lenSq > 0 ? 1 / lenSq : 0;
          this.lineHalfW[li] = hw;
          this.lineMinX[li] = (ax < bx ? ax : bx) - hw;
          this.lineMinY[li] = (ay < by ? ay : by) - hw;
          this.lineMaxX[li] = (ax > bx ? ax : bx) + hw;
          this.lineMaxY[li] = (ay > by ? ay : by) + hw;
        }
        li++;
      } else if (g instanceof Curve) {
        const sx = g.start.x;
        const sy = g.start.y;
        const mx = g.middle.x;
        const my = g.middle.y;
        const ex = g.end.x;
        const ey = g.end.y;
        const hw = g.width * 0.5;
        const cx = g.center.x;
        const cy = g.center.y;
        const r = g.radius;
        if (
          changed ||
          this.curveSx[ci] !== sx ||
          this.curveSy[ci] !== sy ||
          this.curveEx[ci] !== ex ||
          this.curveEy[ci] !== ey ||
          this.curveCx[ci] !== cx ||
          this.curveCy[ci] !== cy ||
          this.curveHalfW[ci] !== hw
        ) {
          changed = true;
          this.curveCx[ci] = cx;
          this.curveCy[ci] = cy;
          this.curveR[ci] = r;
          this.curveSx[ci] = sx;
          this.curveSy[ci] = sy;
          this.curveEx[ci] = ex;
          this.curveEy[ci] = ey;
          this.curveHalfW[ci] = hw;

          const startAngle = normalizeAngleFast(Math.atan2(sy - cy, sx - cx));
          const midAngle = normalizeAngleFast(Math.atan2(my - cy, mx - cx));
          const endAngle = normalizeAngleFast(Math.atan2(ey - cy, ex - cx));
          const isCw =
            startAngle > endAngle
              ? midAngle > startAngle || midAngle < endAngle
              : midAngle > startAngle && midAngle < endAngle;

          this.curveStartAng[ci] = startAngle;
          this.curveEndAng[ci] = endAngle;
          this.curveIsCw[ci] = isCw ? 1 : 0;

          let minX = sx < mx ? sx : mx;
          if (ex < minX) minX = ex;
          let minY = sy < my ? sy : my;
          if (ey < minY) minY = ey;
          let maxX = sx > mx ? sx : mx;
          if (ex > maxX) maxX = ex;
          let maxY = sy > my ? sy : my;
          if (ey > maxY) maxY = ey;

          this.curveMinX[ci] = minX - hw;
          this.curveMinY[ci] = minY - hw;
          this.curveMaxX[ci] = maxX + hw;
          this.curveMaxY[ci] = maxY + hw;
        }
        ci++;
      }
    }

    this.lineCount = lCount;
    this.curveCount = cCount;

    const total = lCount + cCount;
    if (total <= 12) {
      this.groundGridBuilt = true;
      return;
    }

    if (!changed) return;

    const invCell = this.groundGridInvCell;
    const tSize = nextPow2(Math.max(128, total * 8));
    const tMask = tSize - 1;
    if (this.groundTableSize !== tSize) {
      this.groundTableSize = tSize;
      this.groundCellCount = new Int32Array(tSize);
      this.groundCellStart = new Int32Array(tSize + 1);
      this.groundCellCursor = new Int32Array(tSize);
    } else {
      this.groundCellCount.fill(0);
    }

    if (this.groundStamp.length < total) {
      this.groundStamp = new Int32Array(nextPow2(total));
    }

    const counts = this.groundCellCount;
    let totalEntries = 0;

    for (let i = 0; i < lCount; i++) {
      const x0 = Math.floor(this.lineMinX[i] * invCell);
      const y0 = Math.floor(this.lineMinY[i] * invCell);
      const x1 = Math.floor(this.lineMaxX[i] * invCell);
      const y1 = Math.floor(this.lineMaxY[i] * invCell);
      for (let y = y0; y <= y1; y++) {
        const hy = Math.imul(y, HASH_Y);
        for (let x = x0; x <= x1; x++) {
          const h = (Math.imul(x, HASH_X) ^ hy) & tMask;
          counts[h]++;
          totalEntries++;
        }
      }
    }

    for (let i = 0; i < cCount; i++) {
      const x0 = Math.floor(this.curveMinX[i] * invCell);
      const y0 = Math.floor(this.curveMinY[i] * invCell);
      const x1 = Math.floor(this.curveMaxX[i] * invCell);
      const y1 = Math.floor(this.curveMaxY[i] * invCell);
      for (let y = y0; y <= y1; y++) {
        const hy = Math.imul(y, HASH_Y);
        for (let x = x0; x <= x1; x++) {
          const h = (Math.imul(x, HASH_X) ^ hy) & tMask;
          counts[h]++;
          totalEntries++;
        }
      }
    }

    if (this.groundCellEntries.length < totalEntries) {
      this.groundCellEntries = new Int32Array(nextPow2(Math.max(64, totalEntries)));
    }

    let sum = 0;
    const starts = this.groundCellStart;
    const cursors = this.groundCellCursor;
    for (let h = 0; h < tSize; h++) {
      starts[h] = sum;
      cursors[h] = sum;
      sum += counts[h];
    }
    starts[tSize] = sum;

    const entries = this.groundCellEntries;
    for (let i = 0; i < lCount; i++) {
      const x0 = Math.floor(this.lineMinX[i] * invCell);
      const y0 = Math.floor(this.lineMinY[i] * invCell);
      const x1 = Math.floor(this.lineMaxX[i] * invCell);
      const y1 = Math.floor(this.lineMaxY[i] * invCell);
      for (let y = y0; y <= y1; y++) {
        const hy = Math.imul(y, HASH_Y);
        for (let x = x0; x <= x1; x++) {
          const h = (Math.imul(x, HASH_X) ^ hy) & tMask;
          entries[cursors[h]++] = i;
        }
      }
    }

    for (let i = 0; i < cCount; i++) {
      const x0 = Math.floor(this.curveMinX[i] * invCell);
      const y0 = Math.floor(this.curveMinY[i] * invCell);
      const x1 = Math.floor(this.curveMaxX[i] * invCell);
      const y1 = Math.floor(this.curveMaxY[i] * invCell);
      const encoded = -(i + 1);
      for (let y = y0; y <= y1; y++) {
        const hy = Math.imul(y, HASH_Y);
        for (let x = x0; x <= x1; x++) {
          const h = (Math.imul(x, HASH_X) ^ hy) & tMask;
          entries[cursors[h]++] = encoded;
        }
      }
    }

    this.groundGridBuilt = true;
  }

  private syncBoosters(effects: BaseEffect[]): void {
    this.customEffects.length = 0;
    const eLen = effects.length;
    if (eLen === 0) {
      this.boosterCount = 0;
      return;
    }

    this.ensureBoosterCapacity(eLen);
    let bi = 0;
    for (let i = 0; i < eLen; i++) {
      const eff = effects[i];
      if (eff instanceof Booster) {
        this.boosterCx[bi] = (eff.start.x + eff.end.x) * 0.5;
        this.boosterCy[bi] = (eff.start.y + eff.end.y) * 0.5;
        this.boosterHalfW[bi] = Math.abs(eff.start.x - eff.end.x) * 0.5;
        this.boosterHalfH[bi] = Math.abs(eff.start.y - eff.end.y) * 0.5;
        this.boosterVx[bi] = eff.velocity.x;
        this.boosterVy[bi] = eff.velocity.y;
        bi++;
      } else {
        this.customEffects.push(eff);
      }
    }
    this.boosterCount = bi;
  }

  /**
   * Primary broadphase: 2-Slice Contiguous Half-Stencil over a padded row-major
   * direct 2D grid. Zero hashing, zero cell-coord verification, zero bounds checks.
   */
  private solveEntityCollisionsDirect(
    n: number,
    minCx: number,
    minCy: number,
    paddedW: number,
    totalCells: number,
    invCell: number,
    hasLargeOutliers: boolean,
    halfCell: number
  ): number {
    this.ensureDirectCapacity(totalCells);

    const px = this.px;
    const py = this.py;
    const rad = this.rad;
    const invMass = this.invMass;
    const stiff = this.stiff;
    const counts = this.directCount;
    const starts = this.directStart;
    const cursors = this.directCursor;
    const cellIdxArr = this.entityCellIdx;
    const sorted = this.sortedIndices;
    const largeIdx = this.largeIndices;
    const eHash = this.entityHash;

    counts.fill(0, 0, totalCells);
    let largeCount = 0;

    // Count pass (offset by +1 in x and y for 1-cell empty border padding)
    const ox = 1 - minCx;
    const oy = 1 - minCy;

    if (!hasLargeOutliers) {
      for (let i = 0; i < n; i++) {
        const gx = Math.floor(px[i] * invCell) + ox;
        const gy = Math.floor(py[i] * invCell) + oy;
        const c = gy * paddedW + gx;
        cellIdxArr[i] = c;
        counts[c]++;
      }
    } else {
      for (let i = 0; i < n; i++) {
        if (rad[i] > halfCell) {
          largeIdx[largeCount++] = i;
          cellIdxArr[i] = -1;
          eHash[i] = -1;
        } else {
          const gx = Math.floor(px[i] * invCell) + ox;
          const gy = Math.floor(py[i] * invCell) + oy;
          const c = gy * paddedW + gx;
          cellIdxArr[i] = c;
          eHash[i] = 0;
          counts[c]++;
        }
      }
    }

    // Prefix sum
    let sum = 0;
    for (let c = 0; c < totalCells; c++) {
      starts[c] = sum;
      cursors[c] = sum;
      sum += counts[c];
    }
    starts[totalCells] = sum;

    // Scatter
    if (!hasLargeOutliers) {
      for (let i = 0; i < n; i++) {
        sorted[cursors[cellIdxArr[i]]++] = i;
      }
    } else {
      for (let i = 0; i < n; i++) {
        const c = cellIdxArr[i];
        if (c >= 0) {
          sorted[cursors[c]++] = i;
        }
      }
    }

    // 2-Slice Contiguous Half-Stencil Collision Pass
    for (let c = paddedW + 1; c < totalCells - paddedW - 1; c++) {
      const cStart = starts[c];
      const cEnd = starts[c + 1];
      if (cStart === cEnd) continue;

      const rightEnd = starts[c + 2];
      const botStart = starts[c + paddedW - 1];
      const botEnd = starts[c + paddedW + 2];

      for (let k1 = cStart; k1 < cEnd; k1++) {
        const i = sorted[k1];
        const sInvM = invMass[i];
        const sR = rad[i];
        const sStiff = stiff[i];
        let spx = px[i];
        let spy = py[i];

        // Slice 1: same cell (k2 > k1) + right neighbor (gx+1, gy)
        for (let k2 = k1 + 1; k2 < rightEnd; k2++) {
          const j = sorted[k2];
          const tInvM = invMass[j];
          const totalInvMass = sInvM + tInvM;
          if (totalInvMass === 0) continue;

          const diffX = px[j] - spx;
          const totalRadius = sR + rad[j];
          if (diffX >= totalRadius || diffX <= -totalRadius) continue;

          const diffY = py[j] - spy;
          if (diffY >= totalRadius || diffY <= -totalRadius) continue;

          const distSq = diffX * diffX + diffY * diffY;
          if (distSq > totalRadius * totalRadius) continue;

          const dist = Math.sqrt(distSq);
          const move =
            ((dist - totalRadius) / (dist * totalInvMass + CORRECTION_NUMBER)) *
            sStiff;
          const corrX = diffX * move;
          const corrY = diffY * move;

          spx += corrX * sInvM;
          spy += corrY * sInvM;
          px[j] -= corrX * tInvM;
          py[j] -= corrY * tInvM;
        }

        // Slice 2: bottom-left + bottom + bottom-right (gx-1..gx+1, gy+1)
        for (let k2 = botStart; k2 < botEnd; k2++) {
          const j = sorted[k2];
          const tInvM = invMass[j];
          const totalInvMass = sInvM + tInvM;
          if (totalInvMass === 0) continue;

          const diffX = px[j] - spx;
          const totalRadius = sR + rad[j];
          if (diffX >= totalRadius || diffX <= -totalRadius) continue;

          const diffY = py[j] - spy;
          if (diffY >= totalRadius || diffY <= -totalRadius) continue;

          const distSq = diffX * diffX + diffY * diffY;
          if (distSq > totalRadius * totalRadius) continue;

          const dist = Math.sqrt(distSq);
          const move =
            ((dist - totalRadius) / (dist * totalInvMass + CORRECTION_NUMBER)) *
            sStiff;
          const corrX = diffX * move;
          const corrY = diffY * move;

          spx += corrX * sInvM;
          spy += corrY * sInvM;
          px[j] -= corrX * tInvM;
          py[j] -= corrY * tInvM;
        }

        px[i] = spx;
        py[i] = spy;
      }
    }

    return largeCount;
  }

  private solvePairRange(
    i: number,
    bStart: number,
    bEnd: number,
    nx: number,
    ny: number
  ): void {
    const px = this.px;
    const py = this.py;
    const rad = this.rad;
    const invMass = this.invMass;
    const stiff = this.stiff;
    const sorted = this.sortedIndices;
    const eCellX = this.entityCellX;
    const eCellY = this.entityCellY;

    const sInvM = invMass[i];
    const sR = rad[i];
    const sStiff = stiff[i];
    let spx = px[i];
    let spy = py[i];

    for (let k = bStart; k < bEnd; k++) {
      const j = sorted[k];
      if (eCellX[j] !== nx || eCellY[j] !== ny) continue;

      const tInvM = invMass[j];
      const totalInvMass = sInvM + tInvM;
      if (totalInvMass === 0) continue;

      const diffX = px[j] - spx;
      const totalRadius = sR + rad[j];
      if (diffX >= totalRadius || diffX <= -totalRadius) continue;

      const diffY = py[j] - spy;
      if (diffY >= totalRadius || diffY <= -totalRadius) continue;

      const distSq = diffX * diffX + diffY * diffY;
      if (distSq > totalRadius * totalRadius) continue;

      const dist = Math.sqrt(distSq);
      const move =
        ((dist - totalRadius) / (dist * totalInvMass + CORRECTION_NUMBER)) *
        sStiff;
      const corrX = diffX * move;
      const corrY = diffY * move;

      spx += corrX * sInvM;
      spy += corrY * sInvM;
      px[j] -= corrX * tInvM;
      py[j] -= corrY * tInvM;
    }

    px[i] = spx;
    py[i] = spy;
  }

  private solveEntityCollisionsHashed(
    n: number,
    invCell: number,
    hasLargeOutliers: boolean,
    halfCell: number
  ): number {
    this.ensureTableCapacity(n);

    const px = this.px;
    const py = this.py;
    const rad = this.rad;
    const tMask = this.tableSize - 1;
    const counts = this.cellCount;
    const starts = this.cellStart;
    const ends = this.cellEnd;
    const cursors = this.cellCursor;
    const active = this.activeBuckets;
    const eCellX = this.entityCellX;
    const eCellY = this.entityCellY;
    const eHash = this.entityHash;
    const largeIdx = this.largeIndices;
    const sorted = this.sortedIndices;

    let activeCount = 0;
    let largeCount = 0;

    if (!hasLargeOutliers) {
      for (let i = 0; i < n; i++) {
        const cx = Math.floor(px[i] * invCell);
        const cy = Math.floor(py[i] * invCell);
        const h = (Math.imul(cx, HASH_X) ^ Math.imul(cy, HASH_Y)) & tMask;
        eCellX[i] = cx;
        eCellY[i] = cy;
        eHash[i] = h;
        const c = counts[h];
        if (c === 0) active[activeCount++] = h;
        counts[h] = c + 1;
      }
    } else {
      for (let i = 0; i < n; i++) {
        if (rad[i] > halfCell) {
          largeIdx[largeCount++] = i;
          eHash[i] = -1;
        } else {
          const cx = Math.floor(px[i] * invCell);
          const cy = Math.floor(py[i] * invCell);
          const h = (Math.imul(cx, HASH_X) ^ Math.imul(cy, HASH_Y)) & tMask;
          eCellX[i] = cx;
          eCellY[i] = cy;
          eHash[i] = h;
          const c = counts[h];
          if (c === 0) active[activeCount++] = h;
          counts[h] = c + 1;
        }
      }
    }

    let sum = 0;
    for (let a = 0; a < activeCount; a++) {
      const h = active[a];
      starts[h] = sum;
      cursors[h] = sum;
      sum += counts[h];
      ends[h] = sum;
    }

    if (!hasLargeOutliers) {
      for (let i = 0; i < n; i++) {
        sorted[cursors[eHash[i]]++] = i;
      }
    } else {
      for (let i = 0; i < n; i++) {
        const h = eHash[i];
        if (h >= 0) sorted[cursors[h]++] = i;
      }
    }

    for (let a = 0; a < activeCount; a++) {
      const h = active[a];
      const bStart = starts[h];
      const bEnd = ends[h];

      for (let k1 = bStart; k1 < bEnd; k1++) {
        const i = sorted[k1];
        const cx = eCellX[i];
        const cy = eCellY[i];

        if (k1 + 1 < bEnd) {
          this.solvePairRange(i, k1 + 1, bEnd, cx, cy);
        }

        const hy0 = Math.imul(cy, HASH_Y);
        const hy1 = Math.imul(cy + 1, HASH_Y);

        const h1 = (Math.imul(cx + 1, HASH_X) ^ hy0) & tMask;
        if (counts[h1] !== 0) {
          this.solvePairRange(i, starts[h1], ends[h1], cx + 1, cy);
        }

        const h2 = (Math.imul(cx - 1, HASH_X) ^ hy1) & tMask;
        if (counts[h2] !== 0) {
          this.solvePairRange(i, starts[h2], ends[h2], cx - 1, cy + 1);
        }

        const h3 = (Math.imul(cx, HASH_X) ^ hy1) & tMask;
        if (counts[h3] !== 0) {
          this.solvePairRange(i, starts[h3], ends[h3], cx, cy + 1);
        }

        const h4 = (Math.imul(cx + 1, HASH_X) ^ hy1) & tMask;
        if (counts[h4] !== 0) {
          this.solvePairRange(i, starts[h4], ends[h4], cx + 1, cy + 1);
        }
      }
    }

    for (let a = 0; a < activeCount; a++) {
      counts[active[a]] = 0;
    }

    return largeCount;
  }

  public step(
    entities: Entity[],
    grounds: BaseGround[],
    effects: BaseEffect[],
    groups: string[][],
    pps: number,
    gravity: number,
    friction: number
  ): void {
    const n = entities.length;
    if (n === 0) return;

    const dt = 1 / pps;
    const invDt = pps;

    this.ensureEntityCapacity(n);
    this.syncGrounds(grounds);
    this.syncBoosters(effects);

    const px = this.px;
    const py = this.py;
    const ppx = this.ppx;
    const ppy = this.ppy;
    const vx = this.vx;
    const vy = this.vy;
    const rad = this.rad;
    const mass = this.mass;
    const invMass = this.invMass;
    const stiff = this.stiff;

    const needIdMap =
      this.cachedEntitiesRef !== entities || this.cachedEntitiesLen !== n;
    if (needIdMap) {
      this.entityIdToIndex.clear();
      this.cachedEntitiesRef = entities;
      this.cachedEntitiesLen = n;
    }
    const idMap = this.entityIdToIndex;

    const bCount = this.boosterCount;
    const bCx = this.boosterCx;
    const bCy = this.boosterCy;
    const bHalfW = this.boosterHalfW;
    const bHalfH = this.boosterHalfH;
    const bVx = this.boosterVx;
    const bVy = this.boosterVy;

    let maxRadius = 0;
    let sumRadius = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let hasConnections = false;

    // Phase 1: Sync-in + Apply Booster Effects + Integrate Position + Bounds
    for (let i = 0; i < n; i++) {
      const e = entities[i];
      if (needIdMap) {
        idMap.set(e.id, i);
      }
      if (this.customEffects.length > 0) {
        for (let ce = 0; ce < this.customEffects.length; ce++) {
          this.customEffects[ce].setEffect(e, dt);
        }
      }
      const x = e.position.x;
      const y = e.position.y;
      let evx = e.velocity.x;
      let evy = e.velocity.y;
      const m = e.mass;
      const r = e.diameter * 0.5;

      if (bCount > 0 && m !== 0) {
        for (let b = 0; b < bCount; b++) {
          const dx = x - bCx[b];
          if (dx >= bHalfW[b] || dx <= -bHalfW[b]) continue;
          const dy = y - bCy[b];
          if (dy >= bHalfH[b] || dy <= -bHalfH[b]) continue;
          evx += bVx[b] * dt;
          evy += bVy[b] * dt;
        }
      }

      const nx = x + evx * dt;
      const ny = y + evy * dt;
      ppx[i] = x;
      ppy[i] = y;
      px[i] = nx;
      py[i] = ny;
      vx[i] = evx;
      vy[i] = evy;
      rad[i] = r;
      mass[i] = m;
      invMass[i] = e.invMass;
      stiff[i] = e.stiffness;

      if (nx < minX) minX = nx;
      if (nx > maxX) maxX = nx;
      if (ny < minY) minY = ny;
      if (ny > maxY) maxY = ny;

      if (r > maxRadius) maxRadius = r;
      sumRadius += r;
      if (!hasConnections && e.connection.targets.length > 0) {
        hasConnections = true;
      }
    }

    // Phase 2: Ground Collisions (before entity-entity broadphase)
    const totalGrounds = this.lineCount + this.curveCount;
    const customGroundLen = this.customGrounds.length;
    if (totalGrounds > 0 || customGroundLen > 0) {
      if (customGroundLen > 0) {
        for (let i = 0; i < n; i++) {
          const invM = invMass[i];
          if (invM === 0) continue;
          const e = entities[i];
          e.position.x = px[i];
          e.position.y = py[i];
          for (let cg = 0; cg < customGroundLen; cg++) {
            const g = this.customGrounds[cg];
            const cross = g.solvePosition(e.position);
            const diffX = cross.x - px[i];
            const diffY = cross.y - py[i];
            const minDist = rad[i] + g.width * 0.5;
            const distSq = diffX * diffX + diffY * diffY;
            if (distSq > minDist * minDist) continue;
            const dist = Math.sqrt(distSq);
            const move = ((dist - minDist) / (dist * invM + CORRECTION_NUMBER)) * stiff[i];
            px[i] += diffX * move * invM;
            py[i] += diffY * move * invM;
            e.position.x = px[i];
            e.position.y = py[i];
          }
        }
      }
      if (totalGrounds <= 12) {
        for (let i = 0; i < n; i++) {
          if (invMass[i] !== 0) this.solveGroundsDirect(i);
        }
      } else {
        for (let i = 0; i < n; i++) {
          if (invMass[i] !== 0) this.solveGroundsGrid(i);
        }
      }
      // Refresh bounds only if grounds could have pushed entities outside initial bounds
      for (let i = 0; i < n; i++) {
        const nx = px[i];
        const ny = py[i];
        if (nx < minX) minX = nx;
        if (nx > maxX) maxX = nx;
        if (ny < minY) minY = ny;
        if (ny > maxY) maxY = ny;
      }
    }

    // Phase 3: Adaptive Broadphase + Entity-Entity Collisions
    const avgRadius = sumRadius / n;
    let cellSize: number;
    let hasLargeOutliers = false;
    if (maxRadius <= avgRadius * 4 || maxRadius <= 32) {
      cellSize = maxRadius * 2;
      if (cellSize < 32) cellSize = 32;
    } else {
      cellSize = avgRadius * 4;
      if (cellSize < 32) cellSize = 32;
      hasLargeOutliers = true;
    }
    const halfCell = cellSize * 0.5;
    const invCell = 1 / cellSize;

    const minCx = Math.floor(minX * invCell);
    const maxCx = Math.floor(maxX * invCell);
    const minCy = Math.floor(minY * invCell);
    const maxCy = Math.floor(maxY * invCell);
    const paddedW = maxCx - minCx + 3;
    const paddedH = maxCy - minCy + 3;
    const totalCells = paddedW * paddedH;

    let largeCount: number;
    if (totalCells > 0 && totalCells <= MAX_DIRECT_GRID_CELLS) {
      largeCount = this.solveEntityCollisionsDirect(
        n,
        minCx,
        minCy,
        paddedW,
        totalCells,
        invCell,
        hasLargeOutliers,
        halfCell
      );
    } else {
      largeCount = this.solveEntityCollisionsHashed(
        n,
        invCell,
        hasLargeOutliers,
        halfCell
      );
    }

    // 3c. Large outlier entities
    if (largeCount > 0) {
      this.solveLargeOutliers(n, largeCount);
    }

    // 3d. Connections
    if (hasConnections) {
      this.solveConnections(entities, n, idMap);
    }

    // Phase 4: Update Velocity + Friction Damping
    const gravDt = gravity * dt;
    const fricDt = friction * FRICTION_STRENGTH * dt;

    for (let i = 0; i < n; i++) {
      let evx = (px[i] - ppx[i]) * invDt;
      let evy = (py[i] - ppy[i]) * invDt;
      const m = mass[i];
      if (m !== 0) {
        evy += gravDt;
      }
      const damp = 1 - m * fricDt;
      vx[i] = evx * damp;
      vy[i] = evy * damp;
    }

    // Phase 5: Group Velocity Damping (zero allocation)
    const gCount = groups.length;
    if (gCount > 0) {
      let writeG = 0;
      for (let g = 0; g < gCount; g++) {
        const grp = groups[g];
        const len = grp.length;
        this.ensureGroupScratch(len);
        const gIdx = this.groupIdxBuf;
        let validCount = 0;
        let writeId = 0;

        for (let k = 0; k < len; k++) {
          const id = grp[k];
          const idx = idMap.get(id);
          if (idx !== undefined) {
            gIdx[validCount++] = idx;
            grp[writeId++] = id;
          }
        }
        grp.length = writeId;

        if (validCount > 1) {
          this.solveGroupDampingSoA(gIdx, validCount, 0.3);
        }
        if (writeId > 0) {
          groups[writeG++] = grp;
        }
      }
      groups.length = writeG;
    }

    // Phase 6: Sync-out back to Entity instances
    for (let i = 0; i < n; i++) {
      const e = entities[i];
      e.prePosition.x = ppx[i];
      e.prePosition.y = ppy[i];
      e.position.x = px[i];
      e.position.y = py[i];
      e.velocity.x = vx[i];
      e.velocity.y = vy[i];
    }
  }

  private solveLargeOutliers(n: number, largeCount: number): void {
    const px = this.px;
    const py = this.py;
    const rad = this.rad;
    const invMass = this.invMass;
    const stiff = this.stiff;
    const largeIdx = this.largeIndices;
    const eHash = this.entityHash;

    for (let l = 0; l < largeCount; l++) {
      const i = largeIdx[l];
      const sInvM = invMass[i];
      const sR = rad[i];
      const sStiff = stiff[i];
      let spx = px[i];
      let spy = py[i];

      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        if (eHash[j] < 0 && j < i) continue;

        const tInvM = invMass[j];
        const totalInvMass = sInvM + tInvM;
        if (totalInvMass === 0) continue;

        const diffX = px[j] - spx;
        const totalRadius = sR + rad[j];
        if (diffX >= totalRadius || diffX <= -totalRadius) continue;

        const diffY = py[j] - spy;
        if (diffY >= totalRadius || diffY <= -totalRadius) continue;

        const distSq = diffX * diffX + diffY * diffY;
        if (distSq > totalRadius * totalRadius) continue;

        const dist = Math.sqrt(distSq);
        const move =
          ((dist - totalRadius) / (dist * totalInvMass + CORRECTION_NUMBER)) *
          sStiff;
        const corrX = diffX * move;
        const corrY = diffY * move;

        spx += corrX * sInvM;
        spy += corrY * sInvM;
        px[j] -= corrX * tInvM;
        py[j] -= corrY * tInvM;
      }
      px[i] = spx;
      py[i] = spy;
    }
  }

  private solveConnections(entities: Entity[], n: number, idMap: Map<string, number>): void {
    const px = this.px;
    const py = this.py;
    const invMass = this.invMass;

    for (let i = 0; i < n; i++) {
      const targets = entities[i].connection.targets;
      const tLen = targets.length;
      if (tLen === 0) continue;

      const sInvM = invMass[i];
      for (let c = 0; c < tLen; c++) {
        const targetData = targets[c];
        const j = idMap.get(targetData.entityId);
        if (j === undefined) {
          entities[i].connection.remove(targetData.entityId);
          break;
        }
        const tInvM = invMass[j];
        const totalInvMass = sInvM + tInvM;
        if (totalInvMass === 0) continue;

        const diffX = px[j] - px[i];
        const diffY = py[j] - py[i];
        const dist = Math.sqrt(diffX * diffX + diffY * diffY);
        const move =
          ((dist - targetData.distance) / (dist * totalInvMass + CORRECTION_NUMBER)) *
          targetData.stiffness;
        const corrX = diffX * move;
        const corrY = diffY * move;

        px[i] += corrX * sInvM;
        py[i] += corrY * sInvM;
        px[j] -= corrX * tInvM;
        py[j] -= corrY * tInvM;
      }
    }
  }

  private solveLineCollision(i: number, li: number): void {
    const r = this.rad[i];
    const ex = this.px[i];
    const ey = this.py[i];
    if (
      ex + r < this.lineMinX[li] ||
      ex - r > this.lineMaxX[li] ||
      ey + r < this.lineMinY[li] ||
      ey - r > this.lineMaxY[li]
    ) {
      return;
    }

    const ax = this.lineAx[li];
    const ay = this.lineAy[li];
    const dx = this.lineDx[li];
    const dy = this.lineDy[li];
    const flag = ((ex - ax) * dx + (ey - ay) * dy) * this.lineInvLenSq[li];

    let crossX: number;
    let crossY: number;
    if (flag <= 0) {
      crossX = ax;
      crossY = ay;
    } else if (flag >= 1) {
      crossX = this.lineBx[li];
      crossY = this.lineBy[li];
    } else {
      crossX = ax + flag * dx;
      crossY = ay + flag * dy;
    }

    const diffX = crossX - ex;
    const diffY = crossY - ey;
    const minDist = r + this.lineHalfW[li];
    const distSq = diffX * diffX + diffY * diffY;
    if (distSq > minDist * minDist) return;

    const dist = Math.sqrt(distSq);
    const invM = this.invMass[i];
    const move =
      ((dist - minDist) / (dist * invM + CORRECTION_NUMBER)) * this.stiff[i];
    this.px[i] = ex + diffX * move * invM;
    this.py[i] = ey + diffY * move * invM;
  }

  private solveCurveCollision(i: number, ci: number): void {
    const r = this.rad[i];
    const ex = this.px[i];
    const ey = this.py[i];
    if (
      ex + r < this.curveMinX[ci] ||
      ex - r > this.curveMaxX[ci] ||
      ey + r < this.curveMinY[ci] ||
      ey - r > this.curveMaxY[ci]
    ) {
      return;
    }

    const cx = this.curveCx[ci];
    const cy = this.curveCy[ci];
    const cr = this.curveR[ci];
    const minDist = r + this.curveHalfW[ci];

    const rx = ex - cx;
    const ry = ey - cy;
    const distToCenter = Math.sqrt(rx * rx + ry * ry);

    let crossX: number;
    let crossY: number;
    if (distToCenter === 0) {
      crossX = this.curveSx[ci];
      crossY = this.curveSy[ci];
    } else {
      const radialDiff = Math.abs(distToCenter - cr);
      if (radialDiff > minDist) {
        return;
      }

      const scale = cr / distToCenter;
      crossX = cx + rx * scale;
      crossY = cy + ry * scale;

      const crossAng = normalizeAngleFast(Math.atan2(ry, rx));
      const startAng = this.curveStartAng[ci];
      const endAng = this.curveEndAng[ci];
      let inArc: boolean;
      if (this.curveIsCw[ci] === 1) {
        inArc =
          (crossAng >= startAng && crossAng <= endAng) ||
          (startAng > endAng && (crossAng >= startAng || crossAng <= endAng));
      } else {
        inArc =
          (crossAng <= startAng && crossAng >= endAng) ||
          (startAng < endAng && (crossAng <= startAng || crossAng >= endAng));
      }

      if (!inArc) {
        const dsx = this.curveSx[ci] - ex;
        const dsy = this.curveSy[ci] - ey;
        const dex = this.curveEx[ci] - ex;
        const dey = this.curveEy[ci] - ey;
        if (dsx * dsx + dsy * dsy < dex * dex + dey * dey) {
          crossX = this.curveSx[ci];
          crossY = this.curveSy[ci];
        } else {
          crossX = this.curveEx[ci];
          crossY = this.curveEy[ci];
        }
      }
    }

    const diffX = crossX - ex;
    const diffY = crossY - ey;
    const distSq = diffX * diffX + diffY * diffY;
    if (distSq > minDist * minDist) return;

    const dist = Math.sqrt(distSq);
    const invM = this.invMass[i];
    const move =
      ((dist - minDist) / (dist * invM + CORRECTION_NUMBER)) * this.stiff[i];
    this.px[i] = ex + diffX * move * invM;
    this.py[i] = ey + diffY * move * invM;
  }

  private solveGroundsDirect(i: number): void {
    const lCount = this.lineCount;
    for (let li = 0; li < lCount; li++) {
      this.solveLineCollision(i, li);
    }
    const cCount = this.curveCount;
    for (let ci = 0; ci < cCount; ci++) {
      this.solveCurveCollision(i, ci);
    }
  }

  private solveGroundsGrid(i: number): void {
    const r = this.rad[i];
    const ex = this.px[i];
    const ey = this.py[i];
    const invCell = this.groundGridInvCell;
    const x0 = Math.floor((ex - r) * invCell);
    const y0 = Math.floor((ey - r) * invCell);
    const x1 = Math.floor((ex + r) * invCell);
    const y1 = Math.floor((ey + r) * invCell);

    let stamp = ++this.groundQueryStamp;
    if (stamp >= 0x7fffffff) {
      this.groundStamp.fill(0);
      this.groundQueryStamp = stamp = 1;
    }

    const tMask = this.groundTableSize - 1;
    const starts = this.groundCellStart;
    const entries = this.groundCellEntries;
    const stamps = this.groundStamp;
    const lCount = this.lineCount;

    for (let y = y0; y <= y1; y++) {
      const hy = Math.imul(y, HASH_Y);
      for (let x = x0; x <= x1; x++) {
        const h = (Math.imul(x, HASH_X) ^ hy) & tMask;
        const bStart = starts[h];
        const bEnd = starts[h + 1];
        for (let k = bStart; k < bEnd; k++) {
          const encoded = entries[k];
          if (encoded >= 0) {
            if (stamps[encoded] === stamp) continue;
            stamps[encoded] = stamp;
            this.solveLineCollision(i, encoded);
          } else {
            const ci = -encoded - 1;
            const sIdx = lCount + ci;
            if (stamps[sIdx] === stamp) continue;
            stamps[sIdx] = stamp;
            this.solveCurveCollision(i, ci);
          }
        }
      }
    }
  }

  private solveGroupDampingSoA(indices: Int32Array, count: number, k: number): void {
    const px = this.px;
    const py = this.py;
    const vx = this.vx;
    const vy = this.vy;
    const mass = this.mass;
    const rxBuf = this.groupRxBuf;
    const ryBuf = this.groupRyBuf;

    let xcmX = 0;
    let xcmY = 0;
    let vcmX = 0;
    let vcmY = 0;
    let totalMass = 0;

    for (let i = 0; i < count; i++) {
      const idx = indices[i];
      const m = mass[idx];
      xcmX += px[idx] * m;
      xcmY += py[idx] * m;
      vcmX += vx[idx] * m;
      vcmY += vy[idx] * m;
      totalMass += m;
    }

    if (totalMass !== 0) {
      const invTotal = 1 / totalMass;
      xcmX *= invTotal;
      xcmY *= invTotal;
      vcmX *= invTotal;
      vcmY *= invTotal;
    }

    let angularMomentum = 0;
    let inertiaTensor = 0;

    for (let i = 0; i < count; i++) {
      const idx = indices[i];
      const rx = px[idx] - xcmX;
      const ry = py[idx] - xcmY;
      rxBuf[i] = rx;
      ryBuf[i] = ry;
      const m = mass[idx];
      angularMomentum += rx * (vy[idx] * m) - ry * (vx[idx] * m);
      inertiaTensor += m * (rx * rx + ry * ry);
    }

    const omega = inertiaTensor > 1e-8 ? angularMomentum / inertiaTensor : 0;

    for (let i = 0; i < count; i++) {
      const idx = indices[i];
      const rigidVx = vcmX - omega * ryBuf[i];
      const rigidVy = vcmY + omega * rxBuf[i];
      vx[idx] += (rigidVx - vx[idx]) * k;
      vy[idx] += (rigidVy - vy[idx]) * k;
    }
  }
}
