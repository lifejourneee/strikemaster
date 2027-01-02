import { Crop, Download, Frame, ImageUp, MousePointer2, Pencil } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { exportBoardPng } from '@/lib/stageRegistry'
import { pickPhoto } from '@/lib/pickers'
import { beginArea, realign, stopAim } from '@/store/actions'
import { useBoardStore } from '@/store/boardStore'
import { usePhotoStore } from '@/store/photoStore'
import { useUiStore } from '@/store/uiStore'

function ToolButton({ label, active, disabled, onClick, children }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'grid size-10 place-items-center rounded-xl text-foreground/80 transition-colors hover:bg-muted disabled:opacity-40',
        active && 'bg-accent text-primary',
      )}
    >
      {children}
    </button>
  )
}

/** Vertical tool rail beside the board. */
export function BoardToolbar() {
  const session = usePhotoStore((s) => s.session)
  const { corners, area } = useBoardStore()
  const editing = useUiStore((s) => s.editing)
  const ready = !!corners && !area

  const save = () => {
    if (!session) return
    const url = exportBoardPng(session.work.width, session.work.height)
    if (!url) return
    const a = document.createElement('a')
    a.href = url
    a.download = 'StrikeMaster.png'
    a.click()
  }

  return (
    <div className="flex gap-1 rounded-2xl border bg-card p-1.5 shadow-sm lg:flex-col" role="toolbar" aria-label="Board tools" aria-orientation="vertical">
      <ToolButton label="Select coin" active={ready && !editing} disabled={!ready} onClick={() => useUiStore.setState({ editing: false, tool: 'select' })}>
        <MousePointer2 className="size-5" />
      </ToolButton>
      <ToolButton
        label="Correct detection"
        active={editing}
        disabled={!ready}
        onClick={() => {
          stopAim()
          useUiStore.setState((s) => ({ editing: !s.editing, tool: 'select', message: null }))
        }}
      >
        <Pencil className="size-5" />
      </ToolButton>
      <ToolButton label="Adjust board area" active={!!area} disabled={!session} onClick={() => beginArea()}>
        <Frame className="size-5" />
      </ToolButton>
      <ToolButton label="Align & snip photo" disabled={!session} onClick={realign}>
        <Crop className="size-5" />
      </ToolButton>
      <ToolButton label="Replace photo" onClick={() => pickPhoto()}>
        <ImageUp className="size-5" />
      </ToolButton>
      <ToolButton label="Save image" disabled={!ready} onClick={save}>
        <Download className="size-5" />
      </ToolButton>
    </div>
  )
}

