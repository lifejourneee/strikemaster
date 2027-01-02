import { Minus, Plus, RotateCcw, RotateCw, ScanSearch } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Slider } from '@/components/ui/slider'
import { validCrop, shiftWithin } from '@/engines/geometry/polygon'
import type { Point } from '@/engines/geometry/vec'
import { cropFrameLayout, cropFromFrame, cropHit, photoRotation, selectedPixels, turnCropPoints } from '@/engines/perspective/crop'
import { findOuterFrame } from '@/lib/detectionClient'
import { renderAligned, UNIT_SQUARE, WORK_MAX } from '@/lib/photo'
import { cancelCrop, commitCrop } from '@/store/actions'
import { useBoardStore } from '@/store/boardStore'
import { usePhotoStore } from '@/store/photoStore'

const HINT = 'Use Auto snip to find the wooden border, or drag the orange corners to crop manually.'

export function CropDialog() {
  const pending = usePhotoStore((s) => s.pendingCrop)
  return (
    <Dialog open={!!pending} onOpenChange={(open) => !open && cancelCrop()}>
      <DialogContent className="max-w-3xl sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Align &amp; Snip</DialogTitle>
          <DialogDescription>Keep the wooden frame in view, or crop tighter around the playing surface.</DialogDescription>
        </DialogHeader>
        {pending && <CropEditor image={pending.image} recrop={pending.recrop} />}
      </DialogContent>
    </Dialog>
  )
}

