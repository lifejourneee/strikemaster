import { useCoinStore } from '@/store/coinStore'
import { usePhotoStore } from '@/store/photoStore'
import { useBoardStore } from '@/store/boardStore'
import { useSolutionStore } from '@/store/solutionStore'
import { useUiStore } from '@/store/uiStore'
import { useWorkflowStep } from '@/store/workflowStore'

/** One short, contextual instruction under the stepper, plus any transient notice. */
export function GuideText() {
  const step = useWorkflowStep()
  const session = usePhotoStore((s) => s.session)
  const area = useBoardStore((s) => s.area)
  const { editing, tool, message } = useUiStore()
  const aimOn = useSolutionStore((s) => s.aimOn)
  const { playerDark, detecting, coins } = useCoinStore()
  const own = playerDark ? 'black' : 'gold'

  let text: string
  if (!session) text = 'Upload or capture a photo of your carrom board to begin.'
  else if (area) text = 'Drag the corners to the playing area. Keep the pockets inside the outline and the wooden frame outside.'
  else if (detecting) text = 'Reading the board…'
  else if (editing)
    text =
      tool === 'addBlack' || tool === 'addGold'
        ? 'Tap an empty spot on the board to add a coin.'
        : tool === 'recolor'
          ? 'Tap a coin to switch its colour.'
          : tool === 'remove'
            ? 'Tap a coin to remove it.'
            : 'Drag a coin or the striker to correct it. Double-tap a coin to remove it. Choose a tool to add or recolour coins.'
  else if (aimOn) text = 'Drag on the board or use the slider to aim. Tap a coin of your colour to lock it as the target.'
  else if (step === 'coin')
    text = coins.length
      ? `Tap one of your ${own} coins to choose it. Drag the yellow striker to change its position.`
      : 'No coins were detected. Use Correct detection to add them, or check your colour.'
  else text = 'Pick a solution, or press Watch Strike. Tap the selected coin again to clear it.'

  return (
    <div className="text-center" aria-live="polite">
      <p className="text-sm text-muted-foreground">{text}</p>
      {message && (
        <p role="status" className="mt-1 text-sm font-medium text-primary">
          {message}
        </p>
      )}
    </div>
  )
}
