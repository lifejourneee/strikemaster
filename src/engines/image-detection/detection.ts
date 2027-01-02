import type { DetectedCoin, Side } from '../../types'
import { createBoard } from '../geometry/board'
import type { Point } from '../geometry/vec'
import { detectCoins } from '../coin-detection/detectCoins'
import { map4 } from '../perspective/homography'
import { locate } from './locate'
import { outerBoard } from './outerBoard'

/** Board parameters the detectors need (millimetres). */
export interface BoardSpec {
  width: number
  height: number
  stripe: Side
}

interface PixelRequest {
  id: number
  /** RGBA pixels, w*h*4 long. */
  data: Uint8ClampedArray
  w: number
  h: number
  board: BoardSpec
}

export type DetectionRequest =
  /** Find the printed board corners from the red base circles. */
  | (PixelRequest & { type: 'locate' })
  /** Find coins inside the board whose photo corners are already known. */
  | (PixelRequest & { type: 'coins'; corners: Point[] })
  /** Find the outer wooden frame; `frame` is the expected strip width in mm. */
  | (PixelRequest & { type: 'frame'; frame: number })

export type DetectionResult =
  | { type: 'locate'; corners: Point[] | null }
  | { type: 'coins'; coins: DetectedCoin[] }
  | { type: 'frame'; outer: Point[] | null }

export type DetectionResponse = { id: number; result: DetectionResult } | { id: number; error: string }

/** Pure entry point shared by the worker and the tests. */
export function runDetection(req: DetectionRequest): DetectionResult {
  const board = createBoard(req.board.width, req.board.height, req.board.stripe)
  switch (req.type) {
    case 'locate':
      return { type: 'locate', corners: locate(board, req.data, req.w, req.h) ?? null }
    case 'coins': {
      const proj = map4(board.square, req.corners)
      return { type: 'coins', coins: detectCoins(board, req.data, req.w, proj) }
    }
    case 'frame':
      return { type: 'frame', outer: outerBoard(board, req.data, req.w, req.h, req.frame) }
  }
}
