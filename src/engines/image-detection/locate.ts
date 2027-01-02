import type { Board } from '../geometry/board'
import { D, type Point, plus } from '../geometry/vec'
import { map4 } from '../perspective/homography'

/**
 * Locates the eight red base-circle markings (as four pairs) and returns the four
 * photo-space corners of the printed square, or undefined when they are not all visible.
 * `data` is RGBA pixel data of a w x h image.
 */
export function locate(board: Board, data: ArrayLike<number>, w: number, h: number): Point[] | undefined {
  const { bw, bh, square } = board
  const mask = new Uint8Array(w * h)
  const dots: [number, number, number][] = []
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 4]
    const g = data[i * 4 + 1]
    const b = data[i * 4 + 2]
    mask[i] = r > 90 && r > g * 1.62 && r > b * 1.5 ? 1 : 0
  }
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    const q = [i]
    let x = 0
    let y = 0
    mask[i] = 0
    for (let j = 0; j < q.length; j++) {
      const v = q[j]
      x += v % w
      y += Math.floor(v / w)
      for (const k of [v - 1, v + 1, v - w, v + w]) {
        if (mask[k]) {
          mask[k] = 0
          q.push(k)
        }
      }
    }
    const n = q.length
    if (n > w * h * 0.000055 && n < w * h * 0.002) dots.push([x / n, y / n, Math.sqrt(n)])
  }
  const pairs: Point[] = []
  for (const a of dots) {
    const b = dots.filter((x) => x !== a).sort((x, y) => D(a, x) - D(a, y))[0]
    if (b && a[0] < b[0] && D(a, b) < 3 * a[2] && D(a, b) > 1.4 * a[2] && Math.abs(a[2] - b[2]) < a[2] * 0.45) {
      const m = plus(a, b)
      pairs.push([m[0] / 2, m[1] / 2])
    }
  }
  const pts = square.map(([x, y]) =>
    pairs
      .filter((p) => p[0] > w / 2 === !!x && p[1] > h / 2 === !!y)
      .sort((a, b) => D(a, [(w * x) / bw, (h * y) / bh]) - D(b, [(w * x) / bw, (h * y) / bh]))[0],
  )
  if (pts.every(Boolean)) {
    const project = map4(
      ([[133, 133], [607, 133], [607, 607], [133, 607]] as Point[]).map(([x, y]): Point => [(x * bw) / 740, (y * bh) / 740]),
      pts,
    )
    return square.map(project)
  }
  return undefined
}
