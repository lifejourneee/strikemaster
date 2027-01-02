import { create } from 'zustand'
import type { CropGeometry } from '@/engines/perspective/reframe'

export interface PhotoCrop extends CropGeometry {
  /** Fine rotation in degrees. */
  tilt: number
}

/** The original photo, how it was cropped, and the downscaled canvas all engines use. */
export interface PhotoSession {
  original: HTMLImageElement
  crop: PhotoCrop
  work: HTMLCanvasElement
  sample: boolean
}

interface PhotoState {
  session: PhotoSession | null
  /** An image waiting for the crop dialog; `recrop` when re-aligning the current photo. */
  pendingCrop: { image: HTMLImageElement; recrop: boolean } | null
  loading: boolean
  error: string | null
  /** Bumped whenever the working canvas changes so layers can redraw. */
  revision: number
}

export const usePhotoStore = create<PhotoState>(() => ({
  session: null,
  pendingCrop: null,
  loading: false,
  error: null,
  revision: 0,
}))
