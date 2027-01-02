import { useMemo } from 'react'
import { Group, Label, Line, Tag, Text } from 'react-konva'
import { D, type Point, plus, unit as unitVec } from '@/engines/geometry/vec'
import { circlePolygon, guideDash, guideSegments, layoutLabels, type RouteView } from '@/engines/rendering/routeView'
import type { Geometry } from '@/hooks/useGeometry'
import { useBoardStore } from '@/store/boardStore'
import { usePreferencesStore } from '@/store/preferencesStore'
import { INK } from './palette'

interface Props {
  geometry: Geometry
  view: RouteView
  /** Photo scale factor (photo size / 750). */
  unit: number
  /** Draw as a faint background route instead of the featured one. */
  faint?: boolean
  /** Fades the whole route, e.g. while the strike animation plays. */
  opacity?: number
}

let measureContext: CanvasRenderingContext2D | null = null
function measure(text: string, size: number): number {
  measureContext ??= document.createElement('canvas').getContext('2d')
  if (!measureContext) return text.length * size * 0.6
  measureContext.font = `bold ${size}px Arial`
  return measureContext.measureText(text).width
}

function Arrow({ a, b, color, u }: { a: Point; b: Point; color: string; u: number }) {
  const v = unitVec(a, b)
  const m = plus(a, v, D(a, b) * 0.59)
  const z = plus(m, v, -13 * u)
  const n: Point = [v[1], -v[0]]
  const head = [...plus(z, n, 6 * u), ...m, ...plus(z, n, -6 * u)]
  return (
    <>
      <Line listening={false} points={[...a, ...b]} stroke={INK} strokeWidth={6.1 * u} lineCap="round" />
      <Line listening={false} points={[...a, ...b]} stroke={color} strokeWidth={3.5 * u} lineCap="round" />
      <Line listening={false} points={head} closed stroke={INK} strokeWidth={4.1 * u} lineJoin="round" />
      <Line listening={false} points={head} closed fill={color} stroke={color} strokeWidth={1.5 * u} lineJoin="round" />
    </>
  )
}

export function RouteOverlay({ geometry, view, unit, faint = false, opacity = 1 }: Props) {
  const { board, proj, w, h } = geometry
  const { whiteGuides, angleLabels } = usePreferencesStore()
  const frame = useBoardStore((s) => s.frame)
  const labels = useMemo(
    () => (angleLabels && !faint ? layoutLabels(view.labels, (t) => measure(t, 22 * unit), unit, w, h) : []),
    [angleLabels, faint, view.labels, unit, w, h],
  )
  if (!proj) return null
  const guides = whiteGuides && !faint ? guideSegments(board, proj, view, frame) : []
  const size = Math.max(1.6, 2.6 * unit)
  return (
    <Group listening={false} opacity={faint ? 0.4 : opacity}>
      {guides.map(([a, b], i) => {
        const length = D(a, b)
        if (!Number.isFinite(length) || length < 1) return null
        const dash = guideDash(length, size)
        return (
          <Group key={`g${i}`}>
            <Line points={[...a, ...b]} stroke="rgba(31,24,14,.32)" strokeWidth={size * 1.55} dash={dash} />
            <Line points={[...a, ...b]} stroke="#fff" strokeWidth={size} dash={dash} />
          </Group>
        )
      })}
      {view.arrows.map((arrow, i) => (
        <Arrow key={`a${i}`} {...arrow} u={faint ? unit * 0.6 : unit} />
      ))}
      {!faint &&
        view.rings.map((ring, i) => {
          const points = circlePolygon(proj, ring.p, ring.r, true)
          const dash = ring.dashed ? [5 * unit, 6 * unit] : undefined
          return (
            <Group key={`r${i}`}>
              {!ring.dashed && <Line points={points} stroke={INK} strokeWidth={5.4 * unit} lineJoin="round" />}
              <Line points={points} stroke={ring.color} strokeWidth={2.8 * unit} dash={dash} lineJoin="round" />
            </Group>
          )
        })}
      {labels.map((l, i) => (
        <Label key={`l${i}`} x={l.x} y={l.y}>
          <Tag fill="#102720" cornerRadius={7 * unit} />
          <Text
            text={l.text}
            fill={l.color}
            fontStyle="bold"
            fontFamily="Arial"
            fontSize={22 * unit}
            padding={0}
            width={l.width}
            height={l.height}
            align="center"
            verticalAlign="middle"
          />
        </Label>
      ))}
    </Group>
  )
}
