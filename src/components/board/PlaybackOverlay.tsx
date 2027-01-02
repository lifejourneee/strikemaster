import type Konva from 'konva'
import { useEffect, useRef } from 'react'
import { Layer, Line } from 'react-konva'
import { shotFrame, shotPath, type PlayableShot } from '@/engines/animation/shotPath'
import { COIN_RADIUS, STRIKER_RADIUS } from '@/engines/geometry/board'
import { circlePolygon, COLORS } from '@/engines/rendering/routeView'
import type { Geometry } from '@/hooks/useGeometry'
import { stopPlayback } from '@/store/actions'
import { usePlaybackStore } from '@/store/playbackStore'
import { pieceStyle, STRIKER_FILL } from './palette'

interface Props {
  geometry: Geometry
  playable: PlayableShot | null
  coinDark: boolean | null
  unit: number
}

/**
 * Draws the striker and coin moving along the solved route (simplified playback).
 * Frames are drawn straight onto Konva nodes, so React does not re-render per frame.
 */
export function PlaybackOverlay({ geometry, playable, coinDark, unit }: Props) {
  const { board, proj } = geometry
  const { playing, request } = usePlaybackStore()
  const layer = useRef<Konva.Layer>(null)
  const striker = useRef<Konva.Line>(null)
  const strikerRing = useRef<Konva.Line>(null)
  const coin = useRef<Konva.Line>(null)
  const coinRing = useRef<Konva.Line>(null)
  const flash = useRef<Konva.Line>(null)
  const pocketRing = useRef<Konva.Line>(null)

  useEffect(() => {
    const nodes = [striker, strikerRing, coin, coinRing, flash, pocketRing].map((r) => r.current)
    const l = layer.current
    if (!playing || !playable || !proj || !l || nodes.some((n) => !n)) {
      nodes.forEach((n) => n?.visible(false))
      l?.batchDraw()
      return
    }
    const route = shotPath(board, playable)
    if (!route.legs.length) {
      stopPlayback()
      return
    }
    const [s, sr, c, cr, f, pr] = nodes as Konva.Line[]
    const color = route.eligible ? COLORS.mint : COLORS.red
    cr.stroke(color)
    pr.stroke(color)
    let raf = 0
    let begin: number | undefined
    const tick = (time: number) => {
      begin ??= time
      const ms = time - begin
      const frame = shotFrame(route, ms)
      if (frame.after > 740) {
        stopPlayback()
        return
      }
      const sink = Math.max(0, Math.min(1, 1 - frame.after / 190))
      const sr0 = STRIKER_RADIUS * (route.foul ? sink : 1)
      s.visible(sr0 > 0.2).points(circlePolygon(proj, frame.striker, Math.max(sr0, 0.2)))
      sr.visible(sr0 > 0.2).points(circlePolygon(proj, frame.striker, Math.max(sr0, 0.2), true))
      if (frame.marker) {
        const scale = route.pocket != null ? sink : 1
        const r = COIN_RADIUS * scale
        c.visible(r > 0.2).points(circlePolygon(proj, frame.marker, Math.max(r, 0.2)))
        cr.visible(scale > 0.1).points(circlePolygon(proj, frame.marker, 17.5 * scale, true))
        if (route.coin && ms >= route.hit && ms < route.hit + 180) {
          f.visible(true).opacity(1 - (ms - route.hit) / 180).points(circlePolygon(proj, route.coin, 17 + (ms - route.hit) * 0.11, true))
        } else f.visible(false)
        if (route.pocket != null && frame.after >= 0 && route.end) pr.visible(true).points(circlePolygon(proj, route.end, 23, true))
      }
      l.batchDraw()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      nodes.forEach((n) => n?.visible(false))
      l.batchDraw()
    }
  }, [playing, request, playable, board, proj, coinDark])

  const style = pieceStyle(coinDark)
  return (
    <Layer ref={layer} listening={false}>
      <Line ref={striker} visible={false} closed fill={STRIKER_FILL} opacity={0.93} points={[]} />
      <Line ref={strikerRing} visible={false} stroke="#fff5af" strokeWidth={3 * unit} points={[]} />
      <Line ref={coin} visible={false} closed fill={style.face} stroke={style.rim} strokeWidth={2 * unit} points={[]} />
      <Line ref={coinRing} visible={false} stroke={COLORS.mint} strokeWidth={3 * unit} points={[]} />
      <Line ref={flash} visible={false} stroke="#fff" strokeWidth={3 * unit} points={[]} />
      <Line ref={pocketRing} visible={false} stroke={COLORS.mint} strokeWidth={3 * unit} points={[]} />
    </Layer>
  )
}
