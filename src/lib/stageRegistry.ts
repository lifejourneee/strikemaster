import type Konva from 'konva'

let stage: Konva.Stage | null = null
export const registerStage = (s: Konva.Stage | null) => {
  stage = s
}

/** Renders the whole working photo (not the zoomed viewport) to a PNG data URL. */
export function exportBoardPng(width: number, height: number): string | null {
  if (!stage) return null
  const scale = stage.scaleX()
  return stage.toDataURL({ x: stage.x(), y: stage.y(), width: width * scale, height: height * scale, pixelRatio: 1 / scale })
}
