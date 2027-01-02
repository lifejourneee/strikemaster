import type { Point } from '@/engines/geometry/vec'
import { type PhotoRotation, photoRotation, selectedPixels } from '@/engines/perspective/crop'
import type { PhotoCrop, PhotoSession } from '@/store/photoStore'

/** Working photos are downscaled so their longer side is at most this many pixels. */
export const WORK_MAX = 1000

export const UNIT_SQUARE: Point[] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
]

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Unable to read this photo. Try a JPEG, PNG or WebP.'))
    img.src = src
  })
}

export async function loadImageFile(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    return await loadImage(url)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Frees the pixel memory of a canvas that is no longer needed. */
export function releaseCanvas(canvas: HTMLCanvasElement | null | undefined) {
  if (canvas) canvas.width = canvas.height = 0
}

/**
 * Draws the rotated original into c, optionally cropped to `rect` and clipped to the
 * normalised quadrilateral `points`. Both the preview and the final crop sample the
 * original, never an earlier rotation.
 */
export function renderAligned(
  c: CanvasRenderingContext2D,
  source: CanvasImageSource & { width: number; height: number },
  rotation: PhotoRotation,
  W: number,
  H: number,
  rect?: [number, number, number, number],
  points?: Point[],
) {
  const { angle, width, height } = rotation
  const [x, y, rw, rh] = rect ?? [0, 0, width, height]
  c.save()
  c.fillStyle = '#081c18'
  c.fillRect(0, 0, W, H)
  if (points) {
    c.beginPath()
    points.forEach(([px, py], i) => {
      const point: Point = [((px * width - x) * W) / rw, ((py * height - y) * H) / rh]
      if (i) c.lineTo(...point)
      else c.moveTo(...point)
    })
    c.closePath()
    c.clip()
  }
  c.scale(W / rw, H / rh)
  c.translate(width / 2 - x, height / 2 - y)
  c.rotate(angle)
  c.drawImage(source, -source.width / 2, -source.height / 2)
  c.restore()
}

/** Produces the working canvas for a crop (`snip` false keeps the whole rotated photo). */
export function buildSession(
  original: HTMLImageElement,
  turns: number,
  tilt: number,
  points: Point[],
  snip: boolean,
): PhotoSession {
  const rotation = photoRotation(original.width, original.height, turns, tilt)
  const rect = snip ? selectedPixels(points, rotation.width, rotation.height) : ([0, 0, rotation.width, rotation.height] as const)
  const [, , width, height] = rect
  const scale = Math.min(1, WORK_MAX / Math.max(width, height))
  const work = document.createElement('canvas')
  work.width = Math.max(1, Math.round(width * scale))
  work.height = Math.max(1, Math.round(height * scale))
  const cropPoints = snip ? points.map((p): Point => [p[0], p[1]]) : UNIT_SQUARE
  renderAligned(work.getContext('2d', { willReadFrequently: true })!, original, rotation, work.width, work.height, [...rect], snip ? cropPoints : undefined)
  const crop: PhotoCrop = { ...rotation, turns, tilt, rect: [...rect], points: cropPoints }
  return { original, crop, work, sample: false }
}

/** The sample board is used as-is, scaled to the working size. */
export function buildSampleSession(original: HTMLImageElement): PhotoSession {
  const scale = Math.min(1, WORK_MAX / Math.max(original.width, original.height))
  const work = document.createElement('canvas')
  work.width = Math.round(original.width * scale)
  work.height = Math.round(original.height * scale)
  work.getContext('2d', { willReadFrequently: true })!.drawImage(original, 0, 0, work.width, work.height)
  const crop: PhotoCrop = {
    angle: 0,
    width: original.width,
    height: original.height,
    rect: [0, 0, original.width, original.height],
    turns: 0,
    tilt: 0,
    points: UNIT_SQUARE,
  }
  return { original, crop, work, sample: true }
}
