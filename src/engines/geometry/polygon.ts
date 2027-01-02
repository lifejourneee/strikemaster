import { D, type Point, plus } from './vec'

const cross = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

/** True when segments a-b and c-d properly intersect. */
export function edgesCross(a: Point, b: Point, c: Point, d: Point): boolean {
  return cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const length = dx * dx + dy * dy
  const t = length ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length)) : 0
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
}

export function polygonContains(points: Point[], p: Point, tolerance = 0): boolean {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[j]
    const b = points[i]
    if (distanceToSegment(p, a, b) <= tolerance) return true
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside
  }
  return inside
}

/** A crop quadrilateral is usable when it has area, distinct corners and no self-intersection. */
export function validCrop(points: Point[]): boolean {
  const area = points.reduce((sum, p, i) => sum + p[0] * points[(i + 1) % 4][1] - p[1] * points[(i + 1) % 4][0], 0)
  const touches = (a: Point, b: Point, c: Point, d: Point) =>
    edgesCross(a, b, c, d) ||
    [distanceToSegment(a, c, d), distanceToSegment(b, c, d), distanceToSegment(c, a, b), distanceToSegment(d, a, b)].some((x) => x < 1e-8)
  return (
    Math.abs(area) > 0.0001 &&
    points.every((p, i) => D(p, points[(i + 1) % 4]) > 0.001) &&
    !touches(points[0], points[1], points[2], points[3]) &&
    !touches(points[1], points[2], points[3], points[0])
  )
}

/** True when the four corners lie inside a w x h photo and form a convex-enough board area. */
export function fitsBoardArea(points: Point[], w: number, h: number): boolean {
  return (
    points.length === 4 &&
    points.every(([x, y], i) => {
      const [u, v] = points[(i + 1) % 4]
      const [a, b] = points[(i + 2) % 4]
      return x >= 0 && x <= w && y >= 0 && y <= h && (u - x) * (b - v) - (v - y) * (a - u) > 0.025 * Math.min(w, h) ** 2
    })
  )
}

/** The default selection: a centred square covering 82% of the shorter photo side. */
export function centeredSquare(w: number, h: number): Point[] {
  const size = 0.82 * Math.min(w, h)
  const x = (w - size) / 2
  const y = (h - size) / 2
  return [
    [x, y],
    [x + size, y],
    [x + size, y + size],
    [x, y + size],
  ]
}

/** Moves the listed points by a shift clamped so none leaves the unit square. */
export function shiftWithin(points: Point[], hit: number[], delta: Point): Point[] {
  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max))
  const shift = [0, 1].map((i) => {
    const values = hit.map((j) => points[j][i])
    return clamp(delta[i], -Math.min(...values), 1 - Math.max(...values))
  }) as Point
  return points.map((p, i) => (hit.includes(i) ? plus(p, shift) : p))
}

function areaBounds(points: Point[]) {
  return [0, 1].map((i) => {
    const values = points.map((p) => p[i])
    const min = Math.min(...values)
    const max = Math.max(...values)
    return { center: (min + max) / 2, span: max - min }
  })
}

/** Current size of the selection (percent of the shorter photo side) and the largest allowed. */
export function areaSize(points: Point[], w: number, h: number): { value: number; max: number } {
  const [x, y] = areaBounds(points)
  const longest = Math.max(x.span, y.span)
  return {
    value: Math.round((100 * longest) / Math.min(w, h)),
    max: Math.floor((100 * longest * Math.min(w / x.span, h / y.span)) / Math.min(w, h)),
  }
}

/** Resizes the selection about its centre to `percent` of the shorter side, staying inside the photo. */
export function scaleArea(points: Point[], percent: number, w: number, h: number): Point[] {
  const bounds = areaBounds(points)
  const [x, y] = bounds
  const factor = Math.min(w / x.span, h / y.span, (percent * Math.min(w, h)) / (100 * Math.max(x.span, y.span)))
  return points.map(
    (p) =>
      p.map((v, i) => {
        const { center, span } = bounds[i]
        const half = (span * factor) / 2
        const limit = i ? h : w
        return Math.min(limit, Math.max(0, (v - center) * factor + Math.max(half, Math.min(limit - half, center))))
      }) as Point,
  )
}