function CropEditor({ image, recrop }: { image: HTMLImageElement; recrop: boolean }) {
  const session = usePhotoStore((s) => s.session)
  const initial = recrop && session ? session.crop : null
  const [turns, setTurns] = useState(initial?.turns ?? 0)
  const [tilt, setTilt] = useState(initial?.tilt ?? 0)
  const [points, setPoints] = useState<Point[]>(initial ? initial.points.map((p): Point => [p[0], p[1]]) : UNIT_SQUARE)
  const [hint, setHint] = useState(HINT)
  const [busy, setBusy] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ id: number; start: Point; hit: number[]; points: Point[] } | null>(null)
  const rotation = useMemo(() => photoRotation(image.width, image.height, turns, tilt), [image, turns, tilt])

  const draw = useCallback(() => {
    const cv = canvas.current
    if (!cv) return
    const rect = cv.getBoundingClientRect()
    const frame = cropFrameLayout(rect.width, rect.height, rotation)
    const k = Math.min(2, window.devicePixelRatio || 1)
    if (!frame.width || !frame.height) return
    cv.width = Math.round(rect.width * k)
    cv.height = Math.round(rect.height * k)
    const c = cv.getContext('2d')!
    const W = frame.width * k
    const H = frame.height * k
    const pts = points.map(([x, y]): Point => [x * W, y * H])
    c.translate(frame.x * k, frame.y * k)
    renderAligned(c, image, rotation, W, H)
    c.beginPath()
    c.rect(0, 0, W, H)
    pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)))
    c.closePath()
    c.fillStyle = 'rgba(3,18,14,.68)'
    c.fill('evenodd')
    c.save()
    c.beginPath()
    pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)))
    c.closePath()
    c.clip()
    c.beginPath()
    const along = (a: Point, b: Point, f: number): Point => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
    for (const f of [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6]) {
      c.moveTo(...along(pts[0], pts[1], f))
      c.lineTo(...along(pts[3], pts[2], f))
      c.moveTo(...along(pts[0], pts[3], f))
      c.lineTo(...along(pts[1], pts[2], f))
    }
    c.lineWidth = k
    c.strokeStyle = '#ffffff66'
    c.stroke()
    c.restore()
    c.beginPath()
    pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)))
    c.closePath()
    c.lineWidth = 3 * k
    c.strokeStyle = '#42ffcb'
    c.stroke()
    for (const [x, y] of pts) {
      c.beginPath()
      c.arc(x, y, 7 * k, 0, 2 * Math.PI)
      c.fillStyle = '#ff8a00'
      c.fill()
      c.lineWidth = 2 * k
      c.strokeStyle = '#10392c'
      c.stroke()
    }
  }, [image, rotation, points])

  useEffect(draw, [draw])
  useEffect(() => {
    const cv = canvas.current
    if (!cv) return
    const observer = new ResizeObserver(draw)
    observer.observe(cv)
    return () => observer.disconnect()
  }, [draw])

  const layout = () => {
    const rect = canvas.current!.getBoundingClientRect()
    const frame = cropFrameLayout(rect.width, rect.height, rotation)
    return { rect, frame }
  }
  const normalised = (e: React.PointerEvent): Point => {
    const { rect, frame } = layout()
    return [(e.clientX - rect.left - frame.x) / frame.width, (e.clientY - rect.top - frame.y) / frame.height]
  }

  const selected = selectedPixels(points, rotation.width, rotation.height)

  const updateTilt = (value: number) => setTilt(Math.max(-45, Math.min(45, Math.round(value * 10) / 10)))
  const turn = (dir: number) => {
    setPoints((p) => turnCropPoints(p, dir))
    setTurns((t) => (t + dir + 4) % 4)
  }

  async function autoSnip() {
    setBusy(true)
    try {
      const scale = Math.min(1, WORK_MAX / Math.max(image.width, image.height))
      const size = { width: Math.max(1, Math.round(image.width * scale)), height: Math.max(1, Math.round(image.height * scale)) }
      const raw = document.createElement('canvas')
      raw.width = size.width
      raw.height = size.height
      raw.getContext('2d')!.drawImage(image, 0, 0, size.width, size.height)
      const { width, height, stripe, frame } = useBoardStore.getState()
      const edges = await findOuterFrame(raw, { width, height, stripe }, frame)
      raw.width = raw.height = 0
      if (!edges) return setHint('Could not find the board. Drag the orange corners to crop the photo manually.')
      const found = cropFromFrame(edges, size, image, rotation)
      if (!validCrop(found.points)) return setHint('Could not find a usable board outline. Drag the orange corners to crop manually.')
      setPoints(found.points)
      setHint(
        found.outOfBounds
          ? 'The frame may reach the photo edge. Check the crop before continuing.'
          : 'Check the wooden border. Adjust the orange corners if needed, then tap Snip & continue.',
      )
    } finally {
      setBusy(false)
    }
  }

  async function apply(snip: boolean) {
    setBusy(true)
    const error = await commitCrop(turns, tilt, points, snip)
    setBusy(false)
    if (error) setHint(error)
  }

  return (
    <div className="space-y-3">
      <p role="status" className="text-sm text-muted-foreground">
        {hint}
      </p>
      <div className="relative h-[46vh] min-h-64 overflow-hidden rounded-xl bg-[#081c18]">
        <canvas
          ref={canvas}
          aria-label="Photo crop selection; drag corners independently"
          className="absolute inset-0 size-full touch-none"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0 || drag.current) return
            const { frame } = layout()
            const start = normalised(e)
            const hit = cropHit(points, frame, start)
            if (!hit) return
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { id: e.pointerId, start, hit, points: points.map((p): Point => [p[0], p[1]]) }
          }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d) {
              const hit = cropHit(points, layout().frame, normalised(e))
              e.currentTarget.style.cursor = !hit ? 'default' : hit.length === 4 ? 'move' : 'crosshair'
              return
            }
            if (d.id !== e.pointerId) return
            const at = normalised(e)
            const next = shiftWithin(d.points, d.hit, [at[0] - d.start[0], at[1] - d.start[1]])
            if (validCrop(next)) setPoints(next)
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => {
            if (drag.current) setPoints(drag.current.points)
            drag.current = null
          }}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" size="sm" onClick={() => turn(-1)} aria-label="Rotate left 90 degrees">
          <RotateCcw /> 90°
        </Button>
        <div className="flex min-w-48 flex-1 items-center gap-2">
          <Button variant="outline" size="icon-sm" onClick={() => updateTilt(tilt - 0.1)} aria-label="Tilt left 0.1 degree">
            <Minus />
          </Button>
          <Slider min={-45} max={45} step={0.1} value={[tilt]} onValueChange={(v) => updateTilt(Array.isArray(v) ? v[0] : v)} aria-label="Straighten photo in degrees" />
          <Button variant="outline" size="icon-sm" onClick={() => updateTilt(tilt + 0.1)} aria-label="Tilt right 0.1 degree">
            <Plus />
          </Button>
          <output className="w-14 text-right text-sm tabular-nums">{tilt.toFixed(1)}°</output>
        </div>
        <Button variant="outline" size="sm" onClick={() => turn(1)} aria-label="Rotate right 90 degrees">
          90° <RotateCw />
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <output className="mr-auto text-xs text-muted-foreground tabular-nums">
          {selected[2]} × {selected[3]} px
        </output>
        <Button variant="secondary" size="sm" disabled={busy} onClick={autoSnip}>
          <ScanSearch /> Auto snip
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setTurns(0)
            setTilt(0)
            setPoints(UNIT_SQUARE)
            setHint(HINT)
          }}
        >
          Reset
        </Button>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => apply(false)}>
          Use full photo
        </Button>
        <Button size="sm" disabled={busy} onClick={() => apply(true)}>
          Snip &amp; continue
        </Button>
      </div>
    </div>
  )
}
