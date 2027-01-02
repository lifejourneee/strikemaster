import { useRef } from 'react'
import { Circle, Group, Line, Shape } from 'react-konva'
import { fitsBoardArea } from '@/engines/geometry/polygon'
import type { Point } from '@/engines/geometry/vec'
import { setAreaPoints } from '@/store/actions'
import { useBoardStore } from '@/store/boardStore'

interface Props {
  w: number
  h: number
  /** Screen-size compensation: 1 / stage scale. */
  k: number
}

const clampPoint = ([x, y]: Point, w: number, h: number): Point => [Math.max(0, Math.min(w, x)), Math.max(0, Math.min(h, y))]

/** Four draggable corners (plus a centre handle) that define the playing area. */
export function AreaEditor({ w, h, k }: Props) {
  const area = useBoardStore((s) => s.area)
  const origin = useRef<Point[] | null>(null)
  if (!area) return null
  const pts = area.points
  const center: Point = [pts.reduce((s, p) => s + p[0], 0) / 4, pts.reduce((s, p) => s + p[1], 0) / 4]
  const r = 9 * k

  const moveCorner = (i: number, x: number, y: number) => {
    const next = pts.map((p, j): Point => (j === i ? clampPoint([x, y], w, h) : p))
    if (fitsBoardArea(next, w, h)) setAreaPoints(next)
    return next[i]
  }

  return (
    <Group>
      <Shape
        listening={false}
        sceneFunc={(ctx) => {
          // Konva has no even-odd fill, so use the native context to punch out the board area.
          const native = ctx._context
          native.beginPath()
          native.rect(0, 0, w, h)
          pts.forEach(([x, y], i) => (i ? native.lineTo(x, y) : native.moveTo(x, y)))
          native.closePath()
          native.fillStyle = 'rgba(5,25,21,.63)'
          native.fill('evenodd')
        }}
      />
      <Line listening={false} points={pts.flat()} closed stroke="#092d26" strokeWidth={4 * k} />
      <Line listening={false} points={pts.flat()} closed stroke="#42ffcb" strokeWidth={2 * k} />
      {pts.map(([x, y], i) => (
        <Group key={i}>
          <Circle
            x={x}
            y={y}
            radius={Math.max(r, 16 * k)}
            fill="rgba(255,255,255,.01)"
            draggable
            onDragMove={(e) => {
              const [nx, ny] = moveCorner(i, e.target.x(), e.target.y())
              e.target.position({ x: nx, y: ny })
            }}
            onDragEnd={(e) => e.target.position({ x: pts[i][0], y: pts[i][1] })}
          />
          <Circle listening={false} x={x} y={y} radius={r} fill="#fff" stroke="#104c40" strokeWidth={2 * k} />
          <Circle listening={false} x={x} y={y} radius={r * 0.47} fill="#00866b" />
        </Group>
      ))}
      <Circle
        x={center[0]}
        y={center[1]}
        radius={Math.max(15 * k, 20 * k)}
        fill="#103e35eb"
        stroke="#fff"
        strokeWidth={1.5 * k}
        draggable
        onDragStart={() => (origin.current = pts.map((p): Point => [p[0], p[1]]))}
        onDragMove={(e) => {
          const start = origin.current
          if (!start) return
          const c0: Point = [start.reduce((s, p) => s + p[0], 0) / 4, start.reduce((s, p) => s + p[1], 0) / 4]
          let dx = e.target.x() - c0[0]
          let dy = e.target.y() - c0[1]
          dx = Math.min(w - Math.max(...start.map((p) => p[0])), Math.max(-Math.min(...start.map((p) => p[0])), dx))
          dy = Math.min(h - Math.max(...start.map((p) => p[1])), Math.max(-Math.min(...start.map((p) => p[1])), dy))
          const next = start.map((p): Point => [p[0] + dx, p[1] + dy])
          if (fitsBoardArea(next, w, h)) setAreaPoints(next)
          e.target.position({ x: c0[0] + dx, y: c0[1] + dy })
        }}
        onDragEnd={() => (origin.current = null)}
      />
    </Group>
  )
}
