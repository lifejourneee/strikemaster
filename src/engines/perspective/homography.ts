import type { Point } from '../geometry/vec'

export type Projection = (p: ArrayLike<number>) => Point

/** Projective transform taking four source points onto four destination points. */
export function map4(from: Point[], to: Point[]): Projection {
  const M = from.flatMap(([x, y], i) => {
    const [u, v] = to[i]
    return [
      [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
      [0, 0, 0, x, y, 1, -v * x, -v * y, v],
    ]
  })
  for (let i = 0; i < 8; i++) {
    const p = M.slice(i).sort((a, b) => Math.abs(b[i]) - Math.abs(a[i]))[0]
    M[M.indexOf(p)] = M[i]
    M[i] = p.map((x) => x / p[i])
    for (let j = 0; j < 8; j++) {
      if (j !== i) {
        const factor = M[j][i]
        M[j] = M[j].map((x, k) => x - factor * M[i][k])
      }
    }
  }
  const [a, b, c, d, e, f, g, h] = M.map((r) => r[8])
  return (p) => {
    const x = p[0]
    const y = p[1]
    return [(a * x + b * y + c) / (g * x + h * y + 1), (d * x + e * y + f) / (g * x + h * y + 1)]
  }
}
