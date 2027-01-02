import { Layers, Play, Square, Crosshair } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { snapStart } from '@/engines/geometry/board'
import { useGeometry } from '@/hooks/useGeometry'
import { usePlayable, useShots } from '@/hooks/useShots'
import { chooseSolution, clearStriker, startAim, startPlayback, stopAim, stopPlayback } from '@/store/actions'
import { useBoardStore } from '@/store/boardStore'
import { useCoinStore } from '@/store/coinStore'
import { usePlaybackStore } from '@/store/playbackStore'
import { useSolutionStore } from '@/store/solutionStore'
import { useUiStore } from '@/store/uiStore'
import { AimPanel } from './AimPanel'
import { SolutionCard } from './SolutionCard'

export function SolutionsPanel() {
  const { board } = useGeometry()
  const { shots, shot, strikerX } = useShots()
  const { playable, coin } = usePlayable()
  const { coins, striker, target, playerDark } = useCoinStore()
  const { selected, aimOn, bearing } = useSolutionStore()
  const playing = usePlaybackStore((s) => s.playing)
  const editing = useUiStore((s) => s.editing)
  const ready = useBoardStore((s) => !!s.corners && !s.area)
  const index = shots.length ? Math.min(selected, shots.length - 1) : -1
  const list = useRef<HTMLOListElement>(null)

  // Keep the selected card visible when moving with Back / Next.
  useEffect(() => {
    list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [index, shots])

  const play = (i?: number) => {
    if (playing) return stopPlayback()
    if (i !== undefined) chooseSolution(i)
    startPlayback(i !== undefined ? (coins.find((c) => c.p === shots[i]?.p) ?? null) : coin)
  }

  let empty: string | null = null
  if (!ready) empty = 'Upload a photo and confirm the board area to see shots.'
  else if (editing) empty = 'Finish correcting the coins, then choose Find shots.'
  else if (!shots.length && !aimOn)
    empty = target
      ? 'No clear route to this coin. Move the striker or choose another target.'
      : striker !== null
        ? 'No route found here. Drag the striker to another position.'
        : `Check your colour and correct any missed or extra coins. You play ${playerDark ? 'black' : 'gold'}.`

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <div className="flex items-center gap-2">
        <Layers className="size-5" aria-hidden />
        <h2 className="text-xl font-semibold">Shot Solutions ({shots.length})</h2>
      </div>

      {empty ? (
        <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ol ref={list} className="max-h-[26rem] space-y-2 overflow-y-auto pr-1" aria-label="Shot solutions">
          {shots.map((s, i) => (
            <li key={`${s.pi}-${s.x}-${s.seq.join('')}-${s.angle}`}>
              <SolutionCard index={i} shot={s} board={board} coins={coins} selected={i === index && !aimOn} onSelect={() => chooseSolution(i)} onPlay={() => play(i)} />
            </li>
          ))}
        </ol>
      )}

      {striker !== null && !aimOn && (
        <p className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2 text-xs">
          Striker fixed at {(striker / 10).toFixed(1)} cm from your left
          <Button variant="link" size="xs" onClick={clearStriker}>
            Show all positions
          </Button>
        </p>
      )}

      {ready && !editing && (
        <>
          <Button
            size="lg"
            className="h-12 w-full rounded-full text-base"
            disabled={!playable}
            onClick={() => play()}
          >
            {playing ? <Square /> : <Play />}
            {playing ? 'Stop' : `Watch Strike${index >= 0 && !aimOn ? ` (Solution ${index + 1})` : ''}`}
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => (aimOn ? stopAim() : startAim(strikerX ?? snapStart(board, board.span / 2), shot?.angle ?? bearing))}
          >
            <Crosshair /> {aimOn ? 'Back to suggested shots' : 'Aim manually'}
          </Button>
          {aimOn && <AimPanel />}
        </>
      )}
    </div>
  )
}
