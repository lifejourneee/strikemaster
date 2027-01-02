import type { AimTrace, Shot } from '../../types'
import type { Board } from '../geometry/board'
import { D, type Point, plus, sub } from '../geometry/vec'

/** A shot to play back: either a calculated solution or a live aim trace. */
export type PlayableShot = Partial<Shot> & {
  trace?: AimTrace
  eligible?: boolean
}

export interface Leg {
  a: Point
  b: Point
  length: number
  start: number
}

export interface ShotRoute {
  line: Point[]
  legs: Leg[]
  coin: Point | undefined
  end: Point | undefined
  pocket: number | undefined
  hit: number
  roll: number
  distance: number
  foul: boolean
  /** False for a live aim that hits an unsuitable coin; such routes are drawn as faults. */
  eligible: boolean
}

export interface ShotFrame {
  striker: Point
  marker: Point | undefined
  /** Milliseconds elapsed since the coin finished moving. */
  after: number
}

/** Converts a solution or aim trace into timed legs (simplified playback mode). */
export function shotPath(board: Board, s: PlayableShot): ShotRoute {
  const t = s.trace
  const line = (t ? t.line : s.line) ?? []
  const coin = t ? t.coin?.p : s.p
  const pocket = t ? t.end?.pocket : s.pi
  const end = pocket != null ? board.pockets[pocket] : t?.end?.p
  let distance = 0
  const legs: Leg[] = []
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]
    const b = line[i]
    const length = D(a, b)
    if (length > 0) legs.push({ a, b, length, start: distance })
    distance += length
  }
  const hit = Math.max(440, Math.min(3000, distance / 0.63))
  const roll = coin && end ? Math.max(390, Math.min(1700, D(coin, end) / 0.46)) : 0
  return {
    line,
    legs,
    coin,
    end,
    pocket,
    hit,
    roll,
    distance,
    foul: t?.reason === 'Striker enters pocket',
    eligible: !t || !!s.eligible,
  }
}

/** Striker and coin positions `ms` milliseconds after the strike begins. */
export function shotFrame(route: ShotRoute, ms: number): ShotFrame {
  const { line, legs, coin, end, hit, roll, distance } = route
  const travel = Math.min(1, ms / hit)
  const d = distance * travel * (1.12 - 0.12 * travel)
  const leg = legs.find((l) => d < l.start + l.length)
  const striker = leg ? plus(leg.a, sub(leg.b, leg.a), (d - leg.start) / leg.length) : line[line.length - 1]
  const q = roll ? Math.max(0, Math.min(1, (ms - hit) / roll)) : 0
  const marker = coin && end ? plus(coin, sub(end, coin), q * (1.45 - 0.45 * q)) : undefined
  return { striker, marker, after: ms - hit - roll }
}
