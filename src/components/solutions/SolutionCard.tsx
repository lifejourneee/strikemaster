import { Play } from 'lucide-react'
import type { Board } from '@/engines/geometry/board'
import { difficulty } from '@/engines/shot-solver/difficulty'
import { cn } from '@/lib/utils'
import type { Coin, Shot } from '@/types'
import { aimLabel, heading, pocketName } from '@/utils/format'
import { ShotThumbnail } from './ShotThumbnail'

const BADGE = {
  Easy: 'bg-emerald-100 text-emerald-800',
  Medium: 'bg-amber-100 text-amber-800',
  Difficult: 'bg-red-100 text-red-700',
} as const

interface Props {
  index: number
  shot: Shot
  board: Board
  coins: Coin[]
  selected: boolean
  onSelect: () => void
  onPlay: () => void
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function SolutionCard({ index, shot, board, coins, selected, onSelect, onPlay }: Props) {
  const level = difficulty(shot)
  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-2xl border bg-card p-2.5 transition-shadow hover:shadow-md',
        selected && 'border-emerald-500 bg-emerald-50/60 shadow-sm',
      )}
    >
      <button type="button" onClick={onSelect} aria-pressed={selected} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <ShotThumbnail board={board} coins={coins} shot={shot} className="size-16 shrink-0 rounded-lg" />
        <span className="min-w-0 space-y-0.5">
          <span className="flex items-center gap-2 font-semibold">
            Solution {index + 1}
            <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', BADGE[level])}>{level}</span>
          </span>
          <span className="block truncate text-sm">{capitalise(pocketName(shot))} pocket</span>
          <span className="block truncate text-xs text-muted-foreground">
            {aimLabel(shot)} · {heading(shot)} · cut {shot.cut.toFixed(0)}°
          </span>
        </span>
      </button>
      <button
        type="button"
        aria-label={`Watch strike for solution ${index + 1}`}
        onClick={onPlay}
        className={cn('grid size-10 shrink-0 place-items-center rounded-full border', selected ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}
      >
        <Play className="size-4" />
      </button>
    </div>
  )
}
