import type { Point } from '../engines/geometry/vec'

/** Side of the board the player sits on. Determines the striker baseline. */
export type Side = 'bottom' | 'left' | 'top' | 'right'

export const SIDES: readonly Side[] = ['bottom', 'left', 'top', 'right']

/** `dark`: true = black coin, false = white (gold) coin, null = queen (red). */
export interface Coin {
  p: Point
  dark: boolean | null
}

export interface DetectedCoin extends Coin {
  n: number
  s: number
}

/** A calculated pocketing solution, expressed in board millimetres. */
export interface Shot {
  score: number
  line: Point[]
  angles: number[]
  angle: number
  cut: number
  seq: number[]
  p: Point
  pi: number
  pocket: Point
  x: number
}

export interface HitEvent {
  wall?: number
  coin?: Coin
  pocket?: number
  p: Point
}

export interface AimTrace {
  line: Point[]
  seq: number[]
  angles: number[]
  v: Point
  reason?: string
  coin?: Coin
  end?: HitEvent
  cut?: number
}
