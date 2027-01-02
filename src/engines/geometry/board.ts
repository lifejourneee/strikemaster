import type { Side } from '../../types'
import { rad, type Point } from './vec'

/** Physical sizes in millimetres. */
export const STRIKER_RADIUS = 20.5
export const COIN_RADIUS = 15.9
export const DEFAULT_BOARD_MM = 740

/**
 * Immutable board description. Dimensions are millimetres; printed markings scale with
 * the board while piece sizes stay fixed. Replaces the legacy module-level globals.
 */
export interface Board {
  stripe: Side
  bw: number
  bh: number
  square: Point[]
  pockets: Point[]
  walls: number[]
  marks: Point[]
  span: number
  baseY: number
  leftEnd: number
  rightEnd: number
  lo: number
  hi: number
  steps: number
}

export function createBoard(width = DEFAULT_BOARD_MM, height = DEFAULT_BOARD_MM, stripe: Side = 'bottom'): Board {
  const bw = width
  const bh = height
  const vertical = stripe === 'left' || stripe === 'right'
  const span = vertical ? bh : bw
  const baseY = Math.round(((vertical ? bw : bh) * 623) / 740)
  const leftEnd = Math.round((span * 149) / 740)
  const rightEnd = span - leftEnd
  const lo = leftEnd + 38
  const hi = rightEnd - 38
  return {
    stripe,
    bw,
    bh,
    square: [
      [0, 0],
      [bw, 0],
      [bw, bh],
      [0, bh],
    ],
    pockets: [
      [22, 22],
      [bw - 22, 22],
      [bw - 22, bh - 22],
      [22, bh - 22],
    ],
    walls: [20.5, bw - 20.5, 20.5, bh - 20.5],
    marks: [117, 623].flatMap((a) =>
      [149, 591].flatMap((b): Point[] => [
        [(a * bw) / 740, (b * bh) / 740],
        [(b * bw) / 740, (a * bh) / 740],
      ]),
    ),
    span,
    baseY,
    leftEnd,
    rightEnd,
    lo,
    hi,
    steps: hi - lo + 2,
  }
}

export function withStripe(board: Board, stripe: Side): Board {
  return createBoard(board.bw, board.bh, stripe)
}

/** Distances and aim are local to the seated player; paths stay in photo coordinates. */
export function startPoint(board: Board, x: number): Point {
  const { bw, bh, baseY } = board
  switch (board.stripe) {
    case 'top':
      return [bw - x, bh - baseY]
    case 'left':
      return [bw - baseY, x]
    case 'right':
      return [baseY, bh - x]
    default:
      return [x, baseY]
  }
}

export function playerPoint(board: Board, p: ArrayLike<number>): Point {
  const { bw, bh } = board
  const x = p[0]
  const y = p[1]
  switch (board.stripe) {
    case 'top':
      return [bw - x, bh - y]
    case 'left':
      return [y, bw - x]
    case 'right':
      return [bh - y, x]
    default:
      return [x, y]
  }
}

/** The first leg must clear the player's half-stripe. Later legs may return. */
export function crossesFrontEdge(board: Board, contact: Point): boolean {
  const depth = board.stripe === 'left' || board.stripe === 'right' ? board.bw : board.bh
  return playerPoint(board, contact)[1] < board.baseY - (15.9 * depth) / 740 - 1e-8
}

export function legalStart(board: Board, x: number): boolean {
  return x === board.leftEnd || x === board.rightEnd || (x >= board.lo && x <= board.hi)
}

/** Clamp a striker offset to the legal positions along the baseline. */
export function snapStart(board: Board, x: number): number {
  const { leftEnd, rightEnd, lo, hi } = board
  return x < leftEnd + 19 ? leftEnd : x > rightEnd - 19 ? rightEnd : Math.max(lo, Math.min(hi, Math.round(x)))
}

/** Unit direction in photo coordinates for an angle measured from the player's right. */
export function direction(board: Board, deg: number): Point {
  const x = Math.cos(deg * rad)
  const y = -Math.sin(deg * rad)
  switch (board.stripe) {
    case 'top':
      return [-x, -y]
    case 'left':
      return [-y, x]
    case 'right':
      return [y, -x]
    default:
      return [x, y]
  }
}

export interface StripeTarget {
  side: Side
  pos: number
  score: number
}

/**
 * Finds the baseline (of the four) and striker offset nearest to a board point, used when
 * dragging the striker between stripes. The current stripe gets a small advantage near the
 * shared end circles. Returns null when the point is too far from every stripe.
 */
export function nearestStripe(board: Board, point: ArrayLike<number>): StripeTarget | null {
  let best: StripeTarget | null = null
  for (const side of ['bottom', 'left', 'top', 'right'] as const) {
    const b = side === board.stripe ? board : withStripe(board, side)
    const [x, y] = playerPoint(b, point)
    const pos = snapStart(b, x)
    const distance = Math.hypot(x - pos, y - b.baseY)
    const score = distance + (side === board.stripe ? 0 : 10)
    if (distance <= 55 && (!best || score < best.score)) best = { side, pos, score }
  }
  return best
}

/** True when the striker at offset x overlaps a coin. */
export function strikerBlocked(board: Board, x: number, coins: { p: Point }[]): boolean {
  const s = startPoint(board, x)
  return coins.some((o) => Math.hypot(s[0] - o.p[0], s[1] - o.p[1]) < 37)
}
