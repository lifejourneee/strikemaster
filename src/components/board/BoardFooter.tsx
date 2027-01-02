import { Maximize2, Play, Target, ZoomIn, ZoomOut } from 'lucide-react'
import { SolutionNav } from '@/components/solutions/SolutionNav'
import { usePlayable } from '@/hooks/useShots'
import { cn } from '@/lib/utils'
import { startPlayback, stopPlayback } from '@/store/actions'
import { useBoardStore } from '@/store/boardStore'
import { usePlaybackStore } from '@/store/playbackStore'
import { useViewStore } from '@/store/viewStore'

/** Plan / Animate switch plus zoom and fullscreen controls. */
export function BoardFooter({ fullscreenTarget }: { fullscreenTarget: () => HTMLElement | null }) {
  const playing = usePlaybackStore((s) => s.playing)
  const { zoomBy, reset, zoom } = useViewStore()
  const { playable, coin } = usePlayable()
  const ready = useBoardStore((s) => !!s.corners && !s.area)
  return (
    <div className="space-y-3">
      <SolutionNav />
      <div className="flex items-center justify-between gap-2">
      <span className="hidden w-28 sm:block" />
      <div className="flex rounded-full border bg-card p-1 shadow-sm" role="group" aria-label="View mode">
        <button
          type="button"
          onClick={stopPlayback}
          aria-pressed={!playing}
          className={cn('flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium', !playing && 'bg-accent text-primary')}
        >
          <Target className="size-4" /> Plan
        </button>
        <button
          type="button"
          disabled={!ready || !playable}
          onClick={() => startPlayback(coin)}
          aria-pressed={playing}
          className={cn('flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium disabled:opacity-40', playing && 'bg-accent text-primary')}
        >
          <Play className="size-4" /> Animate
        </button>
      </div>
      <div className="flex w-28 justify-end gap-1">
        <button type="button" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => zoomBy(1 / 1.3)} className="grid size-9 place-items-center rounded-xl border bg-card disabled:opacity-40">
          <ZoomOut className="size-4" />
        </button>
        <button type="button" aria-label="Zoom in" onClick={() => zoomBy(1.3)} className="grid size-9 place-items-center rounded-xl border bg-card">
          <ZoomIn className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Fullscreen"
          onClick={() => {
            reset()
            const el = fullscreenTarget()
            if (!el) return
            if (document.fullscreenElement) void document.exitFullscreen()
            else void el.requestFullscreen?.()
          }}
          className="grid size-9 place-items-center rounded-xl border bg-card"
        >
          <Maximize2 className="size-4" />
        </button>
      </div>
    </div>
    </div>
  )
}
