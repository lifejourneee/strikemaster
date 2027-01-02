import { create } from 'zustand'

export const MIN_ZOOM = 1
export const MAX_ZOOM = 6

interface ViewState {
  /** Zoom relative to the fitted board. */
  zoom: number
  /** Pan offset in screen pixels from the centred position. */
  pan: [number, number]
  setView: (zoom: number, pan: [number, number]) => void
  zoomBy: (factor: number) => void
  reset: () => void
}

export const useViewStore = create<ViewState>((set) => ({
  zoom: 1,
  pan: [0, 0],
  setView: (zoom, pan) => set({ zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom)), pan }),
  zoomBy: (factor) =>
    set((s) => {
      const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, s.zoom * factor))
      // Scale the pan with the zoom so the view stays centred on the same spot.
      return { zoom, pan: zoom === MIN_ZOOM ? [0, 0] : [(s.pan[0] * zoom) / s.zoom, (s.pan[1] * zoom) / s.zoom] }
    }),
  reset: () => set({ zoom: 1, pan: [0, 0] }),
}))
