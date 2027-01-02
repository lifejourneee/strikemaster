import { Circle, RefreshCcw, Repeat2, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { resetDetection } from '@/store/actions'
import { type EditTool, useUiStore } from '@/store/uiStore'
import { cn } from '@/lib/utils'

const TOOLS: { tool: EditTool; label: string; icon: ReactNode }[] = [
  { tool: 'addBlack', label: 'Add black', icon: <Circle className="fill-neutral-800 text-neutral-800" /> },
  { tool: 'addGold', label: 'Add gold', icon: <Circle className="fill-amber-400 text-amber-500" /> },
  { tool: 'recolor', label: 'Change colour', icon: <Repeat2 /> },
  { tool: 'remove', label: 'Remove', icon: <Trash2 /> },
]

/** Manual correction tools; shown only while "Correct detection" is on. */
export function EditBar() {
  const { tool } = useUiStore()
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card p-3 shadow-sm">
      {TOOLS.map((t) => (
        <Button
          key={t.tool}
          size="sm"
          variant="outline"
          aria-pressed={tool === t.tool}
          className={cn(tool === t.tool && 'border-primary bg-accent')}
          onClick={() => useUiStore.setState({ tool: tool === t.tool ? 'select' : t.tool })}
        >
          {t.icon}
          {t.label}
        </Button>
      ))}
      <Button size="sm" variant="ghost" className="ml-auto" onClick={() => void resetDetection()}>
        <RefreshCcw /> Reset detection
      </Button>
      <Button size="sm" onClick={() => useUiStore.setState({ editing: false, tool: 'select' })}>
        Find shots
      </Button>
    </div>
  )
}
