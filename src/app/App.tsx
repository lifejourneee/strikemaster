import { lazy, Suspense, useEffect, useRef } from 'react'
import { AdSlot } from '@/components/ads/AdSlot'
import { BoardFooter } from '@/components/board/BoardFooter'
import { BoardToolbar } from '@/components/board/BoardToolbar'
import { AreaBar } from '@/components/correction/AreaBar'
import { CropDialog } from '@/components/correction/CropDialog'
import { EditBar } from '@/components/correction/EditBar'
import { GuideText } from '@/components/layout/GuideText'
import { Header } from '@/components/layout/Header'
import { SettingsPanel } from '@/components/layout/SettingsPanel'
import { WorkflowStepper } from '@/components/layout/WorkflowStepper'
import { SolutionsPanel } from '@/components/solutions/SolutionsPanel'
import { UploadPrompt } from '@/components/uploader/UploadPrompt'
import { useFileDrop } from '@/hooks/useFileDrop'
import { stopPlayback } from '@/store/actions'
import { useBoardStore } from '@/store/boardStore'
import { usePhotoStore } from '@/store/photoStore'
import { usePlaybackStore } from '@/store/playbackStore'
import { useUiStore } from '@/store/uiStore'

// Konva is only needed once a photo is loaded, so keep it out of the first bundle.
const BoardStage = lazy(() => import('@/components/board/BoardStage').then((m) => ({ default: m.BoardStage })))

export default function App() {
  const session = usePhotoStore((s) => s.session)
  const area = useBoardStore((s) => s.area)
  const editing = useUiStore((s) => s.editing)
  const card = useRef<HTMLDivElement>(null)
  useFileDrop()

  // Escape or tapping elsewhere stops the strike animation, as in the original app.
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && usePlaybackStore.getState().playing && stopPlayback()
    const pointer = (e: PointerEvent) => {
      if (!usePlaybackStore.getState().playing) return
      if (!(e.target as HTMLElement).closest('[data-keeps-playback]')) stopPlayback()
    }
    document.addEventListener('keydown', key)
    document.addEventListener('pointerdown', pointer, true)
    return () => {
      document.removeEventListener('keydown', key)
      document.removeEventListener('pointerdown', pointer, true)
    }
  }, [])

  return (
    <div className="min-h-screen">
      <Header />
      <AdSlot placement="top" className="mx-auto mt-4 max-w-7xl px-4 sm:px-6" />
      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        <WorkflowStepper />
        <GuideText />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <section aria-label="Carrom board" className="space-y-3">
            <div ref={card} className="rounded-3xl border bg-card p-3 shadow-sm sm:p-4">
              {session ? (
                <div className="flex flex-col gap-3 lg:flex-row">
                  <BoardToolbar />
                  <div className="min-w-0 flex-1">
                    <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-muted" />}>
                      <BoardStage />
                    </Suspense>
                  </div>
                </div>
              ) : (
                <UploadPrompt />
              )}
              {session && (
                <div className="mt-3" data-keeps-playback>
                  <BoardFooter fullscreenTarget={() => card.current} />
                </div>
              )}
            </div>
            {area && <AreaBar />}
            {editing && !area && <EditBar />}
            {session && !area && <SettingsPanel />}
          </section>
          <section aria-label="Shot solutions" className="h-fit rounded-3xl border bg-card p-5 shadow-sm" data-keeps-playback>
            <SolutionsPanel />
          </section>
        </div>
      </main>
      <AdSlot placement="bottom" className="mx-auto max-w-7xl px-4 pb-6 sm:px-6" />
      <CropDialog />
    </div>
  )
}
