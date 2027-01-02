import { create } from 'zustand'
import type { Point } from '@/engines/geometry/vec'
import type { Coin, Side } from '@/types'

/** Calibration remembered while the board area is being edited, so Cancel can restore it. */
export interface SavedCalibration {
  corners: Point[]
  coins: Coin[]
  manual: boolean
  target: Coin | null
  striker: number | null
}

/** Manual board-area editing (four draggable corners in working-photo pixels). */
export interface AreaEdit {
  points: Point[]
  saved: SavedCalibration | null
}

interface BoardState {
  /** Playing-surface size in millimetres. */
  width: number
  height: number
  /** Wooden strip width in millimetres. */
  frame: number
  stripe: Side
  /** Board corners in working-photo pixels, or null until the board is calibrated. */
  corners: Point[] | null
  area: AreaEdit | null
}

export const DEFAULT_SIZE_MM = 740
export const DEFAULT_FRAME_MM = 60

export const useBoardStore = create<BoardState>(() => ({
  width: DEFAULT_SIZE_MM,
  height: DEFAULT_SIZE_MM,
  frame: DEFAULT_FRAME_MM,
  stripe: 'bottom',
  corners: null,
  area: null,
}))
