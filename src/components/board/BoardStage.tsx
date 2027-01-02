import type Konva from 'konva'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Image as KonvaImage, Layer, Line, Stage } from 'react-konva'
import { playerPoint, startPoint, withStripe, type StripeTarget } from '@/engines/geometry/board'
import { rad } from '@/engines/geometry/vec'
import { buildRouteView, circlePolygon } from '@/engines/rendering/routeView'
import { useGeometry } from '@/hooks/useGeometry'
import { useAim, usePlayable, useShots } from '@/hooks/useShots'
import { registerStage } from '@/lib/stageRegistry'
import { addCoin, setBearing } from '@/store/actions'
import { useBoardStore } from '@/store/boardStore'
import { useCoinStore } from '@/store/coinStore'
import { usePhotoStore } from '@/store/photoStore'
import { usePlaybackStore } from '@/store/playbackStore'
import { useSolutionStore } from '@/store/solutionStore'
import { useUiStore } from '@/store/uiStore'
import { MAX_ZOOM, MIN_ZOOM, useViewStore } from '@/store/viewStore'
import { AreaEditor } from './AreaEditor'
import { PiecesLayer } from './PiecesLayer'
import { PlaybackOverlay } from './PlaybackOverlay'
import { RouteOverlay } from './RouteOverlay'
import { StrikerHandle } from './StrikerHandle'

const SIDES = ['bottom', 'left', 'top', 'right'] as const

