import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { useAim, useShots } from '@/hooks/useShots'
import { setBearing } from '@/store/actions'
import { useCoinStore } from '@/store/coinStore'
import { useSolutionStore } from '@/store/solutionStore'
import { circleAngle, heading, pocketName } from '@/utils/format'

/** Hold a button to repeat a 0.1° step, as in the original app. */
function StepButton({ step, label, children }: { step: number; label: string; children: React.ReactNode }) {
  const timer = useRef(0)
  const stop = () => {
    clearTimeout(timer.current)
    timer.current = 0
  }
  useEffect(() => stop, [])
  const tick = (delay: number) => {
    setBearing(useSolutionStore.getState().bearing + step)
    timer.current = window.setTimeout(() => tick(60), delay)
  }
  return (
    <Button
      variant="outline"
      size="sm"
      aria-label={label}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return
        stop()
        e.currentTarget.setPointerCapture(e.pointerId)
        tick(350)
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onBlur={stop}
      onClick={(e) => {
        // Pointer presses already stepped; this handles keyboard activation only.
        if (!e.detail) setBearing(useSolutionStore.getState().bearing + step)
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </Button>
  )
}

export function AimPanel() {
  const aim = useAim()
  const { shots } = useShots()
  const target = useCoinStore((s) => s.target)
  const bearing = useSolutionStore((s) => s.bearing)
  const ordered = useMemo(
    () =>
      shots
        .filter((s) => !target || s.p === target.p)
        .map((s) => ({ s, a: circleAngle(s.angle) }))
        .sort((a, b) => a.a - b.a),
    [shots, target],
  )
  if (!aim) return null
  const selected = ordered.findIndex((o) => o.s === aim.closest.shot && Math.abs(circleAngle(o.a - bearing + 180) - 180) < 0.05)
  const step = (dir: number) => {
    if (!ordered.length) return
    if (selected >= 0) return setBearing(ordered[(selected + dir + ordered.length) % ordered.length].a)
    const pick = dir === 1 ? ordered.find((o) => o.a > bearing) || ordered[0] : [...ordered].reverse().find((o) => o.a < bearing) || ordered[ordered.length - 1]
    setBearing(pick.a)
  }
  return (
    <div className="space-y-3 rounded-2xl border bg-secondary/50 p-4 text-sm">
      <div className="flex items-center justify-between">
        <label htmlFor="bearing" className="font-medium">
          Striker angle
        </label>
        <output id="bearing" className="font-semibold tabular-nums">
          {aim.text}
        </output>
      </div>
      <Slider min={0} max={360} step={0.1} value={[bearing]} onValueChange={(v) => setBearing(Array.isArray(v) ? v[0] : v)} aria-label="Striker angle in degrees" />
      <div className="flex items-center gap-2">
        <StepButton step={-0.1} label="Decrease angle by 0.1 degrees">
          <Minus /> 0.1°
        </StepButton>
        <Button variant="secondary" size="sm" className="flex-1" disabled={!aim.closest.shot} onClick={() => aim.closest.shot && setBearing(aim.closest.shot.angle)}>
          Nearest shot
        </Button>
        <StepButton step={0.1} label="Increase angle by 0.1 degrees">
          <Plus /> 0.1°
        </StepButton>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon-sm" aria-label="Previous shot angle" disabled={!ordered.length} onClick={() => step(-1)}>
          <ChevronLeft />
        </Button>
        <select
          aria-label="All available shot angles"
          disabled={!ordered.length}
          value={selected >= 0 ? String(selected) : ''}
          onChange={(e) => e.target.value !== '' && setBearing(ordered[Number(e.target.value)].a)}
          className="h-8 min-w-0 flex-1 rounded-lg border bg-background px-2 text-xs"
        >
          <option value="">{ordered.length ? `${ordered.length} shot${ordered.length === 1 ? '' : 's'} · Select angle` : 'No shots here'}</option>
          {ordered.map((o, i) => (
            <option key={i} value={i}>
              {i + 1}/{ordered.length} · {o.a.toFixed(1)}° · {heading(o.s)} · {pocketName(o.s)}
            </option>
          ))}
        </select>
        <Button variant="outline" size="icon-sm" aria-label="Next shot angle" disabled={!ordered.length} onClick={() => step(1)}>
          <ChevronRight />
        </Button>
      </div>
      <p role="status" className="font-medium text-primary">
        {aim.report.status}
      </p>
      <p className="text-muted-foreground">{aim.guidance}</p>
      <p className="text-xs text-muted-foreground">
        Drag on the board to steer. From your seat, 0° points right, 90° forward, 180° left and 270° back. Tap a coin of your colour to lock it as the target. Ideal rebounds only, up to three.
      </p>
    </div>
  )
}
