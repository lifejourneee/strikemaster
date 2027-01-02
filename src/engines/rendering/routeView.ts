import type { AimTrace, Shot } from '../../types'
import { aimLabel } from '../../utils/format'
import type { Board } from '../geometry/board'
import { D, type Point } from '../geometry/vec'
import type { Projection } from '../perspective/homography'

export const COLORS = { yellow: '#ffdb44', mint: '#42ffcb', red: '#ff785f', white: '#ffffff' } as const

export interface Arrow {
  a: Point
  b: Point
  color: string
}
export interface Ring {
  /** Centre in board millimetres. */
  p: Point
  r: number
  color: string
  dashed?: boolean
}
export interface Label {
  /** Anchor in photo pixels. */
  at: Point
  text: string
  color: string
  /** Vertical offset in units of the photo scale factor. */
  dy: number
}

/** Renderer-independent description of what to draw for one shot. */
export interface RouteView {
  /** Striker start in board millimetres. */
  start: Point | null
  arrows: Arrow[]
  rings: Ring[]
  labels: Label[]
  /** Rebound walls (0-3) with the contact point, for alignment guides. */
  walls: { at: Point; wall: number }[]
}

export type RouteInput =
  | { kind: 'shot'; shot: Shot }
  | { kind: 'trace'; trace: AimTrace; angleText: string; eligible: boolean; blocked: boolean }

/** Converts a calculated solution or a live aim trace into drawable primitives. */
export function buildRouteView(board: Board, proj: Projection, input: RouteInput): RouteView {
  const view: RouteView = { start: null, arrows: [], rings: [], labels: [], walls: [] }
  const top = board.stripe === 'top'
  const startDy = top ? 48 : -84

  if (input.kind === 'shot') {
    const s = input.shot
    const pts = s.line.map((p) => proj(p))
    view.start = s.line[0]
    for (let i = 1; i < pts.length; i++) view.arrows.push({ a: pts[i - 1], b: pts[i], color: COLORS.yellow })
    view.arrows.push({ a: proj(s.p), b: proj(s.pocket), color: COLORS.mint })
    view.rings.push(
      { p: s.p, r: 16, color: COLORS.mint },
      { p: s.pocket, r: 22, color: COLORS.mint },
      { p: s.line[s.line.length - 1], r: 20.5, color: COLORS.white, dashed: true },
    )
    view.labels.push({ at: pts[0], text: aimLabel(s), color: COLORS.yellow, dy: startDy })
    view.labels.push({ at: proj(s.p), text: 'Cut ' + s.cut.toFixed(1) + '°', color: COLORS.mint, dy: 44 })
    s.angles.forEach((a, i) => {
      view.rings.push({ p: s.line[i + 1], r: 6, color: COLORS.yellow })
      view.labels.push({ at: pts[i + 1], text: a.toFixed(1) + '°', color: COLORS.yellow, dy: s.seq[i] === 2 ? 35 : -62 })
      view.walls.push({ at: s.line[i + 1], wall: s.seq[i] })
    })
    return view
  }

  const { trace: t, eligible, blocked } = input
  const pts = t.line.map((p) => proj(p))
  view.start = t.line[0]
  for (let i = 1; i < pts.length; i++) {
    if (D(pts[i - 1], pts[i]) > 1) view.arrows.push({ a: pts[i - 1], b: pts[i], color: COLORS.yellow })
  }
  const last = t.line[t.line.length - 1]
  if (blocked && t.coin) {
    view.rings.push({ p: t.coin.p, r: 17, color: COLORS.red }, { p: last, r: 7, color: COLORS.red })
  } else if (t.coin && t.end) {
    const col = eligible ? COLORS.mint : COLORS.red
    view.rings.push({ p: t.coin.p, r: 16, color: col })
    const a = proj(t.coin.p)
    const b = proj(t.end.p)
    if (D(a, b) > 1) view.arrows.push({ a, b, color: col })
    if (t.end.coin) view.rings.push({ p: t.end.coin.p, r: 16, color: COLORS.red })
    if (t.end.pocket != null) view.rings.push({ p: board.pockets[t.end.pocket], r: 22, color: col })
    view.rings.push({ p: last, r: 20.5, color: COLORS.white, dashed: true })
  } else {
    view.rings.push({ p: last, r: 8, color: COLORS.red })
  }
  view.labels.push({ at: pts[0], text: input.angleText, color: COLORS.yellow, dy: startDy })
  if (t.coin && !blocked && t.cut !== undefined) {
    view.labels.push({
      at: proj(t.coin.p),
      text: 'Cut ' + t.cut.toFixed(1) + '°',
      color: eligible ? COLORS.mint : COLORS.red,
      dy: 44,
    })
  }
  t.angles.forEach((a, i) => {
    view.rings.push({ p: t.line[i + 1], r: 6, color: COLORS.yellow })
    view.labels.push({ at: pts[i + 1], text: a.toFixed(1) + '°', color: COLORS.yellow, dy: t.seq[i] === 2 ? 35 : -62 })
    view.walls.push({ at: t.line[i + 1], wall: t.seq[i] })
  })
  return view
}

/** A polygon approximating a circle of radius r (mm) around p, projected into the photo. */
export function circlePolygon(proj: Projection, p: Point, r: number, closed = false): number[] {
  const out: number[] = []
  const n = closed ? 49 : 48
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI) / 24
    out.push(...proj([p[0] + r * Math.cos(a), p[1] + r * Math.sin(a)]))
  }
  return out
}

/**
 * Alignment guides: a line through the striker start and each rebound point, drawn
 * perpendicular to the wall it meets and spanning the wooden frame.
 */
export function guideSegments(board: Board, proj: Projection, view: RouteView, frame: number): [Point, Point][] {
  if (!view.start) return []
  const wallOfStripe = ['left', 'right', 'top', 'bottom'].indexOf(board.stripe)
  const normals = [{ at: view.start, wall: wallOfStripe }, ...view.walls]
  return normals.map(({ at: [x, y], wall }): [Point, Point] =>
    wall < 2 ? [proj([-frame, y]), proj([board.bw + frame, y])] : [proj([x, -frame]), proj([x, board.bh + frame])],
  )
}

/** Dash pattern that fits whole dashes between the two ends of a guide. */
export function guideDash(length: number, size: number): number[] {
  const count = Math.max(2, Math.round((length / size + 3) / 9))
  const unit = length / (9 * count - 3)
  return [6 * unit, 3 * unit]
}

export interface PlacedLabel {
  x: number
  y: number
  width: number
  height: number
  text: string
  color: string
}

/**
 * Places labels inside a w x h photo, nudging any that would overlap an earlier one.
 * `u` scales all sizes with the photo; `measure` returns the text width at the label font.
 */
export function layoutLabels(
  labels: Label[],
  measure: (text: string) => number,
  u: number,
  w: number,
  h: number,
): PlacedLabel[] {
  const boxes: [number, number, number][] = []
  return labels.map(({ at, text, color, dy }) => {
    const width = measure(text) + 20 * u
    const x = Math.max(2, Math.min(w - width - 2, at[0] - width / 2))
    let y = Math.max(3, Math.min(h - 38 * u, at[1] + dy * u))
    for (let j = 0; j < 6 && boxes.some(([a, b, d]) => x < a + d && x + width > a && Math.abs(y - b) < 39 * u); j++) {
      y = y > 45 * u ? y - 41 * u : y + 85 * u
    }
    boxes.push([x, y, width])
    return { x, y, width, height: 35 * u, text, color }
  })
}
