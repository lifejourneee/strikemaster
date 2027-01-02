import type { Board } from '../geometry/board'
import type { Point } from '../geometry/vec'
import { map4 } from '../perspective/homography'
import { locate } from './locate'

/** Estimates a pale playing field when the printed red markings aren't visible. */
export function fieldOutline(data: ArrayLike<number>, w: number, h: number): Point[] | null {
  const n = w * h
  const mask = new Uint8Array(n)
  const queue = new Int32Array(n)
  for (let i = 0; i < n; i++) {
    const j = i * 4
    const r = data[j]
    const g = data[j + 1]
    const b = data[j + 2]
    mask[i] = r > 118 && g > 90 && r >= g - 8 && g >= b - 8 && r - b >= 12 && r - g < 85 ? 1 : 0
  }
  let best: Point[] | null = null
  let size = n * 0.09
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue
    let count = 1
    mask[i] = 0
    queue[0] = i
    const pts: Point[] = []
    const min = [Infinity, Infinity, Infinity, Infinity]
    for (let k = 0; k < count; k++) {
      const j = queue[k]
      const x = j % w
      const y = Math.floor(j / w)
      const diag = [x + y, y - x, -x - y, x - y]
      for (let t = 0; t < 4; t++) {
        if (diag[t] < min[t]) {
          min[t] = diag[t]
          pts[t] = [x, y]
        }
      }
      for (const z of [x ? j - 1 : -1, x < w - 1 ? j + 1 : -1, j - w, j + w]) {
        if (mask[z]) {
          mask[z] = 0
          queue[count++] = z
        }
      }
    }
    if (count > size && count < n * 0.93) {
      best = pts
      size = count
    }
  }
  return best
}

/**
 * Finds the outer wooden frame of the board ("Auto snip"). Starts from the printed
 * markings, falls back to the pale field, then searches each rail for a colour step.
 * `frame` is the expected wooden strip width in millimetres.
 */
export function outerBoard(board: Board, data: ArrayLike<number>, w: number, h: number, frame: number): Point[] | null {
  const { bw, bh, square } = board
  let inner: Point[] | null | undefined = locate(board, data, w, h)
  const plausible = (pts: Point[] | null | undefined): pts is Point[] =>
    pts?.length === 4 &&
    pts.every(([x, y], i) => {
      const [u, v] = pts[(i + 1) % 4]
      const [a, b] = pts[(i + 2) % 4]
      return x >= -0.12 * w && x <= 1.12 * w && y >= -0.12 * h && y <= 1.12 * h && (u - x) * (b - v) - (v - y) * (a - u) > 0.045 * w * h
    })
  if (!plausible(inner)) inner = fieldOutline(data, w, h)
  if (!plausible(inner)) return null
  const project = map4(square, inner)
  const point = (side: number, t: number, d: number): Point =>
    project(
      ([
        [-d, t * bh],
        [bw + d, t * bh],
        [t * bw, -d],
        [t * bw, bh + d],
      ] as Point[])[side],
    )
  function contrast(a: Point, b: Point): number {
    if ([a, b].some(([x, y]) => !(x >= 0 && x < w && y >= 0 && y < h))) return 0
    const at = ([x, y]: Point) => 4 * (Math.floor(y) * w + Math.floor(x))
    const i = at(a)
    const j = at(b)
    return Math.max(...[0, 1, 2].map((k) => Math.abs(data[i + k] - data[j + k])))
  }
  // Find a consistent colour transition across each rail, ignoring local clutter.
  function rail(side: number): number {
    let best = frame
    let score = 0
    for (let d = Math.max(14, frame * 0.48); d <= Math.max(95, frame * 1.5); d += 2) {
      let strength = 0
      let hits = 0
      for (let i = 0; i < 21; i++) {
        const t = 0.08 + i * 0.042
        const delta = contrast(point(side, t, d - 4), point(side, t, d + 4))
        if (delta >= 14) {
          hits++
          strength += Math.min(70, delta)
        }
      }
      strength /= 1 + Math.abs(frame - d) / 95
      if (hits >= 8 && strength > score) {
        best = d
        score = strength
      }
    }
    return best
  }
  const [l, r, t, b] = [0, 1, 2, 3].map(rail)
  const outer = (
    [
      [-l, -t],
      [bw + r, -t],
      [bw + r, bh + b],
      [-l, bh + b],
    ] as Point[]
  ).map(project)
  return outer.every((p) => p.every(Number.isFinite)) ? outer : null
}