export function BoardStage() {
  const session = usePhotoStore((s) => s.session)
  const revision = usePhotoStore((s) => s.revision)
  const geometry = useGeometry()
  const { board, proj, back, w, h } = geometry
  const area = useBoardStore((s) => s.area)
  const { coins, target, playerDark } = useCoinStore()
  const { editing, tool, showAll } = useUiStore()
  const aimOn = useSolutionStore((s) => s.aimOn)
  const playing = usePlaybackStore((s) => s.playing)
  const { zoom, pan, setView } = useViewStore()
  const { shots, shot, strikerX } = useShots()
  const aim = useAim()
  const { playable, coin: playCoin } = usePlayable()

  const container = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage>(null)
  const [box, setBox] = useState({ cw: 0, vh: typeof window === 'undefined' ? 800 : window.innerHeight })
  const [ghosting, setGhosting] = useState(false)
  const [stripeDrag, setStripeDrag] = useState<{ target: StripeTarget | null } | null>(null)

  useLayoutEffect(() => {
    const el = container.current
    if (!el) return
    const update = () => setBox({ cw: el.clientWidth, vh: window.innerHeight })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])

  const fit = w && h && box.cw ? Math.min(box.cw / w, Math.max(320, box.vh * 0.7) / h) : 1
  const stageHeight = Math.round(h * fit) || 320
  const scale = fit * zoom
  const centreX = (box.cw - w * scale) / 2
  const centreY = (stageHeight - h * scale) / 2
  const unit = Math.min(w, h) / 750

  useEffect(() => {
    registerStage(stageRef.current)
    return () => registerStage(null)
  })

  const zoomAt = useCallback(
    (factor: number, at: { x: number; y: number }, extraPan: [number, number] = [0, 0]) => {
      const z = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom * factor))
      const real = z / zoom
      const pos = { x: centreX + pan[0], y: centreY + pan[1] }
      const next = { x: at.x - (at.x - pos.x) * real + extraPan[0], y: at.y - (at.y - pos.y) * real + extraPan[1] }
      const newCentre = [(box.cw - w * fit * z) / 2, (stageHeight - h * fit * z) / 2]
      setView(z, z === MIN_ZOOM ? [0, 0] : [next.x - newCentre[0], next.y - newCentre[1]])
    },
    [zoom, pan, centreX, centreY, box.cw, w, h, fit, stageHeight, setView],
  )

  const pinch = useRef<{ dist: number; centre: { x: number; y: number } } | null>(null)
  const steerPressed = useRef(false)

  const routes = useMemo(() => {
    if (!proj || editing || area) return { main: null, faint: [] }
    const main = aim
      ? buildRouteView(board, proj, { kind: 'trace', trace: aim.trace, angleText: aim.text, eligible: aim.report.eligible, blocked: aim.report.blocked })
      : shot
        ? buildRouteView(board, proj, { kind: 'shot', shot })
        : null
    const faint =
      showAll && !aim ? shots.filter((s) => s !== shot).slice(0, 40).map((s) => buildRouteView(board, proj, { kind: 'shot', shot: s })) : []
    return { main, faint }
  }, [board, proj, editing, area, aim, shot, shots, showAll])

  if (!session) return <div ref={container} className="w-full" />

  const pointer = (stage: Konva.Stage) => stage.getRelativePointerPosition()

  const steer = (stage: Konva.Stage) => {
    const pt = pointer(stage)
    if (!pt || !back) return
    const [x, y] = playerPoint(board, back([pt.x, pt.y]))
    if (Math.hypot(board.baseY - y, x - strikerX) > 8) setBearing(Math.atan2(board.baseY - y, x - strikerX) / rad)
  }

  const onBackgroundTap = (e: Konva.KonvaEventObject<Event>) => {
    const stage = e.target.getStage()
    if (!stage || e.target !== stage || !back || aimOn || area) return
    if (editing && (tool === 'addBlack' || tool === 'addGold')) {
      const pt = pointer(stage)
      if (pt && !addCoin(back([pt.x, pt.y]), tool === 'addBlack')) {
        useUiStore.setState({ message: 'That spot is taken or outside the board.' })
      }
    }
  }

  const onTouchMove = (e: Konva.KonvaEventObject<TouchEvent>) => {
    const [a, b] = [e.evt.touches[0], e.evt.touches[1]]
    const stage = e.target.getStage()
    if (!a || !b || !stage) return
    e.evt.preventDefault()
    if (stage.isDragging()) stage.stopDrag()
    const rect = stage.container().getBoundingClientRect()
    const centreNow = { x: (a.clientX + b.clientX) / 2 - rect.left, y: (a.clientY + b.clientY) / 2 - rect.top }
    const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
    const last = pinch.current
    pinch.current = { dist, centre: centreNow }
    if (last) zoomAt(dist / last.dist, centreNow, [centreNow.x - last.centre.x, centreNow.y - last.centre.y])
  }

  const touchMode = zoom > 1.01 || aimOn || !!area || editing
  const draggableStage = zoom > 1.01 && !aimOn && !area
  const cursor = area ? 'move' : aimOn ? 'crosshair' : undefined

  return (
    <div
      ref={container}
      className="relative w-full overflow-hidden rounded-2xl bg-[#112b26]"
      style={{ height: stageHeight, touchAction: touchMode ? 'none' : 'pan-y', cursor }}
    >
      {box.cw > 0 && (
        <Stage
          ref={stageRef}
          width={box.cw}
          height={stageHeight}
          scaleX={scale}
          scaleY={scale}
          x={centreX + pan[0]}
          y={centreY + pan[1]}
          draggable={draggableStage}
          onDragEnd={(e) => {
            if (e.target === e.target.getStage()) setView(zoom, [e.target.x() - centreX, e.target.y() - centreY])
          }}
          onWheel={(e) => {
            if (!e.evt.ctrlKey && !e.evt.metaKey) return
            e.evt.preventDefault()
            const stage = e.target.getStage()!
            const p = stage.getPointerPosition()
            if (p) zoomAt(e.evt.deltaY < 0 ? 1.12 : 1 / 1.12, p)
          }}
          onTouchMove={onTouchMove}
          onTouchEnd={() => (pinch.current = null)}
          onClick={onBackgroundTap}
          onTap={onBackgroundTap}
          onPointerDown={(e) => {
            const stage = e.target.getStage()
            if (aimOn && stage && e.target === stage) {
              steerPressed.current = true
              steer(stage)
            }
          }}
          onPointerMove={(e) => {
            const stage = e.target.getStage()
            if (steerPressed.current && stage) steer(stage)
          }}
          onPointerUp={() => (steerPressed.current = false)}
        >
          <Layer listening={false}>
            <KonvaImage key={revision} image={session.work} width={w} height={h} />
          </Layer>
          <Layer>
            {area && <AreaEditor w={w} h={h} k={1 / scale} />}
            {proj && !area && (
              <>
                <BoardOutline geometry={geometry} unit={unit} />
                {routes.faint.map((view, i) => (
                  <RouteOverlay key={i} geometry={geometry} view={view} unit={unit} faint />
                ))}
                {routes.main && !ghosting && !stripeDrag && (
                  <RouteOverlay geometry={geometry} view={routes.main} unit={unit} opacity={playing ? 0.68 : 1} />
                )}
                <PiecesLayer geometry={geometry} scale={scale} unit={unit} onGhost={setGhosting} />
                {stripeDrag && <StripeGuides geometry={geometry} active={stripeDrag.target} unit={unit} />}
                {!playing && !ghosting && (
                  <StrikerHandle geometry={geometry} x={strikerX} scale={scale} unit={unit} onDrag={setStripeDrag} />
                )}
              </>
            )}
          </Layer>
          <PlaybackOverlay geometry={geometry} playable={playable} coinDark={playCoin?.dark ?? (target ? target.dark : playerDark)} unit={unit} />
        </Stage>
      )}
      {coins.length === 0 && proj && !area && <span className="sr-only">No coins detected</span>}
    </div>
  )
}

function BoardOutline({ geometry, unit }: { geometry: ReturnType<typeof useGeometry>; unit: number }) {
  const { board, proj } = geometry
  if (!proj) return null
  const outline = [...board.square, board.square[0]].flatMap((p) => proj(p))
  return (
    <>
      <Line listening={false} points={outline} stroke="#ffffff" opacity={0.85} strokeWidth={2 * unit} />
      {board.pockets.map((p, i) => (
        <Line key={i} listening={false} points={circlePolygon(proj, p, 22, true)} stroke="#ffffff" opacity={0.55} strokeWidth={1.6 * unit} />
      ))}
    </>
  )
}

function StripeGuides({ geometry, active, unit }: { geometry: ReturnType<typeof useGeometry>; active: { target: StripeTarget | null }['target']; unit: number }) {
  const { board, proj } = geometry
  if (!proj) return null
  return (
    <>
      {SIDES.map((side) => {
        const b = withStripe(board, side)
        const color = active?.side === side ? '#42ffcb' : '#ffffffbd'
        return (
          <Line key={side} listening={false} points={[...proj(startPoint(b, b.lo)), ...proj(startPoint(b, b.hi))]} stroke={color} strokeWidth={3 * unit} lineCap="round" />
        )
      })}
    </>
  )
}
