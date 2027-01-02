import type { Point } from '../geometry/vec'
import { edgesCross, polygonContains } from '../geometry/polygon'

/** Describes how one crop of the original photo was cut. */
export interface CropGeometry {
  angle: number
  /** Size of the rotated photo. */
  width: number
  height: number
  /** Selected pixel rectangle [x, y, w, h] inside the rotated photo. */
  rect: [number, number, number, number]
  turns: number
  /** Normalised crop quadrilateral within the rotated photo. */
  points: Point[]
}

export interface ReframeResult {
  /** Board corners expressed in the new working photo. */
  corners: Point[]
  /** Quarter-turns between the two crops. */
  steps: number
  /** True when the corners fall outside the new crop outline. */
  clipped: boolean
}

/**
 * Carries calibrated board corners from one crop of a photo to another crop of the same
 * original. `oldSize` and `newSize` are the working-canvas sizes of the two crops.
 */
export function reframeCorners(
  old: CropGeometry,
  next: CropGeometry,
  corners: Point[],
  oldSize: { width: number; height: number },
  newSize: { width: number; height: number },
): ReframeResult {
  const delta = next.angle - old.angle
  const co = Math.cos(delta)
  const si = Math.sin(delta)
  const points = corners.map(([x, y]): Point => {
    const dx = old.rect[0] + (x * old.rect[2]) / oldSize.width - old.width / 2
    const dy = old.rect[1] + (y * old.rect[3]) / oldSize.height - old.height / 2
    return [
      ((next.width / 2 + co * dx - si * dy - next.rect[0]) * newSize.width) / next.rect[2],
      ((next.height / 2 + si * dx + co * dy - next.rect[1]) * newSize.height) / next.rect[3],
    ]
  })
  const steps = (next.turns - old.turns + 4) % 4
  const ordered = points.map((_, i) => points[(i + 4 - steps) % 4])
  const outline = next.points.map(
    ([x, y]): Point => [
      ((x * next.width - next.rect[0]) * newSize.width) / next.rect[2],
      ((y * next.height - next.rect[1]) * newSize.height) / next.rect[3],
    ],
  )
  const clipped =
    ordered.some((p) => !polygonContains(outline, p, 1)) ||
    ordered.some((p, i) => outline.some((q, j) => edgesCross(p, ordered[(i + 1) % 4], q, outline[(j + 1) % 4])))
  return { corners: ordered, steps, clipped }
}

/** Rotates a board-space point by `steps` quarter-turns (board is bw x bh before rotation). */
export function rotateBoardPoint([x, y]: Point, steps: number, bw: number, bh: number): Point {
  switch (steps % 4) {
    case 1:
      return [bh - y, x]
    case 2:
      return [bw - x, bh - y]
    case 3:
      return [y, bw - x]
    default:
      return [x, y]
  }
}
