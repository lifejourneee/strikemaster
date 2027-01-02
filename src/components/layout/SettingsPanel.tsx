import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import { setBoardSize, setPlayerDark, setStripe } from '@/store/actions'
import { DEFAULT_FRAME_MM, DEFAULT_SIZE_MM, useBoardStore } from '@/store/boardStore'
import { useCoinStore } from '@/store/coinStore'
import { usePreferencesStore } from '@/store/preferencesStore'
import { useUiStore } from '@/store/uiStore'
import { SIDES, type Side } from '@/types'

const SIDE_LABEL: Record<Side, string> = { bottom: 'Bottom', left: 'Left', top: 'Top', right: 'Right' }

/** Player colour, baseline and display options. Board size sits behind a disclosure. */
export function SettingsPanel() {
  const playerDark = useCoinStore((s) => s.playerDark)
  const { stripe, width, height, frame } = useBoardStore()
  const { whiteGuides, angleLabels, set } = usePreferencesStore()
  const showAll = useUiStore((s) => s.showAll)
  const [open, setOpen] = useState(false)

  return (
    <div className="space-y-3 rounded-2xl border bg-card p-4 shadow-sm">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
        <label className="flex items-center gap-2">
          <span className="text-muted-foreground">You play</span>
          <select
            value={playerDark ? 'black' : 'gold'}
            onChange={(e) => setPlayerDark(e.target.value === 'black')}
            className="h-9 rounded-lg border bg-background px-2"
          >
            <option value="black">Black coins</option>
            <option value="gold">Gold (white) coins</option>
          </select>
        </label>
        <div role="radiogroup" aria-label="Striker baseline" className="flex items-center gap-2">
          <span className="text-muted-foreground">Baseline</span>
          <div className="flex rounded-lg border bg-background p-0.5">
            {SIDES.map((side) => (
              <button
                key={side}
                type="button"
                role="radio"
                aria-checked={stripe === side}
                onClick={() => void setStripe(side)}
                className={cn('rounded-md px-3 py-1.5 text-xs font-medium', stripe === side && 'bg-primary text-primary-foreground')}
              >
                {SIDE_LABEL[side]}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <label className="flex items-center gap-2">
          <Switch checked={whiteGuides} onCheckedChange={(v) => set({ whiteGuides: v })} /> White dashed guides
        </label>
        <label className="flex items-center gap-2">
          <Switch checked={angleLabels} onCheckedChange={(v) => set({ angleLabels: v })} /> Angle labels
        </label>
        <label className="flex items-center gap-2">
          <Switch checked={showAll} onCheckedChange={(v) => useUiStore.setState({ showAll: v })} /> Show all solutions
        </label>
      </div>
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} className="group text-sm">
        <summary className="flex cursor-pointer list-none items-center gap-1 font-medium">
          Board size
          <span className="font-normal text-muted-foreground">
            {width / 10} × {height / 10} cm
          </span>
          <ChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" />
        </summary>
        <BoardSizeForm key={`${width}x${height}x${frame}`} width={width} height={height} frame={frame} onDone={() => setOpen(false)} />
      </details>
    </div>
  )
}

function BoardSizeForm({ width, height, frame, onDone }: { width: number; height: number; frame: number; onDone: () => void }) {
  const [w, setW] = useState(String(width / 10))
  const [h, setH] = useState(String(height / 10))
  const [f, setF] = useState(String(frame / 10))
  const apply = (e: React.FormEvent) => {
    e.preventDefault()
    const mm = (v: string, fallback: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, Number(v) || fallback / 10)) * 10)
    void setBoardSize(mm(w, DEFAULT_SIZE_MM, 30, 150), mm(h, DEFAULT_SIZE_MM, 30, 150), mm(f, DEFAULT_FRAME_MM, 0, 20))
    onDone()
  }
  const reset = () => {
    void setBoardSize(DEFAULT_SIZE_MM, DEFAULT_SIZE_MM, DEFAULT_FRAME_MM)
    onDone()
  }
  const field = 'h-9 w-24 rounded-lg border bg-background px-2'
  return (
    <form onSubmit={apply} className="mt-3 space-y-3">
      <p className="text-muted-foreground">
        Measure between the inner cushions. Width runs left to right and height bottom to top in the photo. The wooden strip is measured from the playing surface to the outside edge.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1">
          Width (cm)
          <input className={field} type="number" min={30} max={150} step={0.1} inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} />
        </label>
        <label className="grid gap-1">
          Height (cm)
          <input className={field} type="number" min={30} max={150} step={0.1} inputMode="decimal" value={h} onChange={(e) => setH(e.target.value)} />
        </label>
        <label className="grid gap-1">
          Wooden strip (cm)
          <input className={field} type="number" min={0} max={20} step={0.1} inputMode="decimal" value={f} onChange={(e) => setF(e.target.value)} />
        </label>
        <Button type="submit" size="sm">
          Apply size
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={reset}>
          Reset to 74 × 74
        </Button>
      </div>
    </form>
  )
}
