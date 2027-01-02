import type { Coin, Shot } from '../../types'
import {
  type Board,
  crossesFrontEdge,
  legalStart,
  playerPoint,
  startPoint,
} from '../geometry/board'
import { D, dot, type Point, plus, rad, sub, unit } from '../geometry/vec'

/** True when the segment a-b passes within r of point c. */
export function near(a: Point, b: Point, c: ArrayLike<number>, r: number): boolean {
  const v = sub(b, a)
  const t = Math.max(0, Math.min(1, dot(sub(c, a), v) / (dot(v, v) || 1)))
  return D(plus(a, v, t), c) < r
}

export const WALL_NAMES = ['Left', 'Right', 'Top', 'Bottom'] as const

export function reflect(board: Board, p: Point, i: number): Point {
  const t: Point = [p[0], p[1]]
  t[i >> 1] = 2 * board.walls[i] - t[i >> 1]
  return t
}

function buildSequences(seq: number[] = [], all: number[][] = []): number[][] {
  all.push(seq)
  if (seq.length < 3) {
    for (let i = 0; i < 4; i++) if (i !== seq.at(-1)) buildSequences([...seq, i], all)
  }
  return all
}

/** Every cushion sequence of up to three rebounds, none repeating consecutively. */
export const SEQUENCES = buildSequences()

/**
 * Finds every clear direct or rebound route that pockets one of the player's coins.
 * `fixed` pins the striker offset, `target` pins the coin (by identity), and `nearest`
 * drops the rebound/cut penalties so the nearest route wins.
 */
export function solve(
  board: Board,
  coins: Coin[],
  side: boolean,
  fixed: number | null = null,
  target: Coin | null = null,
  nearest = false,
): Shot[] {
  const { pockets, walls, bw, bh, leftEnd, rightEnd, lo, hi } = board
  const results: Shot[] = []
  let starts = [leftEnd, rightEnd]
  for (let x = lo; x <= hi; x += 3) starts.push(x)
  if (fixed !== null) starts = legalStart(board, fixed) ? [fixed] : []
  for (const c of coins) {
    if ((target && c !== target) || c.dark !== side || pockets.some((q) => D(c.p, q) < 15)) continue
    const p = c.p
    for (const [pi, pocket] of pockets.entries()) {
      const dir = unit(p, pocket)
      const others = coins.filter((o) => o !== c)
      if (others.some((o) => near(p, pocket, o.p, 32.5))) continue
      const g = plus(p, dir, -36.4)
      if (g.some((x, i) => x < 20.5 || x > walls[2 * i + 1])) continue
      for (const seq of SEQUENCES) {
        const end = seq.reduceRight<Point>((q, i) => reflect(board, q, i), g)
        let best: Shot | undefined
        for (const x of starts) {
          const start = startPoint(board, x)
          if (D(start, p) < 37) continue
          let a = start
          let b = end
          const line: Point[] = [start]
          let valid = true
          const angles: number[] = []
          for (const i of seq) {
            const j = i >> 1
            const t = (walls[i] - a[j]) / (b[j] - a[j])
            if (!(t > 0 && t < 1)) {
              valid = false
              break
            }
            const hit = plus(a, sub(b, a), t)
            if (hit[1 - j] < 46 || hit[1 - j] > (j === 0 ? bh : bw) - 46) {
              valid = false
              break
            }
            angles.push(Math.acos(Math.min(1, Math.abs(unit(a, hit)[j]))) / rad)
            line.push(hit)
            a = hit
            b = reflect(board, b, i)
          }
          if (!valid || !crossesFrontEdge(board, line[1] ?? g) || D(a, g) < 1) continue
          const cos = dot(unit(a, g), dir)
          if (!(cos > 0.19)) continue
          line.push(g)
          if (
            line
              .slice(1)
              .some(
                (z, i) =>
                  pockets.some((q) => near(line[i], z, q, 24)) ||
                  others.some((o) => near(line[i], z, o.p, 37)) ||
                  (i < line.length - 2 && near(line[i], z, p, 36.5)),
              )
          )
            continue
          const cut = Math.acos(Math.min(cos, 1)) / rad
          const score = D(start, end) + D(p, pocket) + (nearest ? 0 : seq.length * 550 + cut * 10)
          if (!best || score < best.score) {
            const [dx, dy] = sub(playerPoint(board, line[1]), playerPoint(board, start))
            const angle = Math.atan2(-dy, dx) / rad
            best = { score, line, angles, angle, cut, seq, p, pi, pocket, x }
          }
        }
        if (best) results.push(best)
      }
    }
  }
  return results.sort((a, b) => a.score - b.score)
}
