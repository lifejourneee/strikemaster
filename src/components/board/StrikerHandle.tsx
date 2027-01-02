import type Konva from 'konva'
import { useState } from 'react'
import { Circle, Group, Line } from 'react-konva'
import { nearestStripe, startPoint, STRIKER_RADIUS, withStripe, type StripeTarget } from '@/engines/geometry/board'
import { D, type Point, plus } from '@/engines/geometry/vec'
import { circlePolygon } from '@/engines/rendering/routeView'
import type { Geometry } from '@/hooks/useGeometry'
import { placeStriker } from '@/store/actions'
import { STRIKER_FILL } from './palette'

interface Props {
  geometry: Geometry
  /** Striker offset along the current baseline, in mm. */
  x: number
  scale: number
  unit: number
  onDrag: (active: { target: StripeTarget | null } | null) => void
}

/** The yellow striker: draggable along any of the four baselines. */
export function StrikerHandle({ geometry, x, scale, unit, onDrag }: Props) {
  const { board, proj, back } = geometry
  const [preview, setPreview] = useState<{ p: Point; side: StripeTarget['side'] } | null>(null)
  if (!proj || !back) return null
  const home = startPoint(board, x)
  const [cx, cy] = proj(home)
  // While dragging, the drawn striker follows the snapped position.
  const p = preview?.p ?? home
  const radius = D(proj(p), proj([p[0] + STRIKER_RADIUS, p[1]]))
  const side = preview?.side ?? board.stripe
  const horizontal = side === 'left' || side === 'right'
  const chevrons: number[] = []
  for (const sign of [-1, 1]) {
    for (const [a, b] of [
      [6, -6],
      [12, 0],
      [6, 6],
    ]) {
      const q: Point = plus(p, horizontal ? [b, sign * a] : [sign * a, b])
      chevrons.push(...proj(q))
    }
  }
  const segments = [chevrons.slice(0, 6), chevrons.slice(6)]

  const snapTo = (node: Konva.Node) => {
    const target = nearestStripe(board, back([node.x(), node.y()]))
    if (target) {
      const point = startPoint(withStripe(board, target.side), target.pos)
      const at = proj(point)
      node.position({ x: at[0], y: at[1] })
      setPreview({ p: point, side: target.side })
    }
    return target
  }

  return (
    <Group>
      <Line listening={false} points={circlePolygon(proj, p, STRIKER_RADIUS)} closed fill={STRIKER_FILL} stroke="#fff9db" strokeWidth={Math.max(1, radius * 0.24)} />
      <Line listening={false} points={circlePolygon(proj, p, STRIKER_RADIUS)} closed stroke="#102720" strokeWidth={Math.max(0.8, radius * 0.14)} />
      {segments.map((s, i) => (
        <Line key={i} listening={false} points={s} stroke="#102720" strokeWidth={Math.max(1, unit * 1.6)} lineCap="round" lineJoin="round" />
      ))}
      <Circle
        x={cx}
        y={cy}
        radius={Math.max(radius * 1.3, 18 / scale)}
        fill="transparent"
        draggable
        onDragStart={(e) => onDrag({ target: snapTo(e.target) })}
        onDragMove={(e) => onDrag({ target: snapTo(e.target) })}
        onDragEnd={async (e) => {
          const node = e.target
          const target = snapTo(node)
          onDrag(null)
          setPreview(null)
          node.position({ x: cx, y: cy })
          if (target) await placeStriker(target.side, target.pos)
        }}
        onMouseEnter={(e) => (e.target.getStage()!.container().style.cursor = 'grab')}
        onMouseLeave={(e) => (e.target.getStage()!.container().style.cursor = '')}
      />
    </Group>
  )
}
