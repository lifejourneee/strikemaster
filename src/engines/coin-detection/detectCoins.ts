import type { DetectedCoin } from '../../types'
import { type Board, playerPoint } from '../geometry/board'
import { D, type Point, rad } from '../geometry/vec'
import type { Projection } from '../perspective/homography'

/**
 * Finds coins by sampling concentric rings of the board rectified through `proj`.
 * `data` is RGBA pixel data of the photo, `w` pixels wide. Red coins (the queen) get `dark: null`.
 */
export function detectCoins(board: Board, data: ArrayLike<number>, w: number, proj: Projection): DetectedCoin[] {
  const { bw, bh, pockets, marks, baseY } = board
  const gray = new Float32Array(bw * bh)
  const list: DetectedCoin[] = []
  for (let i = 0; i < gray.length; i++) {
    const [x, y] = proj([i % bw, (i / bw) | 0])
    const j = 4 * (Math.round(x) + Math.round(y) * w)
    gray[i] = (data[j] + 2 * data[j + 1] + data[j + 2]) / 4
  }
  const offsets = (r: number) =>
    Array.from({ length: 24 }, (_, i) => Math.round(r * Math.cos(i * 15 * rad)) + bw * Math.round(r * Math.sin(i * 15 * rad)))
  const inner = offsets(11)
  const outer = offsets(21)
  for (let y = 16; y < bh - 15; y += 2) {
    for (let x = 16; x < bw - 15; x += 2) {
      const p: Point = [x, y]
      const i = x + y * bw
      if (pockets.some((a) => D(a, p) < 34) || D(p, [bw / 2, bh / 2]) < 22 || marks.some((m) => D(p, m) < 20)) continue
      const v = gray[i]
      const dark = v < 141
      const sg = dark ? 1 : -1
      let n = 0
      let s = 0
      for (let k = 0; k < 24; k++) {
        const a = gray[i + inner[k]]
        const b = gray[i + outer[k]]
        const delta = sg * (b - a)
        if (delta > (dark ? 36 : 18) && Math.abs(a - v) < 65) {
          n++
          s += Math.min(delta, 95)
        }
      }
      if (n >= (dark ? 16 : 18)) list.push({ p, n, s: n + s / 180, dark })
    }
  }
  for (const c of list) {
    const [x, y] = proj(c.p)
    const j = 4 * (Math.round(x) + Math.round(y) * w)
    if (data[j] > data[j + 1] * 1.9 && data[j] > data[j + 2] * 1.7 && data[j] > 110) c.dark = null
  }
  return list
    .sort((a, b) => b.s - a.s)
    .reduce<DetectedCoin[]>((l, c) => {
      if (!l.some((a) => D(a.p, c.p) < 31) && !(Math.abs(playerPoint(board, c.p)[1] - baseY) < 23 && !c.dark)) l.push(c)
      return l
    }, [])
}
