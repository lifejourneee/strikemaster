import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { areaSize, fitsBoardArea, scaleArea } from '@/engines/geometry/polygon'
import { applyArea, cancelArea, resetArea, setAreaPoints } from '@/store/actions'
import { useBoardStore } from '@/store/boardStore'
import { usePhotoStore } from '@/store/photoStore'

/** Controls shown while the four board corners are being adjusted. */
export function AreaBar() {
  const area = useBoardStore((s) => s.area)
  const session = usePhotoStore((s) => s.session)
  if (!area || !session) return null
  const { width: w, height: h } = session.work
  const size = areaSize(area.points, w, h)
  const valid = fitsBoardArea(area.points, w, h)
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-3 shadow-sm">
      <label className="flex min-w-52 flex-1 items-center gap-3 text-sm">
        Size
        <Slider
          min={20}
          max={Math.max(21, size.max)}
          step={1}
          value={[Math.min(size.value, Math.max(21, size.max))]}
          onValueChange={(v) => {
            const next = scaleArea(area.points, Array.isArray(v) ? v[0] : v, w, h)
            if (fitsBoardArea(next, w, h)) setAreaPoints(next)
          }}
          aria-label="Board area size"
        />
      </label>
      <Button variant="outline" size="sm" onClick={resetArea}>
        Reset square
      </Button>
      {area.saved && (
        <Button variant="outline" size="sm" onClick={cancelArea}>
          Cancel
        </Button>
      )}
      <Button size="sm" disabled={!valid} onClick={() => void applyArea()}>
        Use board
      </Button>
    </div>
  )
}
