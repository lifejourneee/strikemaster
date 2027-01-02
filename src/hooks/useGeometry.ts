import { useMemo } from 'react'
import { type Board, createBoard } from '@/engines/geometry/board'
import { map4, type Projection } from '@/engines/perspective/homography'
import { useBoardStore } from '@/store/boardStore'
import { usePhotoStore } from '@/store/photoStore'

export interface Geometry {
  board: Board
  /** Board millimetres to working-photo pixels; null until the board is calibrated. */
  proj: Projection | null
  /** Working-photo pixels to board millimetres. */
  back: Projection | null
  /** Working photo size in pixels. */
  w: number
  h: number
}

export function useGeometry(): Geometry {
  const { width, height, stripe, corners } = useBoardStore()
  const session = usePhotoStore((s) => s.session)
  const board = useMemo(() => createBoard(width, height, stripe), [width, height, stripe])
  const maps = useMemo(
    () => (corners ? { proj: map4(board.square, corners), back: map4(corners, board.square) } : null),
    [corners, board.square],
  )
  return { board, proj: maps?.proj ?? null, back: maps?.back ?? null, w: session?.work.width ?? 0, h: session?.work.height ?? 0 }
}
