export type Point = [number, number]

export const rad = Math.PI / 180

export const D = (a: ArrayLike<number>, b: ArrayLike<number>): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1])

export const plus = (a: ArrayLike<number>, b: ArrayLike<number>, k = 1): Point => [
  a[0] + k * b[0],
  a[1] + k * b[1],
]

export const sub = (a: ArrayLike<number>, b: ArrayLike<number>): Point => plus(a, b, -1)

export const dot = (a: ArrayLike<number>, b: ArrayLike<number>): number => a[0] * b[0] + a[1] * b[1]

/** Unit vector pointing from a to b. */
export const unit = (a: ArrayLike<number>, b: ArrayLike<number>): Point => {
  const d = D(a, b)
  const [x, y] = sub(b, a)
  return [x / d, y / d]
}
