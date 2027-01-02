import type { AimTrace, Coin, HitEvent } from '../../types'
import { type Board, crossesFrontEdge, direction, startPoint } from '../geometry/board'
import { D, dot, type Point, plus, rad, sub, unit } from '../geometry/vec'

/** Distance along unit vector v from p to first touching circle of radius r at q. */
function rayEntry(p: Point, v: Point, q: ArrayLike<number>, r: number): number {
  const delta = sub(q, p)
  const along = dot(delta, v)
  const disc = r * r - dot(delta, delta) + along * along
  if (along <= 0 || disc < 0) return Infinity
  return Math.max(0, along - Math.sqrt(disc))
}

/** Forward trace in physical board coordinates, independent of camera perspective. */
export function firstEvent(board: Board, p: Point, v: Point, items: Coin[], r: number, skip?: Coin): HitEvent {
  const { bw, bh, pockets } = board
  let distance = Infinity
  let event: Omit<HitEvent, 'p'> = {}
  const take = (d: number, e: Omit<HitEvent, 'p'>) => {
    if (d < distance) {
      distance = d
      event = e
    }
  }
  for (let axis = 0; axis < 2; axis++) {
    if (Math.abs(v[axis]) < 1e-9) continue
    const far = v[axis] > 0
    take(((far ? (axis ? bh : bw) - r : r) - p[axis]) / v[axis], { wall: axis * 2 + Number(far) })
  }
  for (const o of items) if (o !== skip) take(rayEntry(p, v, o.p, r + 15.9), { coin: o })
  pockets.forEach((q, i) => take(rayEntry(p, v, q, r === 20.5 ? 24 : 22), { pocket: i }))
  return { ...event, p: plus(p, v, distance) }
}

/** Manual aim: follows the striker from offset x at `deg` until it hits a coin or fails. */
export function traceAim(board: Board, x: number, deg: number, items: Coin[]): AimTrace {
  const { bw, bh } = board
  let p = startPoint(board, x)
  const v = direction(board, deg)
  const out: AimTrace = { line: [p], seq: [], angles: [], v: [v[0], v[1]] }
  if (items.some((o) => D(p, o.p) < 36.4)) return { ...out, reason: 'Position blocked' }
  for (let i = 0; i <= 3; i++) {
    const hit = firstEvent(board, p, v, items, 20.5)
    if (i === 0 && !crossesFrontEdge(board, hit.p)) {
      return { ...out, reason: 'Cross your front baseline before hitting a coin or cushion' }
    }
    p = hit.p
    out.line.push(p)
    if (hit.pocket != null) return { ...out, reason: 'Striker enters pocket' }
    if (hit.coin) {
      const n = unit(p, hit.coin.p)
      const end = firstEvent(board, hit.coin.p, n, items, 15.9, hit.coin)
      const cut = Math.acos(Math.max(-1, Math.min(1, dot(v, n)))) / rad
      return { ...out, coin: hit.coin, end, cut }
    }
    const axis = (hit.wall ?? 0) >> 1
    if (i === 3) return { ...out, reason: 'No hit within 3 rebounds' }
    if (p[1 - axis] < 46 || p[1 - axis] > (axis ? bw : bh) - 46) return { ...out, reason: 'Near pocket edge' }
    out.seq.push(hit.wall ?? 0)
    out.angles.push(Math.acos(Math.min(1, Math.abs(v[axis]))) / rad)
    v[axis] *= -1
  }
  return { ...out, reason: 'No hit within 3 rebounds' }
}
