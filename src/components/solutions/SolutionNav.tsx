import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { useShots } from '@/hooks/useShots'
import { chooseSolution } from '@/store/actions'
import { useSolutionStore } from '@/store/solutionStore'
import { useUiStore } from '@/store/uiStore'

/** Back / Next through the available solutions, with the current position. */
export function SolutionNav() {
  const { shots } = useShots()
  const selected = useSolutionStore((s) => s.selected)
  const aimOn = useSolutionStore((s) => s.aimOn)
  const editing = useUiStore((s) => s.editing)
  const count = shots.length
  const index = count ? Math.min(selected, count - 1) : -1
  const active = count > 1 && !aimOn && !editing

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      // Leave arrow keys alone inside sliders, selects and text fields.
      if (el?.closest('input, select, textarea, [role="slider"], [role="radio"], dialog, [role="dialog"]')) return
      if (e.key === 'ArrowLeft' && index > 0) chooseSolution(index - 1)
      if (e.key === 'ArrowRight' && index < count - 1) chooseSolution(index + 1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [active, index, count])

  if (!active) return null
  return (
    <div className="flex items-center justify-center gap-3" role="group" aria-label="Browse solutions" data-keeps-playback>
      <Button variant="outline" size="sm" disabled={index <= 0} onClick={() => chooseSolution(index - 1)}>
        <ChevronLeft /> Back
      </Button>
      <output aria-live="polite" className="min-w-20 text-center text-sm font-medium tabular-nums">
        Solution {index + 1} / {count}
      </output>
      <Button variant="outline" size="sm" disabled={index >= count - 1} onClick={() => chooseSolution(index + 1)}>
        Next <ChevronRight />
      </Button>
    </div>
  )
}
