import {
  type BoardSpec,
  type DetectionRequest,
  type DetectionResponse,
  type DetectionResult,
  runDetection,
} from '@/engines/image-detection/detection'
import type { Point } from '@/engines/geometry/vec'
import type { DetectedCoin } from '@/types'

type Pending = { resolve: (r: DetectionResult) => void; reject: (e: Error) => void }

let worker: Worker | null | undefined
let nextId = 1
const pending = new Map<number, Pending>()

function getWorker(): Worker | null {
  if (worker !== undefined) return worker
  try {
    worker = new Worker(new URL('../workers/detection.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<DetectionResponse>) => {
      const entry = pending.get(e.data.id)
      if (!entry) return
      pending.delete(e.data.id)
      if ('error' in e.data) entry.reject(new Error(e.data.error))
      else entry.resolve(e.data.result)
    }
    worker.onerror = () => {
      // Fall back to the main thread if the worker cannot run.
      worker = null
      for (const [id, entry] of pending) {
        pending.delete(id)
        entry.reject(new Error('Detection worker failed'))
      }
    }
  } catch {
    worker = null
  }
  return worker
}

type Job<T extends DetectionRequest['type']> = Omit<Extract<DetectionRequest, { type: T }>, 'id'>

async function run<T extends DetectionRequest['type']>(job: Job<T>): Promise<Extract<DetectionResult, { type: T }>> {
  const id = nextId++
  const request = { ...job, id } as DetectionRequest
  const w = getWorker()
  if (!w) {
    return runDetection(request) as Extract<DetectionResult, { type: T }>
  }
  // The pixel buffer is a one-off copy, so hand it to the worker instead of cloning it.
  const result = await new Promise<DetectionResult>((resolve, reject) => {
    pending.set(id, { resolve, reject })
    w.postMessage(request, [request.data.buffer])
  })
  return result as Extract<DetectionResult, { type: T }>
}

export interface Pixels {
  data: Uint8ClampedArray
  w: number
  h: number
}

/** Reads pixels from a canvas; the returned buffer is owned by the caller. */
export function readPixels(canvas: HTMLCanvasElement): Pixels {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return { data, w: width, h: height }
}

export async function locateBoard(canvas: HTMLCanvasElement, board: BoardSpec): Promise<Point[] | null> {
  const { data, w, h } = readPixels(canvas)
  return (await run<'locate'>({ type: 'locate', data, w, h, board })).corners
}

export async function detectPieces(canvas: HTMLCanvasElement, board: BoardSpec, corners: Point[]): Promise<DetectedCoin[]> {
  const { data, w, h } = readPixels(canvas)
  return (await run<'coins'>({ type: 'coins', data, w, h, board, corners })).coins
}

export async function findOuterFrame(canvas: HTMLCanvasElement, board: BoardSpec, frame: number): Promise<Point[] | null> {
  const { data, w, h } = readPixels(canvas)
  return (await run<'frame'>({ type: 'frame', data, w, h, board, frame })).outer
}
