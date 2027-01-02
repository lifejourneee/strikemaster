import { distanceToSegment, polygonContains } from '../geometry/polygon'
import type { Point } from '../geometry/vec'

export interface PhotoRotation {
  angle: number
  width: number
  height: number
}

/** Bounding size of a photo after `turns` quarter-turns plus a fine `tilt` in degrees. */
export function photoRotation(photoWidth: number, photoHeight: number, turns: number, tilt: number): PhotoRotation {
  const angle = ((turns * 90 + tilt) * Math.PI) / 180
  const cos = Math.abs(Math.cos(angle))
  const sin = Math.abs(Math.sin(angle))
  return {
    angle,
    width: Math.ceil(photoWidth * cos + photoHeight * sin - 1e-8),
    height: Math.ceil(photoWidth * sin + photoHeight * cos - 1e-8),
  }
}

/** Rotates normalised crop corners by a quarter-turn (dir > 0 clockwise). */
export function turnCropPoints(points: Point[], dir: number): Point[] {
  const rotated = points.map(([x, y]): Point => (dir > 0 ? [1 - y, x] : [y, 1 - x]))
  return rotated.map((_, i) => rotated[(i + (dir > 0 ? 3 : 1)) % 4])
}

/**
 * Converts board-frame corners found in the (unrotated, scaled) detection image into
 * normalised crop corners of the rotated photo, padded slightly outward.
 * `outOfBounds` reports that the padded frame reaches past the photo edge.
 */
export function cropFromFrame(
  frame: Point[],
  detection: { width: number; height: number },
  photo: { width: number; height: number },
  rotation: PhotoRotation,
): { points: Point[]; outOfBounds: boolean } {
  const { width, height, angle } = rotation
  const co = Math.cos(angle)
  const si = Math.sin(angle)
  const points = frame.map(([x, y]): Point => {
    const dx = (x / detection.width - 0.5) * photo.width
    const dy = (y / detection.height - 0.5) * photo.height
    return [0.5 + (dx * co - dy * si) / width, 0.5 + (dx * si + dy * co) / height]
  })
  const center = [0, 1].map((i) => points.reduce((sum, p) => sum + p[i], 0) / 4)
  const expanded = points.map((p) => p.map((v, i) => v + Math.sign(v - center[i]) * 0.006) as Point)
  const clamped = expanded.map((p) => p.map((v) => Math.max(0, Math.min(1, v))) as Point)
  return { points: clamped, outOfBounds: expanded.some((p) => p.some((v) => v < 0 || v > 1)) }
}

/** Integer pixel rectangle [x, y, w, h] enclosing the normalised crop points. */
export function selectedPixels(points: Point[], width: number, height: number): [number, number, number, number] {
  const xs = points.map((p) => p[0] * width)
  const ys = points.map((p) => p[1] * height)
  const l = Math.max(0, Math.min(width - 1, Math.floor(Math.min(...xs))))
  const t = Math.max(0, Math.min(height - 1, Math.floor(Math.min(...ys))))
  const r = Math.min(width, Math.ceil(Math.max(...xs)))
  const b = Math.min(height, Math.ceil(Math.max(...ys)))
  return [l, t, Math.max(1, r - l), Math.max(1, b - t)]
}

export interface CropFrame {
  x: number
  y: number
  width: number
  height: number
}

/** Where the rotated photo sits inside the crop canvas (CSS pixels); the margin keeps handles whole. */
export function cropFrameLayout(viewWidth: number, viewHeight: number, rotation: PhotoRotation, margin = 16): CropFrame {
  const scale = Math.max(0, Math.min((viewWidth - 2 * margin) / rotation.width, (viewHeight - 2 * margin) / rotation.height))
  const width = rotation.width * scale
  const height = rotation.height * scale
  return { x: (viewWidth - width) / 2, y: (viewHeight - height) / 2, width, height }
}

/**
 * What a pointer at normalised position `at` grabs: one corner, one edge (two corners),
 * the whole quadrilateral, or nothing. Distances are in CSS pixels of the frame.
 */
export function cropHit(points: Point[], frame: CropFrame, at: Point): number[] | null {
  const p: Point = [at[0] * frame.width, at[1] * frame.height]
  const pts = points.map(([u, v]): Point => [u * frame.width, v * frame.height])
  const corner = pts.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))
  const nearest = Math.min(...corner)
  if (nearest <= 21) return [corner.indexOf(nearest)]
  const edges = pts.map((q, i) => distanceToSegment(p, q, pts[(i + 1) % 4]))
  const edge = Math.min(...edges)
  if (edge <= 12) {
    const i = edges.indexOf(edge)
    return [i, (i + 1) % 4]
  }
  return polygonContains(pts, p) ? [0, 1, 2, 3] : null
}
