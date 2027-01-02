import { Line } from 'react-konva'
import { circlePolygon } from '@/engines/rendering/routeView'
import { D, type Point } from '@/engines/geometry/vec'
import type { Projection } from '@/engines/perspective/homography'
import { COIN_RADIUS } from '@/engines/geometry/board'
import { pieceStyle } from './palette'

interface PieceShapeProps {
  proj: Projection
  p: Point
  dark: boolean | null
  /** Radius in millimetres. */
  r?: number
  opacity?: number
}

/** A coin drawn with the board's perspective, following the look of the original app. */
export function PieceShape({ proj, p, dark, r = COIN_RADIUS, opacity = 1 }: PieceShapeProps) {
  if (r < 0.2) return null
  const [x, y] = proj(p)
  const size = D([x, y], proj([p[0] + r, p[1]]))
  if (!Number.isFinite(size) || size <= 0) return null
  const st = pieceStyle(dark)
  const spiral: number[] = []
  if (dark === false && size > 1.5) {
    for (let i = 0; i <= 72; i++) {
      const t = i / 72
      const a = 3.6 * Math.PI * t - 0.8
      const rho = r * (0.035 + 0.69 * t)
      spiral.push(...proj([p[0] + rho * Math.cos(a), p[1] + rho * Math.sin(a)]))
    }
  }
  return (
    <>
      <Line
        listening={false}
        opacity={opacity}
        points={circlePolygon(proj, p, r)}
        closed
        fillRadialGradientStartPoint={{ x: x - size * 0.32, y: y - size * 0.38 }}
        fillRadialGradientStartRadius={0}
        fillRadialGradientEndPoint={{ x, y }}
        fillRadialGradientEndRadius={size}
        fillRadialGradientColorStops={[0, st.light, 0.72, st.face, 1, st.edge]}
        stroke={st.rim}
        strokeWidth={Math.max(0.6, size * 0.085)}
        shadowColor="#160e064d"
        shadowOffsetY={size * 0.14}
        shadowBlur={size * 0.22}
      />
      {spiral.length > 0 && (
        <>
          <Line listening={false} opacity={opacity} points={spiral} stroke="#ffed94" strokeWidth={size * 0.235} lineCap="round" lineJoin="round" />
          <Line listening={false} opacity={opacity} points={spiral} stroke="#854408" strokeWidth={size * 0.15} lineCap="round" lineJoin="round" />
        </>
      )}
    </>
  )
}
